import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensureVacationCarryoverTable } from "@/lib/reports/ensureVacationCarryover";

export async function PUT(request: Request) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureVacationCarryoverTable();
        const body = (await request.json().catch(() => ({}))) as {
            userId?: unknown;
            intoYear?: unknown;
            days?: unknown;
        };
        const userId = typeof body.userId === "string" ? body.userId : "";
        const intoYear = Math.round(Number(body.intoYear));
        const days = Math.round(Number(body.days) * 2) / 2;

        if (!userId) {
            return NextResponse.json(
                { error: "Geen medewerker" },
                { status: 400 }
            );
        }
        if (!Number.isFinite(intoYear) || intoYear < 2020 || intoYear > 2100) {
            return NextResponse.json(
                { error: "Ongeldig jaar" },
                { status: 400 }
            );
        }
        if (!Number.isFinite(days) || days < 0 || days > 93) {
            return NextResponse.json(
                { error: "Kies een aantal dagen van 0 tot 93" },
                { status: 400 }
            );
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });
        if (!user) {
            return NextResponse.json(
                { error: "Medewerker niet gevonden" },
                { status: 404 }
            );
        }

        const row = await prisma.vacationCarryover.upsert({
            where: {
                userId_year: { userId, year: intoYear },
            },
            create: {
                userId,
                year: intoYear,
                days,
                setById: guard.user.id,
            },
            update: {
                days,
                setById: guard.user.id,
            },
        });

        return NextResponse.json({
            userId: row.userId,
            intoYear: row.year,
            days: row.days,
        });
    } catch (error) {
        console.error("VACATION CARRYOVER PUT", error);
        return NextResponse.json(
            { error: "Meenemen vastleggen mislukt" },
            { status: 500 }
        );
    }
}
