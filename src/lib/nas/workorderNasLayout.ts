import { after } from "next/server";

import { prisma } from "@/lib/prisma";
import { formatCompanyName } from "@/lib/archive/formatArchiveLocationName";
import { synologyEnsureFolder, synologyUploadFile } from "@/lib/nas/synologyClient";
import {
    isArchiveStorageReady,
    joinNasPath,
    nasFileUrl,
    synologyArchiveRoot,
} from "@/lib/nas/synologyConfig";

/** Standaardmappen in elke opdrachtenmap op de NAS (File Explorer). */
export const WORKORDER_NAS_SUBFOLDERS = {
    photos: "foto's",
    correspondence: "Correspondentie & bijlagen",
    werkbon: "werkbon",
    offerte: "offerte",
    factuur: "factuur",
} as const;

export type WorkorderNasSlot = keyof typeof WORKORDER_NAS_SUBFOLDERS;

export function nasExplorerName(raw: string): string {
    const cleaned = raw
        .replace(/[\\/:*?"<>|]/g, "-")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);

    return cleaned || "opdracht";
}

export function safeNasFileName(raw: string): string {
    const cleaned = (raw || "bestand")
        .replace(/[\\/:*?"<>|]+/g, "_")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);

    return cleaned || "bestand";
}

export function workorderNasSlotFromName(
    name: string,
    type?: string | null
): WorkorderNasSlot {
    const hay = `${name} ${type || ""}`.toLowerCase();

    if (
        hay.includes("werkbon")
        || type === "WORKORDER_PDF"
        || hay.includes("workorder_pdf")
    ) {
        return "werkbon";
    }

    if (hay.includes("offerte") || hay.includes("quote")) {
        return "offerte";
    }

    if (hay.includes("factuur") || hay.includes("invoice")) {
        return "factuur";
    }

    return "correspondence";
}

/**
 * Zorgt dat de NAS-map bestaat:
 * `{archief}/{Opdrachtgever}/{Opdrachtnaam (WB-nummer)}/` plus de vijf standaardmappen.
 */
export async function ensureWorkorderNasLayout(
    workorderId: string
): Promise<string | null> {
    if (!isArchiveStorageReady()) {
        return null;
    }

    const workorder = await prisma.workorder.findUnique({
        where: { id: workorderId },
        select: {
            id: true,
            title: true,
            number: true,
            archiveNasPath: true,
            customer: { select: { name: true } },
        },
    });

    if (!workorder) {
        return null;
    }

    let base = (workorder.archiveNasPath || "").trim();

    if (!base) {
        const customerName = nasExplorerName(
            formatCompanyName(workorder.customer?.name)
        );
        const jobName = nasExplorerName(workorder.title || workorder.number);
        const folderName = `${jobName} (${workorder.number})`;

        base = joinNasPath(synologyArchiveRoot(), customerName, folderName);
    }

    await synologyEnsureFolder(base);

    for (const folder of Object.values(WORKORDER_NAS_SUBFOLDERS)) {
        await synologyEnsureFolder(joinNasPath(base, folder));
    }

    if (workorder.archiveNasPath !== base) {
        await prisma.workorder.update({
            where: { id: workorderId },
            data: { archiveNasPath: base },
        });
    }

    return base;
}

export async function uploadToWorkorderNasFolder(args: {
    workorderId: string;
    slot: WorkorderNasSlot;
    filename: string;
    buffer: Buffer;
    contentType?: string;
}): Promise<string | null> {
    const base = await ensureWorkorderNasLayout(args.workorderId);

    if (!base) {
        return null;
    }

    const dest = joinNasPath(base, WORKORDER_NAS_SUBFOLDERS[args.slot]);
    const nasPath = await synologyUploadFile(
        dest,
        safeNasFileName(args.filename),
        args.buffer,
        args.contentType || "application/octet-stream"
    );

    return nasFileUrl(nasPath);
}

/** Maak de mappen ná het HTTP-antwoord (Synology mag het aanmaken niet blokkeren). */
export function scheduleWorkorderNasLayout(workorderId: string): void {
    after(() => {
        void ensureWorkorderNasLayout(workorderId).catch((error) => {
            console.error("WERKBON NAS MAPPEN", workorderId, error);
        });
    });
}
