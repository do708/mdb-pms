import { archiveSlug } from "@/lib/archive/formatArchiveLocationName";
import { supabaseStoragePathFromUrl } from "@/lib/documents/documentenboxStorage";
import { supabase } from "@/lib/supabase/admin";
import {
    isNasConfigured,
    joinNasPath,
    nasFileUrl,
    nasPathFromStored,
    synologyArchiveRoot,
} from "@/lib/nas/synologyConfig";
import {
    synologyDeleteFile,
    synologyDownloadFile,
    synologyUploadFile,
} from "@/lib/nas/synologyClient";

export function pakbonNasFolder(workorderNumber: string): string {
    const archive = synologyArchiveRoot();
    const parent = archive.replace(/\/[^/]+$/, "") || "/mdb-pms";

    return joinNasPath(parent, "pakbonnen", archiveSlug(workorderNumber));
}

function nasFilename(originalName: string): string {
    const cleaned =
        originalName.replace(/[\\/:*?"<>|]+/g, "_").trim() || "pakbon";
    const lastDot = cleaned.lastIndexOf(".");
    const base = lastDot > 0 ? cleaned.slice(0, lastDot) : cleaned;
    const ext = lastDot > 0 ? cleaned.slice(lastDot) : "";

    return `${Date.now()}-${archiveSlug(base)}${ext.replace(/[^a-zA-Z0-9.]/g, "")}`;
}

export async function uploadPakbonToNas(
    workorderNumber: string,
    originalName: string,
    buffer: Buffer,
    contentType: string
): Promise<string> {
    if (!isNasConfigured()) {
        throw new Error("NAS is niet ingesteld voor pakbonnen");
    }

    const nasPath = await synologyUploadFile(
        pakbonNasFolder(workorderNumber),
        nasFilename(originalName),
        buffer,
        contentType
    );

    return nasFileUrl(nasPath);
}

export async function downloadPakbonFromNas(storedUrl: string): Promise<Buffer> {
    const nasPath = nasPathFromStored(storedUrl);

    if (!nasPath) {
        throw new Error("Geen NAS-pad voor deze pakbon");
    }

    return synologyDownloadFile(nasPath);
}

function isMissingNasFile(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error);
    return /\b408\b/.test(message);
}

export async function deletePakbonFromNas(storedUrl: string): Promise<void> {
    const nasPath = nasPathFromStored(storedUrl);

    if (nasPath) {
        try {
            await synologyDeleteFile(nasPath);
        } catch (error) {
            if (!isMissingNasFile(error)) {
                throw error;
            }
        }
        return;
    }

    const supabasePath = supabaseStoragePathFromUrl(storedUrl);
    if (!supabasePath) {
        throw new Error("Geen opslagpad voor deze pakbon");
    }

    const removed = await supabase.storage
        .from("workorder-files")
        .remove([supabasePath]);
    if (removed.error) {
        throw new Error("Pakbon verwijderen uit opslag mislukt");
    }
}
