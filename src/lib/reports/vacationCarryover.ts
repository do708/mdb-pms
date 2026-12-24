import { prisma } from "@/lib/prisma";
import { ensureVacationCarryoverTable } from "@/lib/reports/ensureVacationCarryover";
import type { VacationCarryLookup } from "@/lib/reports/vacation";

export async function loadVacationCarryLookup(): Promise<VacationCarryLookup> {
    await ensureVacationCarryoverTable();
    const rows = await prisma.vacationCarryover.findMany({
        select: { userId: true, year: true, days: true },
    });
    const lookup: VacationCarryLookup = new Map();
    for (const row of rows) {
        const days = Number(row.days);
        if (!Number.isFinite(days) || days < 0) {
            continue;
        }
        let byYear = lookup.get(row.userId);
        if (!byYear) {
            byYear = new Map();
            lookup.set(row.userId, byYear);
        }
        byYear.set(row.year, days);
    }
    return lookup;
}
