import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { requireApiRole } from "@/lib/auth/guard";
import { loadZiekteRapportage } from "@/lib/ziekte/rapportage";

const BLUE = "FF0066FF";

export async function GET(request: Request) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    const url = new URL(request.url);
    const format = url.searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
    const data = await loadZiekteRapportage(url.searchParams);

    if (format === "xlsx") {
        const wb = new ExcelJS.Workbook();
        const sheet = wb.addWorksheet("Ziekteverzuim");
        sheet.addRow([
            "Medewerker",
            "Ziekmeldingen",
            "Ziektedagen",
            "Ziekte-uren",
            "Verzuimpercentage",
            "Status",
        ]);
        const header = sheet.getRow(1);
        header.font = { bold: true, color: { argb: "FFFFFFFF" } };
        header.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: BLUE },
        };
        for (const r of data.rijen ?? []) {
            sheet.addRow([
                r.name,
                r.meldingen,
                r.dagen,
                r.uren,
                `${r.percentage}%`,
                r.status,
            ]);
        }
        sheet.addRow([
            "Totaal",
            data.totaal?.meldingen,
            data.totaal?.dagen,
            data.totaal?.uren,
            `${data.totaal?.percentage}%`,
            "",
        ]);
        const buf = await wb.xlsx.writeBuffer();
        return new NextResponse(Buffer.from(buf), {
            headers: {
                "Content-Type":
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "Content-Disposition": `attachment; filename="ziekteverzuim-${data.year}.xlsx"`,
            },
        });
    }

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595, 842]);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let y = 800;
    page.drawText(`Ziekteverzuim ${data.year}`, {
        x: 40,
        y,
        size: 16,
        font: bold,
        color: rgb(0, 0.4, 1),
    });
    y -= 28;
    const lines = [
        `Totaal meldingen: ${data.totaal?.meldingen ?? 0}`,
        `Ziektedagen: ${data.totaal?.dagen ?? 0}`,
        `Ziekte-uren: ${data.totaal?.uren ?? 0}`,
        `Verzuim: ${data.totaal?.percentage ?? 0}%`,
        "",
        ...((data.rijen ?? []) as { name: string; meldingen: number; dagen: number; uren: number; percentage: number; status: string }[]).map(
            (r) =>
                `${r.name}: ${r.meldingen} meldingen, ${r.dagen} dagen, ${r.uren} u, ${r.percentage}% (${r.status})`
        ),
    ];
    for (const line of lines) {
        if (y < 50) break;
        page.drawText(line.slice(0, 110), { x: 40, y, size: 9, font });
        y -= 14;
    }
    const bytes = await pdf.save();
    return new NextResponse(Buffer.from(bytes), {
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="ziekteverzuim-${data.year}.pdf"`,
        },
    });
}
