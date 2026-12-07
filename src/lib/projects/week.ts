/** Maandag 00:00 van de ISO-week van `date`. */
export function startOfIsoWeek(date: Date): Date {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const weekday = d.getDay() || 7;
    d.setDate(d.getDate() - weekday + 1);
    return d;
}

export function endOfIsoWeek(date: Date): Date {
    const start = startOfIsoWeek(date);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return end;
}

export function addDays(date: Date, days: number): Date {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
}

export function isoWeekNumber(date: Date): number {
    const d = startOfIsoWeek(date);
    d.setDate(d.getDate() + 3);
    const yearStart = new Date(d.getFullYear(), 0, 1);
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function inIsoWeek(value: string | Date, weekStart: Date): boolean {
    const d = new Date(value);
    const start = startOfIsoWeek(weekStart);
    const end = endOfIsoWeek(weekStart);
    return d >= start && d < end;
}

export function weekLabelNl(weekStart: Date): string {
    const start = startOfIsoWeek(weekStart);
    const end = addDays(start, 6);
    const fmt = (x: Date) =>
        x.toLocaleDateString("nl-NL", {
            day: "numeric",
            month: "short",
        });
    return `Week ${isoWeekNumber(start)} · ${fmt(start)} – ${fmt(end)} ${start.getFullYear()}`;
}
