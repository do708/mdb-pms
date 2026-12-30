/** Serienummers uit plaktekst: nieuwe regel, komma of puntkomma. */
export function parseSerialNumbers(raw: unknown): string[] {
    const text =
        typeof raw === "string"
            ? raw
            : Array.isArray(raw)
              ? raw.map((v) => String(v ?? "")).join("\n")
              : "";
    const seen = new Set<string>();
    const out: string[] = [];
    for (const part of text.split(/[\n,;]+/)) {
        const sn = part.trim();
        if (!sn) continue;
        const key = sn.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(sn);
    }
    return out;
}

export function serialKey(value: string | null | undefined): string {
    return (value || "").trim().toLowerCase();
}
