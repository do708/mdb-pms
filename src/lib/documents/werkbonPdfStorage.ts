import { archiveSlug } from "@/lib/archive/formatArchiveLocationName";
import {
    isNasConfigured,
    joinNasPath,
    nasFileUrl,
    synologyArchiveRoot,
} from "@/lib/nas/synologyConfig";
import { synologyUploadFile } from "@/lib/nas/synologyClient";
import { supabase } from "@/lib/supabase/admin";
import { prisma } from "@/lib/prisma";
import {
    listGeneratedWorkorderPdfs,
    removeGeneratedWorkorderPdfs,
} from "@/lib/workorders/removeGeneratedPdfs";

export function werkbonPdfNasFolder(workorderNumber: string): string {
    const archive = synologyArchiveRoot();
    const parent = archive.replace(/\/[^/]+$/, "") || "/mdb-pms";

    return joinNasPath(parent, "werkbonnen", archiveSlug(workorderNumber));
}

export function werkbonPdfNasFilename(workorderNumber: string): string {
    const slug = archiveSlug(workorderNumber) || "werkbon";
    return `${slug}.pdf`;
}

export async function uploadWerkbonPdfToNas(
    workorderNumber: string,
    buffer: Buffer
): Promise<string> {
    if (!isNasConfigured()) {
        throw new Error("NAS is niet ingesteld voor werkbon-PDF's");
    }

    const nasPath = await synologyUploadFile(
        werkbonPdfNasFolder(workorderNumber),
        werkbonPdfNasFilename(workorderNumber),
        buffer,
        "application/pdf"
    );

    return nasFileUrl(nasPath);
}

async function uploadWerkbonPdfToSupabase(
    workorderNumber: string,
    buffer: Buffer
): Promise<string> {
    const filename = `workorders/${workorderNumber}.pdf`;
    const upload = await supabase.storage.from("workorder-files").upload(
        filename,
        buffer,
        {
            contentType: "application/pdf",
            upsert: true,
        }
    );

    if (upload.error) {
        throw upload.error;
    }

    return supabase.storage
        .from("workorder-files")
        .getPublicUrl(filename).data.publicUrl;
}

async function storeWerkbonPdf(
    workorderNumber: string,
    buffer: Buffer
): Promise<string> {
    if (isNasConfigured()) {
        try {
            return await uploadWerkbonPdfToNas(workorderNumber, buffer);
        } catch (error) {
            console.error(
                "WERKBON PDF NAS UPLOAD MISLUKT, fallback Supabase",
                error
            );
        }
    }

    return uploadWerkbonPdfToSupabase(workorderNumber, buffer);
}

/** Sla de nieuwste PDF op (NAS, anders Supabase) en houd één documentregel. */
export async function replaceGeneratedWorkorderPdf(args: {
    workorderId: string;
    workorderNumber: string;
    displayName: string;
    buffer: Buffer;
}): Promise<{ id: string; name: string; url: string; type: string }> {
    const url = await storeWerkbonPdf(args.workorderNumber, args.buffer);

    const generated = await listGeneratedWorkorderPdfs(
        args.workorderId,
        args.workorderNumber
    );
    const keep = generated[0];

    const document = keep
        ? await prisma.document.update({
            where: { id: keep.id },
            data: {
                name: args.displayName,
                type: "WORKORDER_PDF",
                url,
            },
        })
        : await prisma.document.create({
            data: {
                name: args.displayName,
                type: "WORKORDER_PDF",
                url,
                workorderId: args.workorderId,
            },
        });

    await removeGeneratedWorkorderPdfs(
        args.workorderId,
        args.workorderNumber,
        { keepId: document.id, keepUrl: url }
    );

    return document;
}
