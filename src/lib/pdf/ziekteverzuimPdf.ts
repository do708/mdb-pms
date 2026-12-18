import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from "pdf-lib";

import {
    loadMdbLogoPng,
    MDB_BLUE,
    MDB_NAVY,
    MDB_PINK,
    MDB_SECTION_BG,
    MDB_YELLOW,
} from "@/lib/pdf/mdbBrand";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 36;
const SLATE = rgb(0.29, 0.33, 0.39);
const MUTED = rgb(0.45, 0.5, 0.56);
const LINE = rgb(0.88, 0.9, 0.93);
const WHITE = rgb(1, 1, 1);
const GREEN = rgb(0.02, 0.48, 0.32);
const RED = rgb(0.72, 0.11, 0.11);

const MONTHS = [
    "jan",
    "feb",
    "mrt",
    "apr",
    "mei",
    "jun",
    "jul",
    "aug",
    "sep",
    "okt",
    "nov",
    "dec",
];

export type ZiekteverzuimPdfRij = {
    name: string;
    meldingen: number;
    dagen: number;
    uren: number;
    percentage: number;
    status: string;
};

export type ZiekteverzuimPdfData = {
    year: number;
    fromIso?: string;
    toIso?: string;
    rijen: ZiekteverzuimPdfRij[];
    totaal: {
        meldingen: number;
        dagen: number;
        uren: number;
        percentage: number;
        gemiddeldeDuur: number;
    };
    perMaand?: { maand: number; uren: number }[];
};

function nl(n: number, digits = 0): string {
    return n.toLocaleString("nl-NL", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}

function pct(n: number): string {
    return `${nl(n, 2)}%`;
}

function isoToNl(iso?: string): string | null {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split("-");
    return `${d}-${m}-${y}`;
}

function clip(text: string, font: PDFFont, size: number, maxW: number): string {
    if (font.widthOfTextAtSize(text, size) <= maxW) return text;
    let t = text;
    while (t.length > 1 && font.widthOfTextAtSize(`${t}…`, size) > maxW) {
        t = t.slice(0, -1);
    }
    return `${t}…`;
}

function drawRight(
    page: PDFPage,
    text: string,
    xRight: number,
    y: number,
    size: number,
    font: PDFFont,
    color: ReturnType<typeof rgb>
) {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: xRight - w, y, size, font, color });
}

