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
    const parts = [fields.brand, fields.type]
        .map((v) => (v || "").trim())
        .filter(Boolean);
    if (parts.length) return parts.join(" ");
    const fallback = (
        fields.articleCode ||
        fields.name ||
        fields.description ||
        ""
    ).trim();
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
    const description = (row.description || "").trim();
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
