import { formatAmsterdamDateIso, formatAmsterdamHHmm } from "@/lib/datetime/amsterdam";
import type { SickLeaveRecord } from "@/lib/ziekte/calc";
import { planningEndIso } from "@/lib/ziekte/calc";

function dateIso(value: Date | string | null | undefined): string | null {
    if (!value) return null;
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        return value.slice(0, 10);
    }
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return formatAmsterdamDateIso(d);
}

export type SickLeaveDto = {
    id: string;
    userId: string;
    userName: string | null;
    firstDay: string;
    startTime: string;
    scope: string;
    hours: number | null;
    expectedEnd: string | null;
    recoveredAt: string | null;
    recoveredTime: string | null;
    status: string;
    createdById: string;
    createdByName: string | null;
    createdAt: string;
    updatedAt: string;
    history?: {
        id: string;
        action: string;
        field: string | null;
        oldValue: string | null;
        newValue: string | null;
        changedByName: string | null;
        createdAt: string;
    }[];
};

export function serializeSickLeave(row: {
    id: string;
    userId: string;
    firstDay: Date;
    startTime: string;
    scope: string;
    hours: number | null;
    expectedEnd: Date | null;
    recoveredAt: Date | null;
    recoveredTime: string | null;
    status: string;
    createdById: string;
    createdAt: Date;
    updatedAt: Date;
    user?: { name: string | null } | null;
    createdBy?: { name: string | null } | null;
    history?: {
        id: string;
        action: string;
        field: string | null;
        oldValue: string | null;
        newValue: string | null;
        createdAt: Date;
        changedBy?: { name: string | null } | null;
    }[];
}): SickLeaveDto {
    return {
        id: row.id,
        userId: row.userId,
        userName: row.user?.name ?? null,
        firstDay: dateIso(row.firstDay) || formatAmsterdamDateIso(row.firstDay),
        startTime: row.startTime,
        scope: row.scope,
        hours: row.hours,
        expectedEnd: dateIso(row.expectedEnd),
        recoveredAt: dateIso(row.recoveredAt),
        recoveredTime: row.recoveredTime,
        status: row.status,
        createdById: row.createdById,
        createdByName: row.createdBy?.name ?? null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        history: row.history?.map((h) => ({
            id: h.id,
            action: h.action,
            field: h.field,
            oldValue: h.oldValue,
            newValue: h.newValue,
            changedByName: h.changedBy?.name ?? null,
            createdAt: h.createdAt.toISOString(),
        })),
    };
}

export function toPlanningLeave(
    rec: SickLeaveRecord & { userName?: string | null },
    rangeEndIso: string
) {
    const from = dateIso(rec.firstDay) || "";
    const to = planningEndIso(rec, rangeEndIso);
    const partial =
        rec.scope === "gedeeltelijk" || rec.status === "gedeeltelijk_hersteld";
    return {
        id: `sick:${rec.id}`,
        userId: rec.userId,
        userName: rec.userName ?? "",
        from,
        to,
        type: partial ? "gedeeltelijk ziek" : "ziek",
        reden: null,
        omvang: partial ? "Halve dag" : "Hele dag",
        dagdeel: partial ? "ochtend" : null,
        ziekteUren: rec.hours,
        startTijd: rec.startTime,
        status: rec.status,
        isSick: true as const,
    };
}

export function sickLeaveIdFromPlanningId(id: string): string | null {
    if (!id.startsWith("sick:")) {
        return null;
    }
    const raw = id.slice("sick:".length);
    return raw || null;
}

export function statusLabel(status: string): string {
    if (status === "hersteld") return "Beschikbaar";
    if (status === "gedeeltelijk_hersteld") return "Gedeeltelijk hersteld";
    return "Ziek";
}

export { formatAmsterdamHHmm };
