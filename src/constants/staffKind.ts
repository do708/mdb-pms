import {
    addAmsterdamCalendarDays,
    amsterdamIsoWeekday,
    amsterdamLocalToDate,
    formatAmsterdamDateIso,
} from "@/lib/datetime/amsterdam";

/** Type monteur voor planning/bezetting (role blijft "engineer"). */

export const STAFF_KINDS = [
    "monteur",
    "inlener",
    "stagiaire",
] as const;

export type StaffKind = (typeof STAFF_KINDS)[number];

export const STAFF_KIND_LABELS: Record<StaffKind, string> = {
    monteur: "Eigen monteur",
    inlener: "Inlener (ZZP)",
    stagiaire: "Stagiair",
};

/** Volgorde in de planningkop: eigen monteurs, stagiairs, inleners. */
export const STAFF_KIND_PLAN_ORDER: Record<StaffKind, number> = {
    monteur: 0,
    stagiaire: 1,
    inlener: 2,
};

export const STAGIAIRE_WEEKDAY_OPTIONS = [
    { iso: 1, label: "Ma" },
    { iso: 2, label: "Di" },
    { iso: 3, label: "Wo" },
    { iso: 4, label: "Do" },
    { iso: 5, label: "Vr" },
] as const;

const STAGIAIRE_WEEKDAY_LABELS: Record<number, string> = {
    1: "maandag",
    2: "dinsdag",
    3: "woensdag",
    4: "donderdag",
    5: "vrijdag",
};

export function parseStagiaireDays(value: unknown): number[] {
    let raw: unknown = value;
    if (typeof value === "string" && value.trim()) {
        try {
            raw = JSON.parse(value);
        } catch {
            raw = value.split(/[,;\s]+/);
        }
    }
    const days = Array.isArray(raw)
        ? [
              ...new Set(
                  raw
                      .map((n) => Number(n))
                      .filter((n) => n >= 1 && n <= 5)
              ),
          ].sort((a, b) => a - b)
        : [];
    return days.length > 0 ? days : [1, 2, 3, 4, 5];
}

/** Invoer van het formulier: leeg als niets aangevinkt. */
export function parseStagiaireDaysInput(value: unknown): number[] {
    let raw: unknown = value;
    if (typeof value === "string" && value.trim()) {
        try {
            raw = JSON.parse(value);
        } catch {
            raw = value.split(/[,;\s]+/);
        }
    }
    if (!Array.isArray(raw)) {
        return [];
    }
    return [
        ...new Set(
            raw
                .map((n) => Number(n))
                .filter((n) => n >= 1 && n <= 5)
        ),
    ].sort((a, b) => a - b);
}

export function serializeStagiaireDays(days: number[]): string {
    const parsed = parseStagiaireDays(days);
    return JSON.stringify(parsed);
}

export function stagiaireDaysLabel(days: number[]): string {
    return parseStagiaireDays(days)
        .map((d) => STAGIAIRE_WEEKDAY_LABELS[d] ?? String(d))
        .join(", ");
}

export function compareStaffForPlanning<
    T extends { name?: string | null; staffKind?: string | null },
>(a: T, b: T): number {
    const ka = STAFF_KIND_PLAN_ORDER[parseStaffKind(a.staffKind)];
    const kb = STAFF_KIND_PLAN_ORDER[parseStaffKind(b.staffKind)];
    if (ka !== kb) return ka - kb;
    return (a.name || "").localeCompare(b.name || "", "nl", {
        sensitivity: "base",
    });
}

export function parseStaffKind(value: unknown): StaffKind {
    if (
        typeof value === "string" &&
        (STAFF_KINDS as readonly string[]).includes(value)
    ) {
        return value as StaffKind;
    }
    return "monteur";
}

/** Alleen eigen monteurs tellen mee in capaciteit/bezetting. */
export function countsTowardCapacity(staffKind: string | null | undefined): boolean {
    return parseStaffKind(staffKind) === "monteur";
}

/** Kilometers en reistijd in rapportages: alleen eigen monteurs. */
export function countsTowardKilometers(
    staffKind: string | null | undefined
): boolean {
    return countsTowardCapacity(staffKind);
}

/** Ziekteverzuim: niet voor inleners (ZZP). */
export function countsTowardVerzuim(
    staffKind: string | null | undefined
): boolean {
    return parseStaffKind(staffKind) !== "inlener";
}

/** YYYY-MM-DD uit Date of ISO-string (lokale kalenderdag). */
export function toIsoDay(value: string | Date | null | undefined): string | null {
    if (!value) return null;
    if (typeof value === "string") {
        const m = /^(\d{4}-\d{2}-\d{2})/.exec(value);
        if (m) return m[1];
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return null;
        value = d;
    }
    const d = value as Date;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

/**
 * Mag deze monteur op `dayIso` (YYYY-MM-DD) nog in de planning?
 * Niet-stagiairs: altijd. Stagiair: t/m einddatum én op een stagedag.
 */
export function isSchedulableOnDay(
    staffKind: string | null | undefined,
    stagiaireUntil: string | Date | null | undefined,
    dayIso: string,
    stagiaireDays?: unknown
): boolean {
    if (parseStaffKind(staffKind) !== "stagiaire") {
        return true;
    }
    const until = toIsoDay(stagiaireUntil);
    if (until && dayIso > until) {
        return false;
    }
    const days = parseStagiaireDays(stagiaireDays);
    const wd = amsterdamIsoWeekday(amsterdamLocalToDate(dayIso, "12:00"));
    return days.includes(wd);
}

/** Stagiair die volgens gebruikersinstelling die dag niet werkt (wel te overrulen). */
export function isStagiaireOffDay(
    staffKind: string | null | undefined,
    stagiaireUntil: string | Date | null | undefined,
    dayIso: string,
    stagiaireDays?: unknown
): boolean {
    if (parseStaffKind(staffKind) !== "stagiaire") {
        return false;
    }
    return !isSchedulableOnDay(
        staffKind,
        stagiaireUntil,
        dayIso,
        stagiaireDays
    );
}

/** Zichtbaar in een week als op minstens één dag van die week inplanbaar. */
export function isSchedulableInWeek(
    staffKind: string | null | undefined,
    stagiaireUntil: string | Date | null | undefined,
    weekStartIso: string,
    stagiaireDays?: unknown
): boolean {
    const monday = amsterdamLocalToDate(weekStartIso, "12:00");
    for (let i = 0; i < 6; i++) {
        const iso = formatAmsterdamDateIso(addAmsterdamCalendarDays(monday, i));
        if (isSchedulableOnDay(staffKind, stagiaireUntil, iso, stagiaireDays)) {
            return true;
        }
    }
    return false;
}

/** Monteurskeuze: stagiair na stage-einddatum of buiten stagedagen weglaten. */
export function filterEngineersForDay<
    T extends {
        staffKind?: string | null;
        stagiaireUntil?: string | Date | null;
        stagiaireDays?: unknown;
    },
>(engineers: T[], dayIso: string): T[] {
    return engineers.filter((e) =>
        isSchedulableOnDay(
            e.staffKind,
            e.stagiaireUntil,
            dayIso,
            e.stagiaireDays
        )
    );
}
