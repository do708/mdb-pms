import { NextResponse } from "next/server";

import { supabase } from "@/lib/supabase/admin";
import { contentTypeForFilename } from "@/lib/attachments/contentType";
import { supabaseStoragePathFromUrl } from "@/lib/documents/documentenboxStorage";
import { downloadPakbonFromNas } from "@/lib/documents/pakbonStorage";
import { nasPathFromStored } from "@/lib/nas/synologyConfig";

export async function servePakbonFile(
    stored: string,
    filenameHint?: string | null
): Promise<NextResponse> {
    let filename = (filenameHint || "").trim() || "pakbon";
    let buffer: Buffer;

    if (nasPathFromStored(stored)) {
        buffer = await downloadPakbonFromNas(stored);
        filename = stored.split("/").pop() || filename;
    } else {
        const path = supabaseStoragePathFromUrl(stored);
        if (!path) {
            return NextResponse.json(
                { error: "Pakbon niet gevonden in opslag" },
                { status: 404 }
            );
        }
        const download = await supabase.storage
            .from("workorder-files")
            .download(path);
        if (download.error || !download.data) {
            return NextResponse.json(
                { error: "Pakbon niet gevonden in opslag" },
                { status: 404 }
            );
        }
        buffer = Buffer.from(await download.data.arrayBuffer());
        filename = path.split("/").pop() || filename;
    }

    return new NextResponse(new Uint8Array(buffer), {
        headers: {
            "Content-Type": contentTypeForFilename(filename),
            "Content-Disposition": `inline; filename="${filename.replace(/"/g, "")}"`,
        },
    });
}

export type PakbonListDto = {
    id: string;
    originalName: string | null;
    filename: string | null;
    createdAt: string;
    project: string;
    viewUrl: string;
};

export function serializePakbonListItem(
    pakbon: {
        id: string;
        originalName: string | null;
        filename: string | null;
        createdAt: Date;
        project?: string | null;
    },
    viewUrl: string
): PakbonListDto {
    return {
        id: pakbon.id,
        originalName: pakbon.originalName,
        filename: pakbon.filename,
        createdAt: pakbon.createdAt.toISOString(),
        project: (pakbon.project || "").trim(),
        viewUrl,
    };
}
