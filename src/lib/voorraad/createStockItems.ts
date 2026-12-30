import { prisma } from "@/lib/prisma";
import { serializeStockItem } from "@/lib/voorraad/serialize";
import { parseSerialNumbers, serialKey } from "@/lib/voorraad/serials";
import { uniqueStockDescription } from "@/lib/voorraad/description";

export type CreateStockInput = {
    customerId: string;
    userId: string;
    articleCode?: string;
    brand?: string;
    type?: string;
    serialNumber?: string;
    serialNumbers?: unknown;
    description?: string;
    name?: string;
    quantity?: unknown;
    pakbonId?: string | null;
    skipExistingSerials?: boolean;
};

function trim(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

export async function createCustomerStockItems(input: CreateStockInput) {
    const articleCode = trim(input.articleCode);
    const brand = trim(input.brand);
    const type = trim(input.type);
    const rawDescription = trim(input.description);
    const description = uniqueStockDescription(rawDescription, {
        brand,
        type,
        articleCode,
        serialNumber: trim(input.serialNumber),
    });
    const serials = parseSerialNumbers(
        input.serialNumbers ?? input.serialNumber ?? ""
    );
    const skippedSerials: string[] = [];
    const name =
        [brand, type].filter(Boolean).join(" ")
        || articleCode
        || trim(input.name)
        || description;

    if (!brand && !type && !articleCode && !name) {
        return {
            error: "Vul minstens artikelcode, merk of type in",
            status: 400 as const,
        };
    }

    let pakbonId: string | null = null;
    let destination = "Beginstock";
    if (input.pakbonId) {
        const pakbon = await prisma.pakbon.findFirst({
            where: {
                id: input.pakbonId,
                customerId: input.customerId,
            },
            select: {
                id: true,
                originalName: true,
                filename: true,
                project: true,
            },
        });
        if (!pakbon) {
            return {
                error: "Pakbon hoort niet bij deze opdrachtgever",
                status: 400 as const,
            };
        }
        pakbonId = pakbon.id;
        const pakbonNaam = pakbon.originalName || pakbon.filename || "";
        const project = (pakbon.project || "").trim();
        destination = ["Pakbon", pakbonNaam, project]
            .filter(Boolean)
            .join(" · ");
    }

    if (serials.length > 0) {
        const existing = await prisma.customerStockItem.findMany({
            where: {
                customerId: input.customerId,
                serialNumber: { not: null },
            },
            select: { serialNumber: true },
        });
        const taken = new Set(
            existing.map((row) => serialKey(row.serialNumber)).filter(Boolean)
        );
        const dubbel = serials.filter((sn) => taken.has(serialKey(sn)));
        if (dubbel.length > 0 && !input.skipExistingSerials) {
            return {
                error: `Serienummer al op de lijst: ${dubbel.join(", ")}`,
                status: 400 as const,
            };
        }
        if (input.skipExistingSerials) {
            skippedSerials.push(...dubbel);
            const nieuw = serials.filter((sn) => !taken.has(serialKey(sn)));
            if (nieuw.length === 0) {
                return { items: [], skippedSerials };
            }
            serials.splice(0, serials.length, ...nieuw);
        }
    }

    const last = await prisma.customerStockItem.findFirst({
        where: { customerId: input.customerId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
    });
    let sortOrder = last?.sortOrder ?? 0;

    const quantityRaw = Number(input.quantity);
    const bulkQty =
        Number.isFinite(quantityRaw) && quantityRaw >= 0
            ? Math.round(quantityRaw)
            : serials.length > 0
              ? 1
              : 0;

    const rows =
        serials.length > 0
            ? serials.map((serialNumber) => ({ serialNumber, quantity: 1 }))
            : [{ serialNumber: "", quantity: bulkQty }];

    const createdIds: string[] = [];
    for (const row of rows) {
        sortOrder += 1;
        const created = await prisma.customerStockItem.create({
            data: {
                customerId: input.customerId,
                name: name || "Artikel",
                articleCode: articleCode || null,
                brand: brand || null,
                type: type || null,
                serialNumber: row.serialNumber || null,
                description:
                    uniqueStockDescription(rawDescription, {
                        brand,
                        type,
                        articleCode,
                        serialNumber: row.serialNumber,
                    }) || null,
                quantity: row.quantity,
                sortOrder,
                pakbonId,
            },
        });
        createdIds.push(created.id);
        if (row.quantity > 0) {
            await prisma.customerStockMovement.create({
                data: {
                    itemId: created.id,
                    delta: row.quantity,
                    quantityAfter: row.quantity,
                    destination,
                    createdById: input.userId,
                },
            });
        }
    }

    const items = await prisma.customerStockItem.findMany({
        where: { id: { in: createdIds } },
        include: {
            movements: {
                orderBy: { createdAt: "desc" },
                take: 25,
                include: { createdBy: { select: { name: true } } },
            },
        },
        orderBy: { sortOrder: "asc" },
    });

    return { items: items.map(serializeStockItem), skippedSerials };
}
