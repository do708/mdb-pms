import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase/admin";
import { formatArchiveLocationLabel } from "@/lib/archive/formatArchiveLocationName";
import {
    ensureCustomerArchiveFolder,
    ensureLocationArchiveFolder,
    ensureWorkorderArchiveFolder,
} from "@/lib/archive/ensureArchiveFolders";
import {
    isArchiveStorageReady,
    joinNasPath,
    nasPathFromStored,
} from "@/lib/nas/synologyConfig";
import { synologyUploadFile } from "@/lib/nas/synologyClient";
import {
    WORKORDER_NAS_SUBFOLDERS,
    ensureWorkorderNasLayout,
    workorderNasSlotFromName,
} from "@/lib/nas/workorderNasLayout";
import { isGeneratedWorkorderPdf } from "@/lib/workorders/removeGeneratedPdfs";
import { zonderInstructieFotos } from "@/lib/werkInstructie/parseWerkInstructie";
import {
    AttachmentNotFoundError,
    candidateStoragePaths,
    downloadAttachmentBytes,
} from "@/lib/attachments/storage";


async function deleteSupabasePaths(paths: string[]) {
    const unique = [...new Set(paths.filter(Boolean))];

    if (unique.length === 0) {
        return;
    }

    await supabase.storage.from("workorder-files").remove(unique);
}

