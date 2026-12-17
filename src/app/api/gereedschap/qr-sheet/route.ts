import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { canSeeAsset, requireToolUser } from "@/lib/gereedschap/access";
import { generateQrSheetHtml } from "@/lib/gereedschap/qrSheetHtml";
import { generateQrSheetPdf } from "@/lib/gereedschap/qrSheetPdf";
import { uniqueAssetIds } from "@/lib/gereedschap/qrSheetLayout";

export const maxDuration = 60;
export const runtime = "nodejs";

function num(value: unknown, fallback: number): number {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : fallback;
}

export async function POST(request: NextRequest) {
    const guard = await requireToolUser();
    if (!guard.ok) return guard.response;

    try {
        const body = await request.json().catch(() => ({}));
        const ids = uniqueAssetIds(
            Array.isArray(body.assetIds) ? body.assetIds.map(String) : []
        );
        if (ids.length === 0) {
            return NextResponse.json(
                { error: "Selecteer minstens één gereedschap" },
                { status: 400 }
            );
        }
        if (ids.length > 400) {
            return NextResponse.json(
                { error: "Maximaal 400 unieke codes per vel" },
                { status: 400 }
            );
        }

        const rows = await prisma.toolAsset.findMany({
            where: { id: { in: ids }, archivedAt: null },
            select: { id: true, code: true, name: true, assignedUserId: true },
        });
        const visible = rows.filter((row) =>
            canSeeAsset(guard.caps, guard.user.id, row.assignedUserId)
        );
        if (visible.length === 0) {
            return NextResponse.json(
                { error: "Geen gereedschap om af te drukken" },
                { status: 404 }
            );
        }

        const ordered = ids
            .map((id) => visible.find((row) => row.id === id))
            .filter((row): row is (typeof visible)[number] => Boolean(row));

        const appUrl = (
            process.env.NEXT_PUBLIC_APP_URL ||
            request.nextUrl.origin ||
            "https://pms.mdb-networks.nl"
        ).replace(/\/$/, "");

        const payload = {
            assets: ordered.map((row) => ({
                id: row.id,
                code: row.code,
                name: row.name,
            })),
            assetIds: ordered.map((row) => row.id),
            appUrl,
            landscape: Boolean(body.landscape),
            stickerWidthMm: num(body.stickerWidthMm, 40),
            stickerHeightMm: num(body.stickerHeightMm, 40),
            marginMm: num(body.marginMm, 10),
            gapMm: num(body.gapMm, 2),
            copies: num(body.copies, 1),
            startRow: num(body.startRow, 1),
            startCol: num(body.startCol, 1),
            showLogo: body.showLogo !== false,
            showCut: body.showCut !== false,
        };

        const format = body.format === "pdf" ? "pdf" : "html";
        if (format === "pdf") {
            const { pdf, layout } = await generateQrSheetPdf(payload);
            return new NextResponse(new Uint8Array(pdf), {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition":
                        'attachment; filename="MDB_Gereedschap_QR-stickers.pdf"',
                    "Cache-Control": "no-store",
                    "X-QR-Pages": String(layout.pageCount),
                    "X-QR-Stickers": String(layout.stickerCount),
                },
            });
        }

        const { html, layout } = await generateQrSheetHtml(payload);
        return NextResponse.json({
            html,
            stats: {
                uniqueAssets: layout.uniqueAssets,
                stickerCount: layout.stickerCount,
                pageCount: layout.pageCount,
                perPage: layout.perPage,
                cols: layout.cols,
                rows: layout.rows,
            },
        });
    } catch (error) {
        console.error("GEREEDSCHAP QR SHEET", error);
        return NextResponse.json(
            { error: "QR-vel maken mislukt" },
            { status: 500 }
        );
    }
}