export async function generateZiekteverzuimPdf(
    data: ZiekteverzuimPdfData
): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

    let logo:
        | { width: number; height: number; draw: (page: PDFPage, x: number, y: number, h: number) => void }
        | null = null;
    try {
        const embedded = await pdf.embedPng(loadMdbLogoPng());
        logo = {
            width: embedded.width,
            height: embedded.height,
            draw: (page, x, y, h) => {
                const w = (embedded.width / embedded.height) * h;
                page.drawImage(embedded, { x, y, width: w, height: h });
            },
        };
    } catch {
        logo = null;
    }

    const rijen = data.rijen ?? [];
    const totaal = data.totaal;
    const innerW = PAGE_W - MARGIN * 2;
    const cols = {
        name: MARGIN + 10,
        meldingen: MARGIN + 248,
        dagen: MARGIN + 318,
        uren: MARGIN + 388,
        pct: MARGIN + 458,
        status: MARGIN + innerW - 10,
    };
    const rowH = 22;
    const headerH = 26;

    const periodFrom = isoToNl(data.fromIso);
    const periodTo = isoToNl(data.toIso);
    const periodLabel =
        periodFrom && periodTo && (data.fromIso !== `${data.year}-01-01` || data.toIso !== `${data.year}-12-31`)
            ? `${periodFrom} t/m ${periodTo}`
            : `Kalenderjaar ${data.year}`;

    function addPage(isFirst: boolean): PDFPage {
        const page = pdf.addPage([PAGE_W, PAGE_H]);
        page.drawRectangle({
            x: 0,
            y: PAGE_H - 72,
            width: PAGE_W,
            height: 72,
            color: MDB_NAVY,
        });
        page.drawRectangle({
            x: 0,
            y: PAGE_H - 76,
            width: PAGE_W,
            height: 4,
            color: MDB_YELLOW,
        });

        let titleX = MARGIN;
        if (logo) {
            const h = 22;
            const w = (logo.width / logo.height) * h;
            logo.draw(page, MARGIN, PAGE_H - 48, h);
            titleX = MARGIN + w + 12;
        }
        page.drawText("Ziekteverzuim", {
            x: titleX,
            y: PAGE_H - 36,
            size: 16,
            font: bold,
            color: WHITE,
        });
        page.drawText(periodLabel, {
            x: titleX,
            y: PAGE_H - 52,
            size: 9,
            font,
            color: rgb(0.75, 0.82, 0.92),
        });
        const right = `MDB · ${data.year}`;
        drawRight(page, right, PAGE_W - MARGIN, PAGE_H - 40, 9, font, rgb(0.75, 0.82, 0.92));

        page.drawRectangle({
            x: 0,
            y: 0,
            width: PAGE_W,
            height: 28,
            color: MDB_SECTION_BG,
        });
        page.drawText(
            "Verzuim % = ziekte-uren ÷ roosteruren (voltijd 2.080 uur/jaar, feestdagen uitgesloten).",
            {
                x: MARGIN,
                y: 11,
                size: 7.5,
                font,
                color: MUTED,
            }
        );

        if (isFirst) {
            const cardY = PAGE_H - 148;
            const cards = [
                { label: "Meldingen", value: nl(totaal.meldingen), accent: MDB_BLUE },
                { label: "Ziektedagen", value: nl(totaal.dagen, 1), accent: MDB_PINK },
                { label: "Ziekte-uren", value: nl(totaal.uren, 1), accent: MDB_YELLOW },
                { label: "Verzuim", value: pct(totaal.percentage), accent: MDB_BLUE },
            ];
            const gap = 10;
            const cardW = (innerW - gap * 3) / 4;
            cards.forEach((card, i) => {
                const x = MARGIN + i * (cardW + gap);
                page.drawRectangle({
                    x,
                    y: cardY,
                    width: cardW,
                    height: 52,
                    color: WHITE,
                    borderColor: LINE,
                    borderWidth: 0.8,
                });
                page.drawRectangle({
                    x,
                    y: cardY + 50,
                    width: cardW,
                    height: 2,
                    color: card.accent,
                });
                page.drawText(card.label.toUpperCase(), {
                    x: x + 10,
                    y: cardY + 34,
                    size: 7,
                    font: bold,
                    color: MUTED,
                });
                page.drawText(card.value, {
                    x: x + 10,
                    y: cardY + 12,
                    size: 16,
                    font: bold,
                    color: MDB_NAVY,
                });
            });
        }

        return page;
    }

    function drawTableHeader(page: PDFPage, y: number) {
        page.drawRectangle({
            x: MARGIN,
            y: y - 6,
            width: innerW,
            height: headerH,
            color: MDB_BLUE,
        });
        const ty = y + 2;
        page.drawText("Medewerker", { x: cols.name, y: ty, size: 8, font: bold, color: WHITE });
        drawRight(page, "Meldingen", cols.meldingen, ty, 8, bold, WHITE);
        drawRight(page, "Dagen", cols.dagen, ty, 8, bold, WHITE);
        drawRight(page, "Uren", cols.uren, ty, 8, bold, WHITE);
        drawRight(page, "Verzuim %", cols.pct, ty, 8, bold, WHITE);
        drawRight(page, "Status", cols.status, ty, 8, bold, WHITE);
    }

    function drawRow(
        page: PDFPage,
        y: number,
        rij: ZiekteverzuimPdfRij | "totaal",
        zebra: boolean
    ) {
        const isTotal = rij === "totaal";
        page.drawRectangle({
            x: MARGIN,
            y: y - 6,
            width: innerW,
            height: rowH,
            color: isTotal ? rgb(0.93, 0.96, 1) : zebra ? MDB_SECTION_BG : WHITE,
        });
        if (!isTotal) {
            page.drawLine({
                start: { x: MARGIN, y: y - 6 },
                end: { x: MARGIN + innerW, y: y - 6 },
                thickness: 0.4,
                color: LINE,
            });
        }
        const ty = y + 1;
        const f = isTotal ? bold : font;
        const color = MDB_NAVY;
        const name = isTotal ? "Totaal" : rij.name;
        const meldingen = isTotal ? totaal.meldingen : rij.meldingen;
        const dagen = isTotal ? totaal.dagen : rij.dagen;
        const uren = isTotal ? totaal.uren : rij.uren;
        const percentage = isTotal ? totaal.percentage : rij.percentage;
        const status = isTotal ? "" : rij.status;
        page.drawText(clip(name, f, 9, 170), {
            x: cols.name,
            y: ty,
            size: 9,
            font: f,
            color,
        });
        drawRight(page, nl(meldingen), cols.meldingen, ty, 9, f, color);
        drawRight(page, nl(dagen, 1), cols.dagen, ty, 9, f, color);
        drawRight(page, nl(uren, 1), cols.uren, ty, 9, f, color);
        drawRight(page, pct(percentage), cols.pct, ty, 9, f, color);
        if (status) {
            const available = status === "Beschikbaar";
            drawRight(
                page,
                status,
                cols.status,
                ty,
                8,
                bold,
                available ? GREEN : RED
            );
        }
    }

    function drawMonthly(page: PDFPage, yTop: number) {
        const months = data.perMaand ?? [];
        if (months.length === 0) return;
        const boxH = 118;
        const y = yTop - boxH;
        page.drawRectangle({
            x: MARGIN,
            y,
            width: innerW,
            height: boxH,
            color: WHITE,
            borderColor: LINE,
            borderWidth: 0.8,
        });
        page.drawText("Maandelijks verzuim (uren)", {
            x: MARGIN + 12,
            y: y + boxH - 16,
            size: 9,
            font: bold,
            color: MDB_NAVY,
        });
        const maxU = Math.max(1, ...months.map((m) => m.uren));
        const chartX = MARGIN + 16;
        const chartW = innerW - 32;
        const chartBottom = y + 22;
        const chartH = 68;
        const barGap = 6;
        const barW = (chartW - barGap * 11) / 12;
        months.forEach((m, i) => {
            const h = Math.max(m.uren > 0 ? 3 : 0, (m.uren / maxU) * chartH);
            const x = chartX + i * (barW + barGap);
            page.drawRectangle({
                x,
                y: chartBottom,
                width: barW,
                height: h,
                color: m.uren > 0 ? MDB_BLUE : LINE,
            });
            const label = MONTHS[m.maand - 1] ?? "";
            const lw = font.widthOfTextAtSize(label, 7);
            page.drawText(label, {
                x: x + (barW - lw) / 2,
                y: chartBottom - 12,
                size: 7,
                font,
                color: MUTED,
            });
        });
        page.drawText(
            `Gemiddelde duur ${nl(totaal.gemiddeldeDuur, 1)} dagen per melding`,
            {
                x: MARGIN + 12,
                y: y + boxH - 28,
                size: 8,
                font,
                color: SLATE,
            }
        );
    }

    let page = addPage(true);
    let y = PAGE_H - 168;
    drawTableHeader(page, y);
    y -= headerH + 2;

    const footerSafe = 42;
    const chartSpace = 130;
    rijen.forEach((rij, i) => {
        if (y < footerSafe + rowH + chartSpace) {
            page = addPage(false);
            y = PAGE_H - 100;
            drawTableHeader(page, y);
            y -= headerH + 2;
        }
        drawRow(page, y, rij, i % 2 === 1);
        y -= rowH;
    });
    if (y < footerSafe + rowH + chartSpace) {
        page = addPage(false);
        y = PAGE_H - 100;
        drawTableHeader(page, y);
        y -= headerH + 2;
    }
    drawRow(page, y, "totaal", false);
    y -= rowH + 18;
    if (y < footerSafe + 118) {
        page = addPage(false);
        y = PAGE_H - 100;
    }
    drawMonthly(page, y);

    const pages = pdf.getPages();
    pages.forEach((p, i) => {
        const label = `Pagina ${i + 1} van ${pages.length}`;
        drawRight(p, label, PAGE_W - MARGIN, 11, 7.5, font, MUTED);
    });

    return pdf.save();
}