function uniqueNasFilename(used: Set<string>, preferred: string): string {
    const cleaned =
        preferred.replace(/[\\/:*?"<>|]+/g, "_").trim() || "bestand";
    const lastDot = cleaned.lastIndexOf(".");
    const base = lastDot > 0 ? cleaned.slice(0, lastDot) : cleaned;
    const ext = lastDot > 0 ? cleaned.slice(lastDot) : "";

    let name = cleaned;
    let n = 2;

    while (used.has(name.toLowerCase())) {
        name = `${base}-${n}${ext}`;
        n += 1;
    }

    used.add(name.toLowerCase());
    return name;
}

async function resolveIntakePdf(
    workorder: {
        id: string;
        archiveNasPath: string | null;
        attachments: Array<{
            url: string;
            filename: string | null;
            originalName: string | null;
            contentType: string | null;
        }>;
        documents: Array<{ url: string; name: string }>;
    }
): Promise<{ buffer: Buffer; filename: string } | null> {
    for (const attachment of workorder.attachments) {
        const name =
            attachment.originalName || attachment.filename || "intake";
        const isPdf =
            name.toLowerCase().endsWith(".pdf")
            || (attachment.contentType || "").includes("pdf")
            || attachment.url.toLowerCase().includes(".pdf");

        if (!isPdf) {
            continue;
        }

        try {
            const buffer = await downloadAttachmentBytes({
                ...attachment,
                workorderId: workorder.id,
                archiveNasPath: workorder.archiveNasPath,
            });

            return { buffer, filename: "intake.pdf" };
        } catch (error) {
            if (!(error instanceof AttachmentNotFoundError)) {
                console.error("ARCHIVE INTAKE ATTACHMENT ERROR", error);
            }
        }
    }

    for (const doc of workorder.documents) {
        if (!doc.url.toLowerCase().includes(".pdf") && !doc.name.toLowerCase().endsWith(".pdf")) {
            continue;
        }

        try {
            const buffer = await downloadAttachmentBytes({
                filename: null,
                url: doc.url,
                originalName: doc.name,
                workorderId: workorder.id,
                archiveNasPath: workorder.archiveNasPath,
            });

            return { buffer, filename: "intake.pdf" };
        } catch (error) {
            if (!(error instanceof AttachmentNotFoundError)) {
                console.error("ARCHIVE INTAKE DOCUMENT ERROR", error);
            }
        }
    }

    return null;
}

export async function archiveWorkorderToNas(workorderId: string) {
    if (!isArchiveStorageReady()) {
        return {
            skipped: true as const,
            reason:
                "NAS-archief niet klaar (STORAGE_ARCHIVE_ENABLED + Synology-credentials of NAS_MOUNT_PATH)",
        };
    }

    const workorder = await prisma.workorder.findUnique({
        where: { id: workorderId },
        include: {
            customer: true,
            project: { include: { customer: true } },
            photos: { orderBy: { createdAt: "asc" } },
            attachments: true,
            documents: true,
        },
    });

    if (!workorder) {
        throw new Error("Opdracht niet gevonden");
    }

    if (workorder.archiveStatus === "completed") {
        return { skipped: true as const, reason: "already archived" };
    }

    const customerId =
        workorder.customerId
        || workorder.project?.customerId
        || null;

    if (!customerId) {
        throw new Error("Opdracht heeft geen opdrachtgever");
    }

    await prisma.workorder.update({
        where: { id: workorderId },
        data: {
            archiveStatus: "pending",
            archiveError: null,
        },
    });

    const customerName =
        workorder.customer?.name
        || workorder.project?.customer?.name
        || "";

    try {
        await ensureCustomerArchiveFolder(customerId);

        const liveDest = await ensureWorkorderNasLayout(workorderId);
        let dest = liveDest;

        if (!dest) {
            const locationFolder = await ensureLocationArchiveFolder(
                customerId,
                workorder.title,
                workorder.city
            );
            const workorderFolder = await ensureWorkorderArchiveFolder(
                workorderId,
                locationFolder.id,
                workorder.number
            );
            dest = workorderFolder.nasPath;
        }
        const copiedStoragePaths: string[] = [];
        const werkbonFolder = joinNasPath(
            dest,
            WORKORDER_NAS_SUBFOLDERS.werkbon
        );
        const fotosFolder = joinNasPath(dest, WORKORDER_NAS_SUBFOLDERS.photos);
        const correspondentieFolder = joinNasPath(
            dest,
            WORKORDER_NAS_SUBFOLDERS.correspondence
        );
        const usedNames = new Set<string>();

        function alreadyOnDest(url: string | null | undefined): boolean {
            const path = nasPathFromStored(url);

            return Boolean(path && (path === dest || path.startsWith(`${dest}/`)));
        }

        if (workorder.pdfData) {
            await synologyUploadFile(
                werkbonFolder,
                "werkbon.pdf",
                Buffer.from(workorder.pdfData),
                "application/pdf"
            );
        } else {
            const generated = workorder.documents.find((doc) =>
                isGeneratedWorkorderPdf(
                    doc.name,
                    doc.url,
                    workorder.number,
                    doc.type
                )
            );
            if (generated) {
                try {
                    const buffer = await downloadAttachmentBytes({
                        filename: generated.name,
                        url: generated.url,
                        originalName: generated.name,
                        workorderId: workorder.id,
                        archiveNasPath: workorder.archiveNasPath,
                    });
                    await synologyUploadFile(
                        werkbonFolder,
                        "werkbon.pdf",
                        buffer,
                        "application/pdf"
                    );
                } catch (error) {
                    if (!(error instanceof AttachmentNotFoundError)) {
                        console.error("ARCHIVE WERKBON PDF ERROR", error);
                    }
                }
            }
        }

        const installatieFotos = zonderInstructieFotos(
            workorder.photos,
            workorder.werkInstructie
        );

        for (const photo of installatieFotos) {
            if (alreadyOnDest(photo.url)) {
                continue;
            }

            try {
                const buffer = await downloadAttachmentBytes({
                    filename: photo.filename,
                    url: photo.url,
                    originalName: photo.filename,
                    workorderId,
                    archiveNasPath: dest,
                });
                const preferred =
                    (photo.caption || "").trim()
                    || photo.filename
                    || photo.url.split("/").filter(Boolean).pop()
                    || "foto.jpg";

                await synologyUploadFile(
                    fotosFolder,
                    uniqueNasFilename(usedNames, preferred),
                    buffer,
                    "image/jpeg"
                );

                copiedStoragePaths.push(
                    ...candidateStoragePaths({
                        filename: null,
                        url: photo.url,
                    })
                );
            } catch (error) {
                if (!(error instanceof AttachmentNotFoundError)) {
                    console.error("ARCHIVE FOTO ERROR", error);
                }
            }
        }

        const intake = await resolveIntakePdf(workorder);

        if (intake) {
            await synologyUploadFile(
                correspondentieFolder,
                intake.filename,
                intake.buffer,
                "application/pdf"
            );
        }

        for (const attachment of workorder.attachments) {
            if (alreadyOnDest(attachment.url) || alreadyOnDest(attachment.filename)) {
                continue;
            }

            try {
                const buffer = await downloadAttachmentBytes({
                    ...attachment,
                    workorderId,
                    archiveNasPath: dest,
                });
                const preferred =
                    attachment.originalName
                    || attachment.filename?.split("/").filter(Boolean).pop()
                    || "bijlage";
                const filename = uniqueNasFilename(usedNames, preferred);

                await synologyUploadFile(
                    correspondentieFolder,
                    filename,
                    buffer,
                    attachment.contentType || "application/octet-stream"
                );

                copiedStoragePaths.push(
                    ...candidateStoragePaths({
                        ...attachment,
                        workorderId,
                    })
                );
            } catch (error) {
                if (error instanceof AttachmentNotFoundError) {
                    console.error(
                        "ARCHIVE ATTACHMENT MISSING",
                        attachment.id,
                        attachment.originalName || attachment.filename
                    );
                    continue;
                }

                throw error;
            }
        }

        for (const doc of workorder.documents) {
            if (alreadyOnDest(doc.url)) {
                continue;
            }

            if (
                isGeneratedWorkorderPdf(
                    doc.name,
                    doc.url,
                    workorder.number,
                    doc.type
                )
            ) {
                continue;
            }

            try {
                const buffer = await downloadAttachmentBytes({
                    filename: null,
                    url: doc.url,
                    originalName: doc.name,
                    workorderId,
                    archiveNasPath: dest,
                });
                const filename = uniqueNasFilename(
                    usedNames,
                    doc.name || "document"
                );
                const slot = workorderNasSlotFromName(doc.name, doc.type);
                const folder = joinNasPath(
                    dest,
                    WORKORDER_NAS_SUBFOLDERS[slot]
                );

                await synologyUploadFile(
                    folder,
                    filename,
                    buffer,
                    "application/octet-stream"
                );

                copiedStoragePaths.push(
                    ...candidateStoragePaths({
                        filename: null,
                        url: doc.url,
                        originalName: doc.name,
                        workorderId,
                    })
                );
            } catch (error) {
                if (error instanceof AttachmentNotFoundError) {
                    console.error("ARCHIVE DOCUMENT MISSING", doc.name);
                    continue;
                }

                throw error;
            }
        }

        await deleteSupabasePaths(copiedStoragePaths);

        const label = formatArchiveLocationLabel(
            workorder.title,
            workorder.city,
            customerName
        );

        await prisma.workorder.update({
            where: { id: workorderId },
            data: {
                archiveNasPath: dest,
                archiveLocationLabel: label,
                archivedAt: new Date(),
                archiveStatus: "completed",
                archiveError: null,
                pdfData: null,
            },
        });

        return {
            skipped: false as const,
            nasPath: dest,
        };
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Archiveren mislukt";

        await prisma.workorder.update({
            where: { id: workorderId },
            data: {
                archiveStatus: "failed",
                archiveError: message,
            },
        });

        throw error;
    }
}

export async function processPendingArchives(limit = 10) {
    const pending = await prisma.workorder.findMany({
        where: {
            archiveStatus: "pending",
            status: { in: ["uitgevoerd", "gefactureerd"] },
        },
        take: limit,
        select: { id: true },
    });

    const results = [];

    for (const item of pending) {
        try {
            results.push({
                id: item.id,
                ...(await archiveWorkorderToNas(item.id)),
            });
        } catch (error) {
            results.push({
                id: item.id,
                error:
                    error instanceof Error ? error.message : "mislukt",
            });
        }
    }

    return results;
}
