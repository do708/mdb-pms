function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripToken(text: string, token: string): string {
    const value = token.trim();
    if (!value) return text;
    return text.replace(new RegExp(escapeRegExp(value), "ig"), " ");
}

export function uniqueStockDescription(
    description: string,
    fields: {
        brand?: string | null;
        type?: string | null;
        serialNumber?: string | null;
        articleCode?: string | null;
    }
): string {
    let text = (description || "").replace(/\s+/g, " ").trim();
    if (!text) return "";

    const brand = (fields.brand || "").trim();
    const type = (fields.type || "").trim();
    const serialNumber = (fields.serialNumber || "").trim();
    const articleCode = (fields.articleCode || "").trim();

    text = stripToken(text, brand);
    if (/^vogel'?s$/i.test(brand)) {
        text = stripToken(text, "Vogels");
        text = stripToken(text, "Vogel's");
    }
    text = stripToken(text, type);
    if (type.includes(" ")) {
        text = stripToken(text, type.replace(/\s+/g, ""));
    }
    text = stripToken(text, serialNumber);
    text = stripToken(text, articleCode);

    text = text
        .replace(/\b\d{1,3}\s+\d{1,3}\b/g, " ")
        .replace(/[|]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    if (!text) return "";
    if (text.toLowerCase() === type.toLowerCase()) return "";
    if (text.toLowerCase() === brand.toLowerCase()) return "";
    return text;
}
