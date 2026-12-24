import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import {
    VACATION_DAYS_PER_YEAR,
    carryDaysIntoYear,
    vacationBalanceForUser,
    vacationBalances,
    vacationItemsFromForms,
    yearFromDateKey,
    type VacationBalance,
} from "@/lib/reports/vacation";
import { loadVacationCarryLookup } from "@/lib/reports/vacationCarryover";

export async function GET(request: NextRequest) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) {
        return guard.response;
    }

    try {
        const yearParam = request.nextUrl.searchParams.get("year");
        const year = yearFromDateKey(
            yearParam && /^\d{4}$/.test(yearParam)
                ? `${yearParam}-01-01`
                : null
        );

        const [engineers, vacationForms, carry] = await Promise.all([
            prisma.user.findMany({
                where: {
                    active: true,
                    OR: [
                        { role: "office" },
                        { role: "admin", inPlanning: true },
                        { role: "engineer", staffKind: "monteur" },
                    ],
                },
                select: {
                    id: true,
                    name: true,
                },
                orderBy: {
                    name: "asc",
                },
            }),
            prisma.formSubmission.findMany({
                where: {
                    type: "verlof",
                    status: {
                        in: ["geaccepteerd", "ingediend"],
                    },
                },
                select: {
                    status: true,
                    data: true,
                    user: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            }),
            loadVacationCarryLookup(),
        ]);

        const leaves = vacationItemsFromForms(vacationForms);
        const byId = new Map<string, VacationBalance>(
            vacationBalances(leaves, year, carry).map((row) => [row.userId, row])
        );

        const nextYear = year + 1;
        const balances = engineers.map((engineer) => {
            const existing = byId.get(engineer.id);
            const balance = existing
                ? {
                    ...existing,
                    name: engineer.name ?? existing.name,
                }
                : {
                    ...vacationBalanceForUser(
                        leaves,
                        engineer.id,
                        year,
                        carry
                    ),
                    name: engineer.name ?? "Onbekend",
                };
            const carryToNext = carryDaysIntoYear(
                carry,
                engineer.id,
                nextYear
            );
            return {
                ...balance,
                carryToNextYear: carryToNext ?? null,
                carryToNextYearSet: carryToNext !== undefined,
            };
        });

        const years = new Set<number>([
            year,
            nextYear,
            new Date().getFullYear(),
            new Date().getFullYear() + 1,
        ]);
        for (const item of leaves) {
            years.add(yearFromDateKey(item.from));
            years.add(yearFromDateKey(item.to));
        }

        return NextResponse.json({
            year,
            entitledBase: VACATION_DAYS_PER_YEAR,
            years: [...years].sort((a, b) => b - a),
            balances,
        });
    } catch (error) {
        console.error("VACATION TEAM ERROR", error);
        return NextResponse.json(
            { error: "Vakantiedagen overzicht ophalen mislukt" },
            { status: 500 }
        );
    }
}
