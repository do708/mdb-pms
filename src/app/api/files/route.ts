import { NextRequest, NextResponse } from "next/server";

import { requireApiUser } from "@/lib/auth/guard";
import { contentTypeForFilename } from "@/lib/attachments/contentType";
import {
    attachmentNotFoundResponse,
    fileDownloadResponse,
} from "@/lib/attachments/fileResponse";
import { downloadStoredFileFromUrl } from "@/lib/attachments/storage";

export async function GET(request: NextRequest) {
    const guard = await requireApiUser();
    if (!guard.ok) return guard.response;

    const url = request.nextUrl.searchParams.get("u")
        || request.nextUrl.searchParams.get("path")
        || "";
    if (!url.trim()) {
        return NextResponse.json({ error: "Geen bestand" }, { status: 400 });
    }

    const buffer = await downloadStoredFileFromUrl(url);
    if (!buffer) {
        return attachmentNotFoundResponse(request);
    }

    const name =
        url.split("?")[0].split("/").filter(Boolean).pop() || "foto.jpg";
    const filename = name.includes(".") ? name : `${name}.jpg`;

    return fileDownloadResponse({
        buffer,
        filename,
        contentType: contentTypeForFilename(filename, "image/jpeg"),
        inline: true,
    });
}
