/** Standaard bus-kenteken per voornaam (uit voertuigenlijst). */
export const DEFAULT_USER_VOERTUIGEN: {
    namePrefix: string;
    kenteken: string;
}[] = [
    { namePrefix: "michel", kenteken: "VKB-01-K" },
    { namePrefix: "loes", kenteken: "L-952-LH" },
    { namePrefix: "jordy", kenteken: "V-96-HBN" },
    { namePrefix: "terice", kenteken: "VNJ-18-K" },
    { namePrefix: "dominic", kenteken: "VVK-34-P" },
    { namePrefix: "johan", kenteken: "V-76-KVZ" },
];

export function normalizeKenteken(value: unknown): string | null {
    const raw = String(value ?? "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "-");
    return raw || null;
}

/** Unieke kentekens voor keuzelijsten (standaardbussen + extra van gebruikers). */
export function uniqueKentekens(
    extra: Array<string | null | undefined> = []
): string[] {
    const set = new Set<string>();
    for (const row of DEFAULT_USER_VOERTUIGEN) {
        const k = normalizeKenteken(row.kenteken);
        if (k) set.add(k);
    }
    for (const value of extra) {
        const k = normalizeKenteken(value);
        if (k) set.add(k);
    }
    return Array.from(set);
}
