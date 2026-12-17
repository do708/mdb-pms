export const A4_PORTRAIT_MM = { width: 210, height: 297 };
export const A4_LANDSCAPE_MM = { width: 297, height: 210 };

export const STICKER_PRESETS = [
    { id: "30", label: "30 × 30 mm", width: 30, height: 30 },
    { id: "40", label: "40 × 40 mm", width: 40, height: 40 },
    { id: "50", label: "50 × 50 mm", width: 50, height: 50 },
    { id: "60x40", label: "60 × 40 mm", width: 60, height: 40 },
    { id: "custom", label: "Vrij formaat", width: 40, height: 40 },
] as const;

export type StickerPresetId = (typeof STICKER_PRESETS)[number]["id"];

export type QrSheetLayoutInput = {
    landscape: boolean;
    stickerWidthMm: number;
    stickerHeightMm: number;
    marginMm: number;
    gapMm: number;
    copies: number;
    startRow: number;
    startCol: number;
    assetIds: string[];
};

export type QrSheetLayout = {
    pageWidthMm: number;
    pageHeightMm: number;
    stickerWidthMm: number;
    stickerHeightMm: number;
    marginMm: number;
    gapMm: number;
    cols: number;
    rows: number;
    perPage: number;
    skip: number;
    uniqueAssets: number;
    stickerCount: number;
    pageCount: number;
    slots: (string | null)[];
    pages: (string | null)[][];
};

function clamp(n: number, min: number, max: number): number {
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
}

export function uniqueAssetIds(ids: string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const id of ids) {
        const key = (id || "").trim();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(key);
    }
    return out;
}

export function computeQrSheetLayout(
    input: QrSheetLayoutInput
): QrSheetLayout {
    const page = input.landscape ? A4_LANDSCAPE_MM : A4_PORTRAIT_MM;
    const stickerW = clamp(input.stickerWidthMm, 15, 180);
    const stickerH = clamp(input.stickerHeightMm, 15, 250);
    const margin = clamp(input.marginMm, 0, 40);
    const gap = clamp(input.gapMm, 0, 20);
    const copies = clamp(Math.round(input.copies), 1, 20);

    const usableW = page.width - margin * 2;
    const usableH = page.height - margin * 2;
    const cols = Math.max(
        1,
        Math.floor((usableW + gap) / (stickerW + gap))
    );
    const rows = Math.max(
        1,
        Math.floor((usableH + gap) / (stickerH + gap))
    );
    const perPage = cols * rows;

    const startRow = clamp(Math.round(input.startRow), 1, rows);
    const startCol = clamp(Math.round(input.startCol), 1, cols);
    const skip = (startRow - 1) * cols + (startCol - 1);

    const ids = uniqueAssetIds(input.assetIds);
    const expanded: string[] = [];
    for (const id of ids) {
        for (let i = 0; i < copies; i++) expanded.push(id);
    }

    const slots: (string | null)[] = [
        ...Array(skip).fill(null),
        ...expanded,
    ];
    const pageCount = Math.max(1, Math.ceil(slots.length / perPage));
    const pages: (string | null)[][] = [];
    for (let i = 0; i < pageCount; i++) {
        const slice = slots.slice(i * perPage, (i + 1) * perPage);
        while (slice.length < perPage) slice.push(null);
        pages.push(slice);
    }

    return {
        pageWidthMm: page.width,
        pageHeightMm: page.height,
        stickerWidthMm: stickerW,
        stickerHeightMm: stickerH,
        marginMm: margin,
        gapMm: gap,
        cols,
        rows,
        perPage,
        skip,
        uniqueAssets: ids.length,
        stickerCount: expanded.length,
        pageCount,
        slots,
        pages,
    };
}
