import { uniqueStockDescription } from "@/lib/voorraad/description";

export type ScannedArtikel = {
    brand: string;
    type: string;
    articleCode: string;
    serialNumber: string;
    quantity: number;
    description: string;
};

const KNOWN_BRANDS = [
    "Samsung",
    "LG",
    "Philips",
    "Sony",
    "NEC",
    "Sharp",
    "Panasonic",
    "Iiyama",
    "BenQ",
    "Dell",
    "HP",
    "Lenovo",
    "Apple",
    "Vogel's",
    "Vogels",
    "Neomounts",
    "Chief",
    "Peerless",
    "Biamp",
    "Apart",
    "Connect-IT",
    "IAdea",
    "Virupa",
    "Vivolink",
    "Manhattan",
    "ELO",
    "eValue8",
    "ProTouch",
    "QPC",
    "NWS",
    "SCP",
    "Yealink",
    "Logitech",
    "Barco",
    "Christie",
    "Optoma",
    "Epson",
    "iiyama",
];

const SERIAL_LABEL =
    /\b(?:s\s*\/\s*n|serial(?:\s*(?:no|nr|number|#))?|serienummer|serie(?:\s*nr)?|sn)\b\s*[:.#]\s*([A-Z0-9][A-Z0-9\-\/]{4,31})/gi;

const ARTICLE_CODE = /\b(A\d{5}|\d{10})\b/i;

type ProductContext = {
    brand: string;
    type: string;
    articleCode: string;
    quantity: number;
    description: string;
};

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeBrand(brand: string): string {
    if (/^vogels$/i.test(brand)) return "Vogel's";
    if (/^iiyama$/i.test(brand)) return "Iiyama";
    return brand;
}

function normalizeType(brand: string, type: string): string {
    if (/^biamp$/i.test(brand) && /^cmge$/i.test(type)) return "CM6E";
    return type;
}

function findBrand(line: string): string {
    for (const brand of KNOWN_BRANDS) {
        const re = new RegExp(`\\b${escapeRegExp(brand)}\\b`, "i");
        if (re.test(line)) return normalizeBrand(brand);
    }
    return "";
}

function looksLikeSerial(token: string): boolean {
    const value = token.trim();
    if (value.length < 8 || value.length > 32) return false;
    if (!/\d/.test(value)) return false;
    if (/^\d+$/.test(value) && value.length < 12) return false;
    if (/^\d{13}$/.test(value)) return false;
    if (/^A\d{5}$/i.test(value)) return false;
    if (/verzend/i.test(value)) return false;
    if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(value)) return false;
    if (/^(19|20)\d{2}$/.test(value)) return false;
    if (/^(NL|BE)\d{2}[A-Z]{4}/i.test(value)) return false;
    return /^[A-Z0-9][A-Z0-9\-\/]{7,31}$/i.test(value);
}

function labeledSerials(line: string): string[] {
    const out: string[] = [];
    SERIAL_LABEL.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = SERIAL_LABEL.exec(line))) {
        const sn = match[1]?.trim();
        if (sn && looksLikeSerial(sn)) out.push(sn);
    }
    return out;
}

function quantityFromLine(line: string): number {
    const times = line.match(/\b(\d{1,3})\s*[x×]\b/i);
    if (times) return Math.max(1, Number(times[1]));
    const aantal = line.match(/\b(?:aantal|qty|quantity|stuks?)\s*[:.]?\s*(\d{1,3})\b/i);
    if (aantal) return Math.max(1, Number(aantal[1]));
    const delivered = line.match(/\b(\d{1,3})\s+(\d{1,3})\s*$/);
    if (
        delivered
        && (findBrand(line) || modelCodeFromLine(line) || ARTICLE_CODE.test(line))
    ) {
        return Math.max(1, Number(delivered[2]));
    }
    return 0;
}

