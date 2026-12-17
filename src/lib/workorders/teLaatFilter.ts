import { migrateStatus } from "@/constants/workorderStatus";

/** Zelfde set als kantoor-dashboard: gepland, nog niet ingevuld. */
export const NOG_IN_TE_VULLEN_STATUS_KEYS = [
    "ontvangen",
    "afspraak",
    "ingepland",
] as const;

export function startOfLocalDay(now = new Date()): Date {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start;
}

export function teLaatInvullenWhere(now = new Date()) {
    return {
        plannedDate: {
            lt: startOfLocalDay(now),
        },
        status: {
            in: [...NOG_IN_TE_VULLEN_STATUS_KEYS],
        },
    };
}

export function isTeLaatInvullen(workorder: {
    plannedDate: string | null;
    status: string;
}): boolean {
    if (!workorder.plannedDate) {
        return false;
    }

    const planned = new Date(workorder.plannedDate);

    if (isNaN(planned.getTime()) || planned >= startOfLocalDay()) {
        return false;
    }

    return NOG_IN_TE_VULLEN_STATUS_KEYS.includes(
        migrateStatus(workorder.status) as (typeof NOG_IN_TE_VULLEN_STATUS_KEYS)[number]
    );
}
