import { prisma } from "@/lib/prisma";
import { downloadPakbonFromNas } from "@/lib/documents/pakbonStorage";
import { extractPakbonText, withTimeout } from "@/lib/pakbon/extractPakbonText";
import {
    extractProjectHint,
    parsePakbonText,
    type ScannedArtikel,
} from "@/lib/pakbon/parsePakbon";
import { createCustomerStockItems } from "@/lib/voorraad/createStockItems";

export type PakbonScanResult = {
    added: number;
    skipped: number;
    found: number;
    projectHint: string;
    items: ScannedArtikel[];
    warning: string;
};

function groupKey(item: ScannedArtikel): string {
    return [
        item.brand.toLowerCase(),
        item.type.toLowerCase(),
        item.articleCode.toLowerCase(),
        item.serialNumber ? "sn" : "bulk",
    ].join("|");
}

export async function scanPakbonBuffer(
    buffer: Buffer,
    contentType: string,
    filename: string
): Promise<{ text: string; items: ScannedArtikel[]; projectHint: string }> {
    const text = await extractPakbonText(buffer, contentType, filename);
    return {
        text,
        items: parsePakbonText(text),
        projectHint: extractProjectHint(text),
    };
}

export async function applyPakbonScanToStock(input: {
    pakbonId: string;
    customerId: string;
    userId: string;
    buffer: Buffer;
    contentType: string;
    filename: string;
}): Promise<PakbonScanResult> {
    let scanned: { text: string; items: ScannedArtikel[]; projectHint: string };
    try {
        scanned = await withTimeout(
            scanPakbonBuffer(
                input.buffer,
                input.contentType,
                input.filename
            ),
            100_000,
            "Pakbon scannen"
        );
    } catch (error) {
        console.error("PAKBON SCAN", error);
        return {
            added: 0,
            skipped: 0,
            found: 0,
            projectHint: "",
            items: [],
            warning: "Pakbon scannen mislukt. Voeg de artikelen handmatig toe.",
        };
    }

    if (scanned.projectHint) {
        const pakbon = await prisma.pakbon.findUnique({
            where: { id: input.pakbonId },
            select: { project: true },
        });
        if (pakbon && !(pakbon.project || "").trim()) {
            await prisma.pakbon.update({
                where: { id: input.pakbonId },
                data: { project: scanned.projectHint },
            });
        }
    }

    if (scanned.items.length === 0) {
        return {
            added: 0,
            skipped: 0,
            found: 0,
            projectHint: scanned.projectHint,
            items: [],
            warning:
                "Geen artikelen herkend op de pakbon. Voeg ze hieronder handmatig toe.",
        };
    }

    const existing = await prisma.customerStockItem.findMany({
        where: { pakbonId: input.pakbonId, customerId: input.customerId },
        select: {
            articleCode: true,
            brand: true,
            type: true,
            serialNumber: true,
        },
    });
    const existingSerials = new Set(
        existing
            .map((row) => (row.serialNumber || "").trim().toLowerCase())
            .filter(Boolean)
    );
    const existingBulk = new Set(
        existing
            .filter((row) => !(row.serialNumber || "").trim())
            .map((row) =>
                [
                    (row.brand || "").toLowerCase(),
                    (row.type || "").toLowerCase(),
                    (row.articleCode || "").toLowerCase(),
                ].join("|")
            )
    );

    const pending = scanned.items.filter((item) => {
        if (item.serialNumber) {
            return !existingSerials.has(item.serialNumber.trim().toLowerCase());
        }
        const key = [
            item.brand.toLowerCase(),
            item.type.toLowerCase(),
            item.articleCode.toLowerCase(),
        ].join("|");
        return !existingBulk.has(key);
    });

    if (pending.length === 0) {
        return {
            added: 0,
            skipped: scanned.items.length,
            found: scanned.items.length,
            projectHint: scanned.projectHint,
            items: scanned.items,
            warning: "Artikelen van deze pakbon stonden al op de lijst.",
        };
    }

    const groups = new Map<string, ScannedArtikel[]>();
    for (const item of pending) {
        const key = groupKey(item);
        const list = groups.get(key) ?? [];
        list.push(item);
        groups.set(key, list);
    }

    let added = 0;
    let skipped = 0;

    for (const group of groups.values()) {
        const first = group[0];
        const serials = group
            .map((row) => row.serialNumber)
            .filter(Boolean);
        const quantity = serials.length
            ? serials.length
            : group.reduce((sum, row) => sum + (row.quantity || 1), 0);

        const result = await createCustomerStockItems({
            customerId: input.customerId,
            userId: input.userId,
            brand: first.brand,
            type: first.type,
            articleCode: first.articleCode,
            description: first.description,
            serialNumbers: serials,
            quantity,
            pakbonId: input.pakbonId,
            skipExistingSerials: true,
        });

        if ("error" in result && result.error) {
            console.error("PAKBON SCAN STOCK", result.error);
            continue;
        }

        added += result.items?.length ?? 0;
        skipped += result.skippedSerials?.length ?? 0;
    }

    return {
        added,
        skipped,
        found: scanned.items.length,
        projectHint: scanned.projectHint,
        items: scanned.items,
        warning:
            added === 0
                ? "Artikelen stonden al op de lijst of konden niet worden toegevoegd."
                : "",
    };
}

export async function scanStoredPakbon(input: {
    pakbonId: string;
    customerId: string;
    userId: string;
}): Promise<PakbonScanResult> {
    const pakbon = await prisma.pakbon.findFirst({
        where: { id: input.pakbonId, customerId: input.customerId },
        select: {
            url: true,
            contentType: true,
            originalName: true,
            filename: true,
        },
    });
    if (!pakbon) {
        return {
            added: 0,
            skipped: 0,
            found: 0,
            projectHint: "",
            items: [],
            warning: "Pakbon niet gevonden",
        };
    }

    const buffer = await downloadPakbonFromNas(pakbon.url);
    return applyPakbonScanToStock({
        pakbonId: input.pakbonId,
        customerId: input.customerId,
        userId: input.userId,
        buffer,
        contentType: pakbon.contentType || "",
        filename: pakbon.originalName || pakbon.filename || "pakbon",
    });
}
