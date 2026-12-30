import { uniqueStockDescription } from "@/lib/voorraad/description";

export type VoorraadMovementDto = {
    id: string;
    delta: number;
    quantityAfter: number;
    destination: string | null;
    createdByName: string | null;
    createdAt: string;
};

export type VoorraadItemDto = {
    id: string;
    name: string;
    articleCode: string;
    brand: string;
    type: string;
    serialNumber: string;
    description: string;
    quantity: number;
    countedAt: string | null;
    updatedAt: string;
    pakbonId: string;
    movements: VoorraadMovementDto[];
};

export type VoorraadItemFields = {
    articleCode: string;
    brand: string;
    type: string;
    serialNumber: string;
    description: string;
};

export function stockItemLabel(fields: {
    articleCode?: string | null;
    brand?: string | null;
    type?: string | null;
    name?: string | null;
    description?: string | null;
}): string {
    const brand = (fields.brand || "").trim();
    const type = (fields.type || "").trim();
    const code = (fields.articleCode || "").trim();
    const merkType = [brand, type].filter(Boolean).join(" ");
    if (brand && type) {
        return merkType;
    }
    if (merkType && code && !merkType.includes(code)) {
        return `${merkType} ${code}`.trim();
    }
    if (merkType) {
        return merkType;
    }
    const fallback = (code || fields.name || fields.description || "").trim();
    return fallback || "Artikel";
}

export function serializeStockItem(row: {
    id: string;
    name: string;
    articleCode?: string | null;
    brand?: string | null;
    type?: string | null;
    serialNumber?: string | null;
    description?: string | null;
    quantity: number;
    countedAt?: Date | null;
    updatedAt: Date;
    pakbonId?: string | null;
    movements?: {
        id: string;
        delta: number;
        quantityAfter: number;
        destination: string | null;
        createdAt: Date;
        createdBy?: { name: string | null } | null;
    }[];
}): VoorraadItemDto {
    const articleCode = (row.articleCode || "").trim();
    const brand = (row.brand || "").trim();
    const type = (row.type || "").trim();
    const serialNumber = (row.serialNumber || "").trim();
    const description = uniqueStockDescription(row.description || "", {
        brand,
        type,
        serialNumber,
        articleCode,
    });
    return {
        id: row.id,
        name: stockItemLabel({
            articleCode,
            brand,
            type,
            name: row.name,
            description,
        }),
        articleCode,
        brand,
        type,
        serialNumber,
        description,
        quantity: row.quantity,
        countedAt: row.countedAt ? row.countedAt.toISOString() : null,
        updatedAt: row.updatedAt.toISOString(),
        pakbonId: (row.pakbonId || "").trim(),
        movements: (row.movements ?? []).map((m) => ({
            id: m.id,
            delta: m.delta,
            quantityAfter: m.quantityAfter,
            destination: m.destination,
            createdByName: m.createdBy?.name ?? null,
            createdAt: m.createdAt.toISOString(),
        })),
    };
}
