import {
    amsterdamLocalToDate,
    formatAmsterdamDateIso,
    formatAmsterdamHHmm,
    getAmsterdamParts,
    amsterdamIsoWeekday,
    addAmsterdamCalendarDays,
} from "@/lib/datetime/amsterdam";
import { holidayMap } from "@/lib/holidays";
import { isSchedulableOnDay, parseStaffKind } from "@/constants/staffKind";
import { heeftPlanningTijd } from "@/lib/planning/detectConflicts";
import {
    PROJECT_PLAN_END,
    PROJECT_PLAN_START,
} from "@/lib/planning/projectPlanHours";
import { isHalveDag, parseLeaveDagdeel } from "@/lib/reports/vacation";
import { PLANNING_HULP_HOURS_PER_DAY } from "@/lib/planning/parsePlanningHulpQuery";

export type StaffMember = {
    id: string;
    name: string | null;
    staffKind?: string | null;
    stagiaireUntil?: string | Date | null;
    stagiaireDays?: unknown;
};

export type BusyInterval = {
    userId: string;
    startMs: number;
    endMs: number;
};

export type AvailabilityOption = {
    startAt: string;
    endAt: string;
    dates: string[];
    startTime: string;
    endTime: string;
    userIds: string[];
    names: string[];
    label: string;
};

const MONTHS_NL = [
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
] as const;

const WEEKDAYS_NL = [
    "",
    "maandag",
    "dinsdag",
    "woensdag",
    "donderdag",
    "vrijdag",
    "zaterdag",
    "zondag",
] as const;

function hhmmToMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
}

const WORK_START_MIN = hhmmToMinutes(PROJECT_PLAN_START);
const WORK_END_MIN = hhmmToMinutes(PROJECT_PLAN_END);
const STEP_MIN = 15;
const HORIZON_CALENDAR_DAYS = 8 * 7;

function pad2(n: number): string {
    return String(n).padStart(2, "0");
}

