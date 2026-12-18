import {
    addAmsterdamCalendarDays,
    amsterdamLocalToDate,
    formatAmsterdamDateIso,
} from "@/lib/datetime/amsterdam";
import { isAmsterdamWorkdayIso, listWorkdayIsos } from "@/lib/planning/findAvailability";

export const FULLTIME_WEEK_HOURS = 40;
export const FULLTIME_YEAR_HOURS = 2080;

export type SickLeaveRecord = {
    id: string;
    userId: string;
    firstDay: Date | string;
    startTime: string;
    scope: string;
    hours: number | null;
    expectedEnd: Date | string | null;
    recoveredAt: Date | string | null;
    recoveredTime: string | null;
    status: string;
};

function toIso(value: Date | string): string {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        return value.slice(0, 10);
    }
    return formatAmsterdamDateIso(
        value instanceof Date ? value : new Date(value)
    );
}

export function dailyContractHours(weekUren: number | null | undefined): number {
    const week = Number(weekUren);
    const w = Number.isFinite(week) && week > 0 ? week : FULLTIME_WEEK_HOURS;
    return (w / FULLTIME_WEEK_HOURS) * 8;
}

export function yearRosterHours(
    year: number,
    weekUren: number | null | undefined
): number {
    const daily = dailyContractHours(weekUren);
    const start = `${year}-01-01`;
    const days = listWorkdayIsos(start, 370).filter((iso) =>
        iso.startsWith(String(year))
    );
    return Math.round(days.length * daily * 100) / 100;
}

export function effectiveEndIso(
    rec: SickLeaveRecord,
    todayIso: string
): string {
    if (rec.recoveredAt) {
        const recIso = toIso(rec.recoveredAt);
        return formatAmsterdamDateIso(
            addAmsterdamCalendarDays(amsterdamLocalToDate(recIso, "12:00"), -1)
        );
    }
    if (rec.status === "hersteld" && rec.expectedEnd) {
        return toIso(rec.expectedEnd);
    }
    return todayIso;
}

export function workdaysInRange(fromIso: string, toIso: string): string[] {
    if (toIso < fromIso) return [];
    return listWorkdayIsos(fromIso, 400).filter(
        (iso) => iso >= fromIso && iso <= toIso
    );
}

export function hoursOnDay(
    rec: SickLeaveRecord,
    dayIso: string,
    weekUren?: number | null
): number {
    const first = toIso(rec.firstDay);
    const last = rec.recoveredAt
        ? toIso(rec.recoveredAt)
        : rec.status === "hersteld"
          ? toIso(rec.recoveredAt || rec.expectedEnd || first)
          : "9999-12-31";
    // recoveredAt = eerste dag weer beter (die dag telt niet mee als ziek).
    if (dayIso < first || (rec.recoveredAt ? dayIso >= last : dayIso > last)) {
        return 0;
    }
    if (!isAmsterdamWorkdayIso(dayIso)) return 0;

    const daily = dailyContractHours(weekUren);
    if (rec.scope === "gedeeltelijk" || rec.status === "gedeeltelijk_hersteld") {
        const h = Number(rec.hours);
        if (Number.isFinite(h) && h > 0) {
            return Math.min(h, daily);
        }
        return Math.min(4, daily);
    }
    return daily;
}

export function tallyLeave(
    rec: SickLeaveRecord,
    fromIso: string,
    periodToIso: string,
    weekUren?: number | null
): { days: number; hours: number } {
    const first = toIso(rec.firstDay);
    const last = effectiveEndIso(rec, periodToIso);
    const start = first > fromIso ? first : fromIso;
    const end = last < periodToIso ? last : periodToIso;
    const days = workdaysInRange(start, end);
    let hours = 0;
    for (const d of days) {
        hours += hoursOnDay(rec, d, weekUren);
    }
    return { days: days.length, hours: Math.round(hours * 100) / 100 };
}

export function rangesOverlap(
    aFrom: string,
    aTo: string,
    bFrom: string,
    bTo: string
): boolean {
    return aFrom <= bTo && bFrom <= aTo;
}

export function planningEndIso(
    rec: SickLeaveRecord,
    rangeEndIso: string
): string {
    if (rec.recoveredAt) {
        const recIso = toIso(rec.recoveredAt);
        return formatAmsterdamDateIso(
            addAmsterdamCalendarDays(amsterdamLocalToDate(recIso, "12:00"), -1)
        );
    }
    if (rec.status === "hersteld") {
        return rec.expectedEnd ? toIso(rec.expectedEnd) : toIso(rec.firstDay);
    }
    return rangeEndIso;
}

export function amsterdamNoon(iso: string): Date {
    return amsterdamLocalToDate(iso, "12:00");
}
