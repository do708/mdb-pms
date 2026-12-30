import { archiveSlug } from "@/lib/archive/formatArchiveLocationName";
import { isNasConfigured } from "@/lib/nas/synologyConfig";
import { uploadToWorkorderNasFolder } from "@/lib/nas/workorderNasLayout";
import { supabase } from "@/lib/supabase/admin";
import { prisma } from "@/lib/prisma";
import {
    listGeneratedWorkorderPdfs,
    removeGeneratedWorkorderPdfs,
} from "@/lib/workorders/removeGeneratedPdfs";

export function werkbonPdfNasFilename(workorderNumber: string): string {
    const slug = archiveSlug(workorderNumber) || "werkbon";
    return `${slug}.pdf`;
}

export async function uploadWerkbonPdfToNas(
    workorderId: string,
    workorderNumber: string,
    buffer: Buffer
): Promise<string> {
    if (!isNasConfigured()) {
        throw new Error("NAS is niet ingesteld voor werkbon-PDF's");
    }

    const url = await uploadToWorkorderNasFolder({
        workorderId,
        slot: "werkbon",
        filename: werkbonPdfNasFilename(workorderNumber),
        buffer,
        contentType: "application/pdf",
    });

    if (!url) {
        throw new Error("NAS-map voor werkbon ontbreekt");
    }

    return url;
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
    workorderId: string,
    workorderNumber: string,
    buffer: Buffer
): Promise<string> {
    if (isNasConfigured()) {
        try {
            return await uploadWerkbonPdfToNas(
                workorderId,
                workorderNumber,
                buffer
            );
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
    const url = await storeWerkbonPdf(
        args.workorderId,
        args.workorderNumber,
        args.buffer
    );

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
