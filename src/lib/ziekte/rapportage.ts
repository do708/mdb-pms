import { prisma } from "@/lib/prisma";
import { formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";
import { ensureSickLeaveTables } from "@/lib/ziekte/ensure";
import {
    tallyLeave,
    yearRosterHours,
    FULLTIME_YEAR_HOURS,
    type SickLeaveRecord,
} from "@/lib/ziekte/calc";
import { statusLabel } from "@/lib/ziekte/serialize";

/** Afgesloten melding: hele periode. Open melding: niet verder dan vandaag. */
function tallyPeriodTo(
    rec: SickLeaveRecord,
    rangeToIso: string,
    todayIso: string
): string {
    const closed = Boolean(rec.recoveredAt) || rec.status === "hersteld";
    if (closed) return rangeToIso;
    return rangeToIso < todayIso ? rangeToIso : todayIso;
}

export async function loadZiekteRapportage(params: URLSearchParams) {
    await ensureSickLeaveTables();
    const year = Number(params.get("year")) || new Date().getFullYear();
    const fromParam = params.get("from");
    const toParam = params.get("to");
    const userId = params.get("userId");
    const month = params.get("month");
    const quarter = params.get("quarter");

    let fromIso = `${year}-01-01`;
    let toIso = `${year}-12-31`;
    if (month && /^\d{4}-\d{2}$/.test(month)) {
        fromIso = `${month}-01`;
        const [y, m] = month.split("-").map(Number);
        const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
        toIso = `${month}-${String(last).padStart(2, "0")}`;
    } else if (quarter) {
        const q = Number(quarter);
        const startM = (q - 1) * 3 + 1;
        fromIso = `${year}-${String(startM).padStart(2, "0")}-01`;
        const endM = startM + 2;
        const last = new Date(Date.UTC(year, endM, 0)).getUTCDate();
        toIso = `${year}-${String(endM).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
    }
    if (fromParam && toParam) {
        fromIso = fromParam;
        toIso = toParam;
    }

    const today = formatAmsterdamDateIso(new Date());
    const clipTo = toIso > today ? today : toIso;

    const users = await prisma.user.findMany({
        where: {
            active: true,
            NOT: { staffKind: "inlener" },
            OR: [{ role: "engineer" }, { inPlanning: true }],
            ...(userId ? { id: userId } : {}),
        },
        select: { id: true, name: true, weekUren: true },
        orderBy: { name: "asc" },
    });

    const leaves = await prisma.sickLeave.findMany({
        where: userId ? { userId } : {},
    });

    const rijen = users.map((u) => {
        const mine = leaves.filter((l) => l.userId === u.id);
        let days = 0;
        let hours = 0;
        let count = 0;
        for (const rec of mine) {
            const periodTo = tallyPeriodTo(rec, toIso, clipTo);
            const t = tallyLeave(rec, fromIso, periodTo, u.weekUren);
            if (t.hours <= 0 && t.days <= 0) continue;
            count += 1;
            days += t.days;
            hours += t.hours;
        }
        const roster = yearRosterHours(year, u.weekUren);
        const pct = roster > 0 ? (hours / roster) * 100 : 0;
        const open = mine.find(
            (l) => l.status === "ziek" || l.status === "gedeeltelijk_hersteld"
        );
        return {
            userId: u.id,
            name: u.name || "Medewerker",
            meldingen: count,
            dagen: days,
            uren: Math.round(hours * 10) / 10,
            roosterUren: roster,
            percentage: Math.round(pct * 100) / 100,
            gemiddeldeDuur: count ? Math.round((days / count) * 10) / 10 : 0,
            status: open ? statusLabel(open.status) : "Beschikbaar",
        };
    });

    const totaalMeldingen = rijen.reduce((s, r) => s + r.meldingen, 0);
    const totaalDagen = rijen.reduce((s, r) => s + r.dagen, 0);
    const totaalUren = rijen.reduce((s, r) => s + r.uren, 0);
    const totaalRooster = rijen.reduce((s, r) => s + r.roosterUren, 0);

    const perMaand = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const start = `${year}-${String(m).padStart(2, "0")}-01`;
        const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
        const end = `${year}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
        let hours = 0;
        for (const u of users) {
            for (const rec of leaves.filter((l) => l.userId === u.id)) {
                hours += tallyLeave(
                    rec,
                    start,
                    tallyPeriodTo(rec, end, clipTo),
                    u.weekUren
                ).hours;
            }
        }
        return { maand: m, uren: Math.round(hours * 10) / 10 };
    });

    const prevYear = year - 1;
    const vorigJaarPerMaand = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const start = `${prevYear}-${String(m).padStart(2, "0")}-01`;
        const last = new Date(Date.UTC(prevYear, m, 0)).getUTCDate();
        const end = `${prevYear}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
        let hours = 0;
        for (const u of users) {
            for (const rec of leaves.filter((l) => l.userId === u.id)) {
                hours += tallyLeave(rec, start, end, u.weekUren).hours;
            }
        }
        return { maand: m, uren: Math.round(hours * 10) / 10 };
    });

    return {
        year,
        fromIso,
        toIso,
        fulltimeJaarUren: FULLTIME_YEAR_HOURS,
        rijen,
        totaal: {
            meldingen: totaalMeldingen,
            dagen: totaalDagen,
            uren: Math.round(totaalUren * 10) / 10,
            percentage:
                totaalRooster > 0
                    ? Math.round((totaalUren / totaalRooster) * 10000) / 100
                    : 0,
            gemiddeldeDuur: totaalMeldingen
                ? Math.round((totaalDagen / totaalMeldingen) * 10) / 10
                : 0,
        },
        perMaand,
        vorigJaarPerMaand,
    };
}