function minutesToHHmm(min: number): string {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${pad2(h)}:${pad2(m)}`;
}

export function isAmsterdamWorkdayIso(dateIso: string): boolean {
    const noon = amsterdamLocalToDate(dateIso, "12:00");
    const isoWd = amsterdamIsoWeekday(noon);
    if (isoWd > 5) return false;
    const year = Number(dateIso.slice(0, 4));
    const map = holidayMap([year, year + 1, year - 1]);
    return !map[dateIso];
}

export function listWorkdayIsos(fromIso: string, calendarDays: number): string[] {
    const out: string[] = [];
    let iso = fromIso;
    for (let i = 0; i < calendarDays + 14 && out.length < 80; i++) {
        if (isAmsterdamWorkdayIso(iso)) {
            out.push(iso);
        }
        iso = formatAmsterdamDateIso(
            addAmsterdamCalendarDays(amsterdamLocalToDate(iso, "12:00"), 1)
        );
    }
    return out;
}

function displayDate(dateIso: string, withTime?: string): string {
    const noon = amsterdamLocalToDate(dateIso, "12:00");
    const wd = amsterdamIsoWeekday(noon);
    const p = getAmsterdamParts(noon);
    const base = `${WEEKDAYS_NL[wd]} ${p.day} ${MONTHS_NL[p.month - 1]}`;
    return withTime ? `${base} ${withTime}` : base;
}

function optionLabel(
    index: number,
    dates: string[],
    startTime: string,
    endTime: string,
    names: string[]
): string {
    const start = displayDate(dates[0], startTime);
    const last = dates[dates.length - 1];
    const end =
        dates.length === 1
            ? endTime
            : `${displayDate(last, endTime)}`;
    const people = names.join(" & ");
    return `Optie ${index}: ${start} t/m ${end} — ${people}`;
}

type Range = { start: number; end: number };

function clipToWorkday(dateIso: string, startMs: number, endMs: number): Range | null {
    const dayStart = amsterdamLocalToDate(dateIso, minutesToHHmm(WORK_START_MIN)).getTime();
    const dayEnd = amsterdamLocalToDate(dateIso, minutesToHHmm(WORK_END_MIN)).getTime();
    const start = Math.max(startMs, dayStart);
    const end = Math.min(endMs, dayEnd);
    if (end <= start) return null;
    return { start, end };
}

function busyMinutesOnDay(
    userId: string,
    dateIso: string,
    busy: BusyInterval[]
): Range[] {
    const dayStart = amsterdamLocalToDate(dateIso, minutesToHHmm(WORK_START_MIN)).getTime();
    const ranges: Range[] = [];
    for (const b of busy) {
        if (b.userId !== userId) continue;
        const clipped = clipToWorkday(dateIso, b.startMs, b.endMs);
        if (!clipped) continue;
        ranges.push({
            start: (clipped.start - dayStart) / 60000,
            end: (clipped.end - dayStart) / 60000,
        });
    }
    ranges.sort((a, b) => a.start - b.start);
    const merged: Range[] = [];
    for (const r of ranges) {
        const last = merged[merged.length - 1];
        if (last && r.start <= last.end) {
            last.end = Math.max(last.end, r.end);
        } else {
            merged.push({ ...r });
        }
    }
    return merged;
}

function isFreeWindow(
    userId: string,
    dateIso: string,
    startMin: number,
    endMin: number,
    busy: BusyInterval[]
): boolean {
    const blocked = busyMinutesOnDay(userId, dateIso, busy);
    for (const b of blocked) {
        if (b.start < endMin && startMin < b.end) return false;
    }
    return true;
}

function isFreeFullDay(
    userId: string,
    dateIso: string,
    busy: BusyInterval[]
): boolean {
    return isFreeWindow(userId, dateIso, 0, WORK_END_MIN - WORK_START_MIN, busy);
}

function eligibleStaff(staff: StaffMember[], dateIso: string): StaffMember[] {
    return staff.filter((s) => {
        if (parseStaffKind(s.staffKind) === "inlener") {
            return false;
        }
        return isSchedulableOnDay(
            s.staffKind,
            s.stagiaireUntil,
            dateIso,
            s.stagiaireDays
        );
    });
}

function pickPeople(
    candidates: StaffMember[],
    count: number
): StaffMember[] {
    const sorted = [...candidates].sort((a, b) =>
        (a.name || a.id).localeCompare(b.name || b.id, "nl")
    );
    return sorted.slice(0, count);
}

export function findAvailability(args: {
    aantalPersonen: number;
    duurUren: number;
    staff: StaffMember[];
    busy: BusyInterval[];
    now?: Date;
    horizonCalendarDays?: number;
    limit?: number;
}): AvailabilityOption[] {
    const n = Math.max(1, args.aantalPersonen);
    const hours = args.duurUren;
    const now = args.now ?? new Date();
    const horizon = args.horizonCalendarDays ?? HORIZON_CALENDAR_DAYS;
    const limit = args.limit ?? 3;

    const nowIso = formatAmsterdamDateIso(now);
    const nowParts = getAmsterdamParts(now);
    const nowMin = nowParts.hour * 60 + nowParts.minute;
    const workdays = listWorkdayIsos(nowIso, horizon).filter((iso) => {
        if (iso > nowIso) return true;
        if (iso < nowIso) return false;
        return nowMin < WORK_END_MIN;
    });

    if (workdays.length === 0 || args.staff.length < n) {
        return [];
    }

    const workdayHours = (WORK_END_MIN - WORK_START_MIN) / 60;
    const dayLengthMin = WORK_END_MIN - WORK_START_MIN;
    const fullDays = Math.floor(hours / workdayHours);
    const remainderHours = hours - fullDays * workdayHours;
    const lastMinutes = Math.min(
        dayLengthMin,
        Math.round(
            (remainderHours > 0
                ? remainderHours
                : hours <= workdayHours
                  ? hours
                  : workdayHours) * 60
        )
    );

    const options: AvailabilityOption[] = [];

    if (hours <= workdayHours) {
        for (const dateIso of workdays) {
            if (options.length >= limit) break;
            const eligible = eligibleStaff(args.staff, dateIso);
            let startMin = 0;
            if (dateIso === nowIso) {
                startMin = Math.max(
                    0,
                    Math.ceil((nowMin - WORK_START_MIN) / STEP_MIN) * STEP_MIN
                );
            }
            const need = Math.min(dayLengthMin, Math.round(hours * 60));
            for (let m = startMin; m + need <= dayLengthMin; m += STEP_MIN) {
                const free = eligible.filter((s) =>
                    isFreeWindow(s.id, dateIso, m, m + need, args.busy)
                );
                if (free.length < n) continue;
                const picked = pickPeople(free, n);
                const startTime = minutesToHHmm(WORK_START_MIN + m);
                const endTime = minutesToHHmm(WORK_START_MIN + m + need);
                if (hhmmToMinutes(endTime) > WORK_END_MIN) continue;
                const startAt = amsterdamLocalToDate(dateIso, startTime);
                const endAt = amsterdamLocalToDate(dateIso, endTime);
                const names = picked.map((p) => p.name || "Monteur");
                const userIds = picked.map((p) => p.id);
                const duplicate = options.some(
                    (o) =>
                        o.dates[0] === dateIso &&
                        o.startTime === startTime &&
                        o.userIds.join() === userIds.join()
                );
                if (duplicate) continue;
                options.push({
                    startAt: startAt.toISOString(),
                    endAt: endAt.toISOString(),
                    dates: [dateIso],
                    startTime,
                    endTime,
                    userIds,
                    names,
                    label: "",
                });
                // Volgende optie: later op de dag of volgende dag, niet elke 15 min.
                m += Math.max(STEP_MIN, need) - STEP_MIN;
                if (options.length >= limit) break;
            }
        }
    } else {
        const dayCount = remainderHours > 0 ? fullDays + 1 : fullDays;
        const lastNeed = remainderHours > 0 ? lastMinutes : dayLengthMin;
        for (let i = 0; i <= workdays.length - dayCount; i++) {
            if (options.length >= limit) break;
            const windowDays = workdays.slice(i, i + dayCount);
            const consecutive = windowDays.every((iso, idx) => {
                if (idx === 0) return true;
                const expected = formatAmsterdamDateIso(
                    addAmsterdamCalendarDays(
                        amsterdamLocalToDate(windowDays[idx - 1], "12:00"),
                        1
                    )
                );
                // Mag weekend/feestdag overslaan: volgende werkdag in lijst.
                return iso > windowDays[idx - 1];
            });
            if (!consecutive) continue;

            let pool = eligibleStaff(args.staff, windowDays[0]);
            for (const d of windowDays) {
                pool = pool.filter((s) =>
                    isSchedulableOnDay(
                        s.staffKind,
                        s.stagiaireUntil,
                        d,
                        s.stagiaireDays
                    )
                );
            }
            const freeAll = pool.filter((s) => {
                for (let d = 0; d < windowDays.length; d++) {
                    const iso = windowDays[d];
                    const last = d === windowDays.length - 1;
                    const ok = last
                        ? isFreeWindow(s.id, iso, 0, lastNeed, args.busy)
                        : isFreeFullDay(s.id, iso, args.busy);
                    if (!ok) return false;
                }
                return true;
            });
            if (freeAll.length < n) continue;
            const picked = pickPeople(freeAll, n);
            const startTime = PROJECT_PLAN_START;
            const endTime = minutesToHHmm(WORK_START_MIN + lastNeed);
            if (hhmmToMinutes(endTime) > WORK_END_MIN) continue;
            const startAt = amsterdamLocalToDate(windowDays[0], startTime);
            const endAt = amsterdamLocalToDate(
                windowDays[windowDays.length - 1],
                endTime
            );
            const names = picked.map((p) => p.name || "Monteur");
            options.push({
                startAt: startAt.toISOString(),
                endAt: endAt.toISOString(),
                dates: windowDays,
                startTime,
                endTime,
                userIds: picked.map((p) => p.id),
                names,
                label: "",
            });
        }
    }

    return options.slice(0, limit).map((o, i) => ({
        ...o,
        label: optionLabel(i + 1, o.dates, o.startTime, o.endTime, o.names),
    }));
}

function toMs(value: Date | string): number {
    return (value instanceof Date ? value : new Date(value)).getTime();
}

export function busyFromWorkorder(args: {
    assignedUserId: string | null;
    extraUserIds?: string[];
    plannedDate: Date | string | null;
    plannedEndDate?: Date | string | null;
}): BusyInterval[] {
    if (!args.plannedDate) return [];
    const userIds = [
        ...(args.assignedUserId ? [args.assignedUserId] : []),
        ...(args.extraUserIds ?? []),
    ];
    if (userIds.length === 0) return [];

    const start = args.plannedDate instanceof Date
        ? args.plannedDate
        : new Date(args.plannedDate);
    const startIso = formatAmsterdamDateIso(start);
    const workdayEnd = amsterdamLocalToDate(startIso, PROJECT_PLAN_END);
    const end = args.plannedEndDate
        ? args.plannedEndDate instanceof Date
            ? args.plannedEndDate
            : new Date(args.plannedEndDate)
        : workdayEnd.getTime() > start.getTime()
          ? workdayEnd
          : new Date(start.getTime() + 60 * 60 * 1000);
    const allDay = !heeftPlanningTijd(start);

    const endIso = formatAmsterdamDateIso(end);
    const days: string[] = [];
    let iso = startIso;
    for (let i = 0; i < 40; i++) {
        days.push(iso);
        if (iso >= endIso) break;
        iso = formatAmsterdamDateIso(
            addAmsterdamCalendarDays(amsterdamLocalToDate(iso, "12:00"), 1)
        );
    }

    const out: BusyInterval[] = [];
    for (const userId of userIds) {
        if (allDay) {
            for (const d of days) {
                out.push({
                    userId,
                    startMs: amsterdamLocalToDate(d, PROJECT_PLAN_START).getTime(),
                    endMs: amsterdamLocalToDate(d, PROJECT_PLAN_END).getTime(),
                });
            }
        } else {
            out.push({
                userId,
                startMs: start.getTime(),
                endMs: Math.max(end.getTime(), start.getTime() + 1),
            });
        }
    }
    return out;
}

export function busyFromAgenda(args: {
    assignedUserId: string | null;
    startAt: Date | string;
    endAt?: Date | string | null;
    allDay?: boolean;
}): BusyInterval[] {
    const userId = args.assignedUserId;
    if (!userId) return [];
    const start = args.startAt instanceof Date ? args.startAt : new Date(args.startAt);
    const allDay = Boolean(args.allDay) || !heeftPlanningTijd(start);
    if (allDay) {
        const iso = formatAmsterdamDateIso(start);
        return [
            {
                userId,
                startMs: amsterdamLocalToDate(iso, PROJECT_PLAN_START).getTime(),
                endMs: amsterdamLocalToDate(iso, PROJECT_PLAN_END).getTime(),
            },
        ];
    }
    const end = args.endAt
        ? args.endAt instanceof Date
            ? args.endAt
            : new Date(args.endAt)
        : new Date(start.getTime() + 60 * 60 * 1000);
    return [
        {
            userId,
            startMs: start.getTime(),
            endMs: Math.max(end.getTime(), start.getTime() + 1),
        },
    ];
}

export function busyFromLeave(args: {
    userId: string;
    from: string;
    to: string | null;
    omvang?: string | null;
    dagdeel?: string | null;
}): BusyInterval[] {
    const from = args.from.slice(0, 10);
    const to = (args.to || args.from).slice(0, 10);
    const days = listWorkdayIsos(from, 40).filter((d) => d >= from && d <= to);
    const half = isHalveDag(args.omvang);
    const deel = parseLeaveDagdeel(args.dagdeel);
    const out: BusyInterval[] = [];
    for (const d of days) {
        let start = PROJECT_PLAN_START;
        let end = PROJECT_PLAN_END;
        if (half && deel === "ochtend") {
            end = "12:00";
        } else if (half && deel === "middag") {
            start = "12:00";
        }
        out.push({
            userId: args.userId,
            startMs: amsterdamLocalToDate(d, start).getTime(),
            endMs: amsterdamLocalToDate(d, end).getTime(),
        });
    }
    return out;
}

export { PLANNING_HULP_HOURS_PER_DAY };