function typeFromLine(line: string, brand: string): string {
    let rest = line;
    if (brand) {
        rest = rest.replace(new RegExp(escapeRegExp(brand), "ig"), " ");
        if (brand === "Vogel's") {
            rest = rest.replace(/\bvogels\b/ig, " ");
        }
    }
    rest = rest
        .replace(SERIAL_LABEL, " ")
        .replace(/\b\d{1,3}\s*[x×]\b/gi, " ")
        .replace(/\b(?:aantal|qty|quantity|stuks?)\s*[:.]?\s*\d{1,3}\b/gi, " ")
        .replace(ARTICLE_CODE, " ")
        .replace(/\b\d{1,3}\s+\d{1,3}\s*$/g, " ")
        .replace(/[^A-Za-z0-9+"'\-\/\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (rest.length < 2) return "";
    if (looksLikeSerial(rest.replace(/\s+/g, ""))) return "";
    return rest.slice(0, 80);
}

function isSerialSectionHeader(line: string): boolean {
    return /^(serienummers?|serial(?:\s*numbers?)?|s\/n'?s?)\s*:?\s*$/i.test(
        line.trim()
    );
}

function isNoiseLine(line: string): boolean {
    const value = line.trim();
    return /^(pakbon|packing\s*slip|afleverbon|leveringsbon|pagina|page|datum|date|klant|customer|adres|address|totaal|total)\b/i.test(
        value
    )
        || /@/.test(value)
        || /\+\d{2}/.test(value)
        || /\bverzendkosten\b/i.test(value)
        || /^verzend[\w-]*\b/i.test(value);
}

function isFooterLine(line: string): boolean {
    return /\b(iban|bic|kvk|btw|bank|rekening)\b/i.test(line)
        || /\bNL\d{2}[A-Z]{4}\b/i.test(line);
}

function modelCodeFromLine(line: string): string {
    const match = line.match(/\b([A-Z]{2}\d{2}[A-Z0-9]{6,}|PFW\s*\d{3,5}|QM\d{2}[A-Z0-9]*)\b/i);
    if (match?.[1]) return match[1].replace(/\s+/g, " ").trim();
    const brand = findBrand(line);
    if (!brand) return "";
    const afterBrand = line.match(
        new RegExp(
            `${escapeRegExp(brand)}\\s+([A-Z][A-Z0-9\\-\\/]{1,24})`,
            "i"
        )
    );
    return afterBrand?.[1]?.trim() || "";
}

function emptyContext(): ProductContext {
    return {
        brand: "",
        type: "",
        articleCode: "",
        quantity: 0,
        description: "",
    };
}

function hasProduct(ctx: ProductContext): boolean {
    return Boolean(ctx.brand || ctx.type || ctx.articleCode);
}

function flushProduct(
    ctx: ProductContext,
    serials: string[],
    out: ScannedArtikel[]
) {
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const sn of serials) {
        const key = sn.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(sn);
    }

    if (unique.length > 0) {
        for (const serialNumber of unique) {
            out.push({
                brand: ctx.brand,
                type: normalizeType(ctx.brand, ctx.type),
                articleCode: ctx.articleCode,
                serialNumber,
                quantity: 1,
                description: uniqueStockDescription(ctx.description, {
                    brand: ctx.brand,
                    type: ctx.type,
                    articleCode: ctx.articleCode,
                    serialNumber,
                }),
            });
        }
        return;
    }

    if (!hasProduct(ctx)) return;
    out.push({
        brand: ctx.brand,
        type: normalizeType(ctx.brand, ctx.type),
        articleCode: ctx.articleCode,
        serialNumber: "",
        quantity: ctx.quantity > 0 ? ctx.quantity : 1,
        description: uniqueStockDescription(ctx.description, {
            brand: ctx.brand,
            type: ctx.type,
            articleCode: ctx.articleCode,
        }),
    });
}

export function parsePakbonText(raw: string): ScannedArtikel[] {
    const lines = raw
        .replace(/\r/g, "\n")
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter(Boolean);

    const items: ScannedArtikel[] = [];
    let ctx = emptyContext();
    let serials: string[] = [];
    let inSerialSection = false;

    const startProduct = (line: string) => {
        flushProduct(ctx, serials, items);
        const brand = findBrand(line);
        const article = line.match(ARTICLE_CODE)?.[1]?.toUpperCase() || "";
        ctx = {
            brand,
            type: modelCodeFromLine(line) || typeFromLine(line, brand),
            articleCode: article,
            quantity: quantityFromLine(line),
            description: line,
        };
        serials = [];
        inSerialSection = false;
    };

    for (const line of lines) {
        if (isFooterLine(line)) break;
        if (isNoiseLine(line)) continue;

        if (isSerialSectionHeader(line)) {
            inSerialSection = true;
            continue;
        }

        const labeled = labeledSerials(line);
        if (labeled.length > 0) {
            serials.push(...labeled);
            const brand = findBrand(line);
            if (brand && !ctx.brand) ctx.brand = brand;
            const article = line.match(ARTICLE_CODE)?.[1]?.toUpperCase();
            if (article && !ctx.articleCode) ctx.articleCode = article;
            continue;
        }

        const tokens = line.split(/[\s,;|]+/).filter(Boolean);
        const serialTokens = tokens.filter(looksLikeSerial);
        const brand = findBrand(line);
        const article = line.match(ARTICLE_CODE)?.[1]?.toUpperCase() || "";
        const qty = quantityFromLine(line);
        const productLike =
            Boolean(brand || article || qty)
            || /\b(scherm|display|monitor|beeldscherm|player|beugel|bracket)\b/i.test(
                line
            );

        if (productLike && (brand || article || qty || serialTokens.length === 0)) {
            startProduct(line);
            continue;
        }

        const wholeLineSerial =
            tokens.length === 1 && looksLikeSerial(tokens[0] || "");
        if (
            serialTokens.length > 0
            && (inSerialSection || wholeLineSerial || hasProduct(ctx))
        ) {
            serials.push(...serialTokens.filter(looksLikeSerial));
            continue;
        }

        if (
            hasProduct(ctx)
            && !ctx.type
            && line.length > 2
            && line.length < 40
            && !/\b(euro|verzend|besteld|backorder|levering|artikel)\b/i.test(line)
        ) {
            ctx.type = line;
        }
    }

    flushProduct(ctx, serials, items);

    const seenSerial = new Set<string>();
    return items.filter((item) => {
        if (!item.serialNumber) {
            return Boolean(item.brand || item.type || item.articleCode);
        }
        const key = item.serialNumber.toLowerCase();
        if (seenSerial.has(key)) return false;
        seenSerial.add(key);
        return true;
    });
}

export function extractProjectHint(raw: string): string {
    const match = raw.match(
        /(?:project(?:naam)?|opmerking|referentie|ref\.?|uw\s*ref)\s*[:.#]\s*(.+)/i
    );
    return (match?.[1] || "").trim().slice(0, 120);
}
