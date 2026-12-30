import { NextRequest, NextResponse, after } from "next/server";

import { prisma } from "@/lib/prisma";

import { customerName, workorderLocation } from "@/lib/workorderCustomer";

import { generateWorkorderHtmlPdf } from "@/lib/pdf/workorderHtmlPdf";
import { mapWorkorderToHtmlPdfInput } from "@/lib/pdf/mapWorkorderToHtmlPdfInput";
import { werkbonPdfBestandsnaam } from "@/lib/pdf/workorderPdfFilename";

import { sendWorkorderMail } from "@/lib/email/sendWorkorderMail";
import { sendNietGereedMail } from "@/lib/email/sendNietGereedMail";
import { requireWorkorderAccess } from "@/lib/auth/guard";
import { buildWorkorderPhotosZip } from "@/lib/workorders/buildPhotosZip";
import { zonderInstructieFotos } from "@/lib/werkInstructie/parseWerkInstructie";
import { combineStreetAddress } from "@/lib/workorders/address";
import { jobCrewMembers } from "@/lib/planning/jobCrew";
import { archiveWorkorderToNas } from "@/lib/archive/archiveWorkorderToNas";
import { isArchiveStorageReady } from "@/lib/nas/synologyConfig";
import { migrateStatus } from "@/constants/workorderStatus";
import { replaceGeneratedWorkorderPdf } from "@/lib/documents/werkbonPdfStorage";

export const maxDuration = 60;

const workorderInclude = {
    customer: true,
    project: {
        include: {
            customer: true,
        },
    },
    hours: true,
    hardware: true,
    photos: {
        orderBy: {
            createdAt: "asc" as const,
        },
    },
    signature: true,
    assignedUser: true,
    extraEngineers: {
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                },
            },
        },
    },
};

async function verstuurWerkbonAchtergrond(id: string, herzien: boolean) {
    const workorder = await prisma.workorder.findUnique({
        where: { id },
        include: workorderInclude,
    });

    if (!workorder) {
        return;
    }

    const appUrl = (
        process.env.NEXT_PUBLIC_APP_URL
        ?? "https://pms.mdb-networks.nl"
    ).replace(/\/$/, "");

    let pdfBuffer: Buffer | null = null;
    let zipBuffer: Buffer | null = null;

    const [pdfUitslag, zipUitslag] = await Promise.allSettled([
        generateWorkorderHtmlPdf(
            mapWorkorderToHtmlPdfInput({
                ...workorder,
                status: "uitgevoerd",
            }),
            appUrl
        ),
        buildWorkorderPhotosZip(
            zonderInstructieFotos(
                workorder.photos ?? [],
                workorder.werkInstructie
            ).map((photo) => ({
                id: photo.id,
                url: photo.url,
                filename: photo.filename,
                caption: photo.caption,
            }))
        ),
    ]);

    if (pdfUitslag.status === "fulfilled") {
        pdfBuffer = Buffer.from(pdfUitslag.value);
        await prisma.workorder.update({
            where: { id },
            data: { pdfGeneratedAt: new Date() },
        });
        try {
            await replaceGeneratedWorkorderPdf({
                workorderId: id,
                workorderNumber: workorder.number,
                displayName: werkbonPdfBestandsnaam({
                    number: workorder.number,
                    customerName: customerName(workorder),
                    locationTitle: workorder.title,
                    date:
                        workorder.workDate
                        ?? workorder.plannedDate
                        ?? workorder.createdAt,
                }),
                buffer: pdfBuffer,
            });
        } catch (storageError) {
            console.error(
                "WERKBON PDF NAS/OPSLAG MISLUKT (afronden gaat door)",
                storageError
            );
        }
    } else {
        console.error(
            "WERKBON PDF MISLUKT (afronden gaat door)",
            pdfUitslag.reason
        );
    }

    if (zipUitslag.status === "fulfilled") {
        zipBuffer = zipUitslag.value;
    } else {
        console.error(
            "WERKBON FOTO-ZIP MISLUKT (afronden gaat door)",
            zipUitslag.reason
        );
    }

    try {
        await sendWorkorderMail({
            workorderNumber: workorder.number,
            pdfFilename: werkbonPdfBestandsnaam({
                number: workorder.number,
                customerName: customerName(workorder),
                locationTitle: workorder.title,
                date:
                    workorder.workDate
                    ?? workorder.plannedDate
                    ?? workorder.createdAt,
            }),
            customer: customerName(workorder),
            project: workorder.project?.name ?? customerName(workorder),
            locatieFiliaalnaam: workorder.title,
            adres:
                combineStreetAddress(workorder.straat, workorder.huisnummer)
                || (workorder.location?.trim() || null),
            plaats: workorder.city,
            monteurs: jobCrewMembers(workorder).map((person) => person.name),
            datum: (() => {
                const d =
                    workorder.workDate
                    ?? workorder.plannedDate
                    ?? new Date();
                return new Date(d).toLocaleDateString("nl-NL", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                });
            })(),
            workorderUrl: `${appUrl}/workorders/${workorder.id}`,
            pdfBuffer,
            zipBuffer,
            herzien,
        });
    } catch (mailOnlyError) {
        console.error("WERKBON MAIL MISLUKT (afronden gaat door)", mailOnlyError);
    }

    const afronding = (
        workorder.formData as {
            afronding?: {
                werkzaamhedenGereed?: string;
                nietGereedOmschrijving?: string;
            };
        } | null
    )?.afronding;

    if (afronding?.werkzaamhedenGereed === "niet_gereed") {
        try {
            await sendNietGereedMail({
                workorderNumber: workorder.number,
                opdrachtgever:
                    workorder.project?.customer?.name
                    ?? customerName(workorder),
                klant: customerName(workorder),
                adres:
                    workorderLocation(workorder)
                    || [workorder.location, workorder.city]
                        .filter(Boolean)
                        .join(", ")
                    || "—",
                werkzaamheden:
                    workorder.description ?? workorder.title ?? "—",
                omschrijving:
                    afronding.nietGereedOmschrijving
                    || "(geen omschrijving ingevuld)",
                monteur: workorder.assignedUser?.name ?? "Een monteur",
            });
        } catch (nietGereedError) {
            console.error(
                "NIET-GEREED MAIL MISLUKT (afronden gaat door)",
                nietGereedError
            );
        }
    }

    if (isArchiveStorageReady()) {
        try {
            await archiveWorkorderToNas(id);
        } catch (error) {
            console.error("NAS ARCHIVE ERROR (complete)", id, error);
        }
    }
}

