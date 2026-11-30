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
