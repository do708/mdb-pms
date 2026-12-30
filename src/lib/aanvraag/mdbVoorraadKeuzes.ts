export type MdbVoorraadKeuze = {
    itemId: string;
    label: string;
    serialNumber: string;
    quantity: number;
};

export function parseMdbVoorraadKeuzes(value: unknown): MdbVoorraadKeuze[] {
    if (!Array.isArray(value)) {
        return [];
    }
    const out: MdbVoorraadKeuze[] = [];
    for (const row of value) {
        if (!row || typeof row !== "object") continue;
        const rec = row as Record<string, unknown>;
        const itemId = typeof rec.itemId === "string" ? rec.itemId.trim() : "";
        const label = typeof rec.label === "string" ? rec.label.trim() : "";
        const serialNumber =
            typeof rec.serialNumber === "string" ? rec.serialNumber.trim() : "";
        const quantity = Math.round(Number(rec.quantity));
        if (!itemId || !label || !Number.isFinite(quantity) || quantity < 1) {
            continue;
        }
        out.push({ itemId, label, serialNumber, quantity });
    }
    return out;
}

export function formatMdbVoorraadKeuze(keuze: MdbVoorraadKeuze): string {
    const sn = keuze.serialNumber ? ` · S/N ${keuze.serialNumber}` : "";
    const qty = keuze.quantity > 1 ? `${keuze.quantity}× ` : "";
    return `${qty}${keuze.label}${sn}`;
}
