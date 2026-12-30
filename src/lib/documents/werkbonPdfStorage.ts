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
import { removeGeneratedWorkorderPdfs } from "@/lib/workorders/removeGeneratedPdfs";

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

/** Wis oude gegenereerde PDF's en sla alleen de nieuwste op (NAS, anders Supabase). */
export async function replaceGeneratedWorkorderPdf(args: {
    workorderId: string;
    workorderNumber: string;
    displayName: string;
    buffer: Buffer;
}): Promise<{ id: string; name: string; url: string; type: string }> {
    await removeGeneratedWorkorderPdfs(args.workorderId, args.workorderNumber);

    let url: string;
    if (isNasConfigured()) {
        url = await uploadWerkbonPdfToNas(args.workorderNumber, args.buffer);
    } else {
        url = await uploadWerkbonPdfToSupabase(
            args.workorderNumber,
            args.buffer
        );
    }

    return prisma.document.create({
        data: {
            name: args.displayName,
            type: "WORKORDER_PDF",
            url,
            workorderId: args.workorderId,
        },
    });
}