export async function POST(
    request: NextRequest,
    context: {
        params: Promise<{
            id: string;
        }>;
    }
) {
    try {
        const { id } = await context.params;
        const guard = await requireWorkorderAccess(id);

        if (!guard.ok) {
            return guard.response;
        }

        const workorder = await prisma.workorder.findUnique({
            where: { id },
            include: workorderInclude,
        });

        if (!workorder) {
            return NextResponse.json(
                { error: "Opdracht niet gevonden" },
                { status: 404 }
            );
        }

        const huidigeStatus = migrateStatus(workorder.status);
        if (huidigeStatus === "gefactureerd") {
            return NextResponse.json(
                { error: "Deze opdracht is al gefactureerd" },
                { status: 400 }
            );
        }
        const herzien = huidigeStatus === "uitgevoerd";

        let extra: {
            formData?: unknown;
            description?: string;
        } = {};
        try {
            extra = await request.json();
        } catch {
            extra = {};
        }

        const afronding = (
            (extra.formData ?? workorder.formData) as {
                afronding?: {
                    werkzaamhedenGereed?: string;
                    nietGereedOmschrijving?: string;
                };
            } | null
        )?.afronding;

        const nietGereed = afronding?.werkzaamhedenGereed === "niet_gereed";

        const updated = await prisma.workorder.update({
            where: { id },
            data: {
                status: "uitgevoerd",
                sentAt: new Date(),
                workDate: workorder.workDate ?? new Date(),
                ...(extra.formData !== undefined
                    ? { formData: extra.formData as object }
                    : {}),
                ...(typeof extra.description === "string"
                    ? { description: extra.description }
                    : {}),
                ...(isArchiveStorageReady()
                    ? { archiveStatus: "pending", archiveError: null }
                    : {}),
            },
        });

        try {
            await prisma.notification.create({
                data: nietGereed
                    ? {
                        type: "niet_gereed",
                        title: `Werkzaamheden niet gereed — ${workorder.number}`,
                        message:
                            `${customerName(workorder)} — ${
                                afronding?.nietGereedOmschrijving?.trim()
                                || "geen omschrijving"
                            }. Opnieuw inplannen.`,
                        workorderId: workorder.id,
                    }
                    : {
                        type: "workorder_sent",
                        title: herzien
                            ? `Opdracht ${workorder.number} opnieuw verstuurd`
                            : `Opdracht ${workorder.number} verstuurd`,
                        message: herzien
                            ? `${customerName(workorder)} — de monteur heeft de werkbon gecorrigeerd en opnieuw verstuurd.`
                            : `${customerName(workorder)} — opdracht is uitgevoerd en verstuurd door de monteur.`,
                        workorderId: workorder.id,
                    },
            });
        } catch (notifyError) {
            console.error(
                "MELDING AANMAKEN MISLUKT (afronden gaat door)",
                notifyError
            );
        }

        after(async () => {
            try {
                await verstuurWerkbonAchtergrond(id, herzien);
            } catch (error) {
                console.error("WERKBON NAZENDING MISLUKT", id, error);
            }
        });

        return NextResponse.json({
            success: true,
            message: "Opdracht afgerond en verzonden",
            workorder: updated,
        });
    } catch (error) {
        console.error("COMPLETE WORKORDER ERROR", error);

        return NextResponse.json(
            { error: "Opdracht afronden mislukt" },
            { status: 500 }
        );
    }
}
