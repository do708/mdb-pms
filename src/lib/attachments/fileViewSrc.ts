/** Toon opslag-URL's via ingelogde proxy (publieke bucket-URL geeft anders 404 JSON). */
export function fileViewSrc(url: string | null | undefined): string {
    if (!url) return "";
    const trimmed = url.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("data:")) return trimmed;
    if (trimmed.startsWith("/api/files")) return trimmed;
    if (
        trimmed.startsWith("nas:")
        || trimmed.startsWith("/mdb-pms/")
    ) {
        return `/api/files?u=${encodeURIComponent(trimmed)}`;
    }
    if (
        trimmed.includes("/storage/")
        || trimmed.includes("supabase")
        || trimmed.includes("/object/public/")
        || trimmed.includes("workorder-files")
    ) {
        return `/api/files?u=${encodeURIComponent(trimmed)}`;
    }
    return trimmed;
}
