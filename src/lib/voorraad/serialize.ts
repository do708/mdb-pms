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
    brand: string;
    type: string;
    serialNumber: string;
    description: string;
    quantity: number;
    updatedAt: string;
    movements: VoorraadMovementDto[];
};

export type VoorraadItemFields = {
    brand: string;
    type: string;
    serialNumber: string;
    description: string;
};

export function stockItemLabel(fields: {
    brand?: string | null;
    type?: string | null;
    name?: string | null;
    description?: string | null;
}): string {
    const parts = [fields.brand, fields.type]
        .map((v) => (v || "").trim())
        .filter(Boolean);
    if (parts.length) return parts.join(" ");
    const fallback = (fields.name || fields.description || "").trim();
    return fallback || "Artikel";
}

export function serializeStockItem(row: {
    id: string;
    name: string;
    brand?: string | null;
    type?: string | null;
    serialNumber?: string | null;
    description?: string | null;
    quantity: number;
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
    const brand = (row.brand || "").trim();
    const type = (row.type || "").trim();
    const serialNumber = (row.serialNumber || "").trim();
    const description = (row.description || "").trim();
    return {
        id: row.id,
        name: stockItemLabel({
            brand,
            type,
            name: row.name,
            description,
        }),
        brand,
        type,
        serialNumber,
        description,
        quantity: row.quantity,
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
