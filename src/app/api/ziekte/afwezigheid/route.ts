import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/guard";
import { formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";
import { ensureSickLeaveTables } from "@/lib/ziekte/ensure";
import { tallyLeave, dailyContractHours } from "@/lib/ziekte/calc";
import {
    VACATION_DAYS_PER_YEAR,
    deductsFromVacationBalance,
    parseAftrekVakantie,
    parseLeaveOmvang,
    weekdaysInYear,
} from "@/lib/reports/vacation";
import { countsTowardVerzuim } from "@/constants/staffKind";

export async function GET(request: Request) {
    const guard = await requireApiUser();
    if (!guard.ok) return guard.response;

    const url = new URL(request.url);
    const requested = url.searchParams.get("userId");
    const office = guard.user.role === "admin" || guard.user.role === "office";
    const userId = office && requested ? requested : guard.user.id;
    const year = Number(url.searchParams.get("year")) || new Date().getFullYear();

    await ensureSickLeaveTables();

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, weekUren: true, staffKind: true },
    });
    if (!user) {
        return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
    }
    if (!countsTowardVerzuim(user.staffKind)) {
        return NextResponse.json({
            eligible: false,
            regels: [],
            message: "Verzuim geldt niet voor inleners.",
        });
    }

    const fromIso = `${year}-01-01`;
    const toIso = `${year}-12-31`;
    const today = formatAmsterdamDateIso(new Date());
    const clip = toIso > today ? today : toIso;
    const daily = dailyContractHours(user.weekUren);

    const sick = await prisma.sickLeave.findMany({ where: { userId } });
    let sickDays = 0;
    let sickHours = 0;
    for (const rec of sick) {
        const t = tallyLeave(rec, fromIso, clip, user.weekUren);
        sickDays += t.days;
        sickHours += t.hours;
    }

    const forms = await prisma.formSubmission.findMany({
        where: { userId, type: "verlof" },
    });
    let vacationUsed = 0;
    let specialDays = 0;
    for (const f of forms) {
        const data = (f.data ?? {}) as Record<string, unknown>;
        const from = typeof data.eersteDag === "string" ? data.eersteDag : "";
        const to = typeof data.laatsteDag === "string" ? data.laatsteDag : from;
        if (!from) continue;
        const days = weekdaysInYear(from, to, year);
        const type = data.typeVerlof;
        if (
            deductsFromVacationBalance(
                type,
                f.status,
                parseAftrekVakantie(data.aftrekVakantie)
            )
        ) {
            vacationUsed += days;
        } else if (f.status === "geaccepteerd") {
            const omvang = parseLeaveOmvang(data.omvang);
            if (!String(type || "").toLowerCase().startsWith("vakantie")) {
                specialDays += days;
            }
            void omvang;
        }
    }

    const entitled = VACATION_DAYS_PER_YEAR;
    const remaining = Math.max(0, entitled - vacationUsed);

    return NextResponse.json({
        year,
        userId,
        name: user.name,
        eligible: true,
        regels: [
            { label: "Beschikbare vakantie", dagen: entitled, uren: entitled * daily },
            { label: "Opgenomen vakantie", dagen: vacationUsed, uren: vacationUsed * daily },
            { label: "Resterende vakantie", dagen: remaining, uren: remaining * daily },
            { label: "Ziekteverzuim", dagen: sickDays, uren: Math.round(sickHours * 10) / 10 },
            { label: "Bijzonder verlof", dagen: specialDays, uren: specialDays * daily },
        ],
    });
}
