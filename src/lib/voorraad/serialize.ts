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
    quantity: number;
    updatedAt: string;
    movements: VoorraadMovementDto[];
};

export function serializeStockItem(row: {
    id: string;
    name: string;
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
    return {
        id: row.id,
        name: row.name,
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
