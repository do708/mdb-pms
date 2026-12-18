import { NextResponse } from "next/server";
import ExcelJS from "exceljs";

import { requireApiRole } from "@/lib/auth/guard";
import { generateZiekteverzuimPdf } from "@/lib/pdf/ziekteverzuimPdf";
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

    const bytes = await generateZiekteverzuimPdf({
        year: data.year,
        fromIso: data.fromIso,
        toIso: data.toIso,
        rijen: data.rijen ?? [],
        totaal: data.totaal,
        perMaand: data.perMaand,
    });
    return new NextResponse(Buffer.from(bytes), {
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="ziekteverzuim-${data.year}.pdf"`,
        },
    });
}
