import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { parseStaffKind } from "@/constants/staffKind";
import { expandPlanningEvents } from "@/lib/planning/expandPlanningEvents";
import { parseLeaveOmvang } from "@/lib/reports/vacation";
import { resolvePlanningHulpQuery } from "@/lib/planning/parsePlanningHulpQuery";
import {
    busyFromAgenda,
    busyFromLeave,
    busyFromWorkorder,
    findAvailability,
    type BusyInterval,
    type StaffMember,
} from "@/lib/planning/findAvailability";
import { addAmsterdamCalendarDays, formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";

export async function POST(request: Request) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        const body = await request.json().catch(() => ({}));
        const resolved = await resolvePlanningHulpQuery(body);
        if ("error" in resolved) {
            return NextResponse.json({ error: resolved.error }, { status: 400 });
        }

        const now = new Date();
        const rangeStart = new Date(
            addAmsterdamCalendarDays(now, -1).getTime()
        );
        const rangeEnd = addAmsterdamCalendarDays(now, 8 * 7);

        const [users, workorders, eventMasters, leaveForms] = await Promise.all([
            prisma.user.findMany({
                where: {
                    active: true,
                    OR: [{ role: "engineer" }, { inPlanning: true }],
                },
                select: {
                    id: true,
                    name: true,
                    staffKind: true,
                    stagiaireUntil: true,
                    stagiaireDays: true,
                },
                orderBy: { name: "asc" },
            }),
            prisma.workorder.findMany({
                where: {
                    plannedDate: { gte: rangeStart, lte: rangeEnd },
                    status: { notIn: ["gefactureerd"] },
                },
                select: {
                    assignedUserId: true,
                    plannedDate: true,
                    plannedEndDate: true,
                    extraEngineers: {
                        select: { userId: true },
                    },
                },
            }),
            prisma.planningEvent.findMany({
                where: { assignedUserId: { not: null } },
                select: {
                    id: true,
                    title: true,
                    notes: true,
                    startAt: true,
                    endAt: true,
                    allDay: true,
                    assignedUserId: true,
                    recurrenceFreq: true,
                    recurrenceInterval: true,
                    recurrenceWeekday: true,
                    recurrenceNth: true,
                    recurrenceUntil: true,
                    assignedUser: { select: { id: true, name: true } },
                },
            }),
            prisma.formSubmission.findMany({
                where: { type: "verlof", status: "geaccepteerd" },
                include: {
                    user: { select: { id: true } },
                },
            }),
        ]);

        const staff: StaffMember[] = users.filter((u) => {
            const kind = parseStaffKind(u.staffKind);
            return kind === "monteur" || kind === "stagiaire";
        });

        const busy: BusyInterval[] = [];

        for (const wo of workorders) {
            busy.push(
                ...busyFromWorkorder({
                    assignedUserId: wo.assignedUserId,
                    extraUserIds: wo.extraEngineers.map((e) => e.userId),
                    plannedDate: wo.plannedDate,
                    plannedEndDate: wo.plannedEndDate,
                })
            );
        }

        const events = expandPlanningEvents(
            eventMasters,
            rangeStart,
            rangeEnd
        );
        for (const ev of events) {
            busy.push(
                ...busyFromAgenda({
                    assignedUserId: ev.assignedUserId ?? null,
                    startAt: ev.startAt,
                    endAt: ev.endAt,
                    allDay: ev.allDay,
                })
            );
        }

        try {
            const sickRows = await prisma.sickLeave.findMany({
                where: {
                    status: { in: ["ziek", "gedeeltelijk_hersteld"] },
                    user: { NOT: { staffKind: "inlener" } },
                },
            });
            const rangeEndIso = formatAmsterdamDateIso(rangeEnd);
            for (const rec of sickRows) {
                const from = formatAmsterdamDateIso(rec.firstDay);
                const to = rec.recoveredAt
                    ? formatAmsterdamDateIso(rec.recoveredAt)
                    : rangeEndIso;
                busy.push(
                    ...busyFromLeave({
                        userId: rec.userId,
                        from,
                        to,
                        omvang:
                            rec.scope === "gedeeltelijk"
                                ? "Halve dag"
                                : "Hele dag",
                        dagdeel: rec.scope === "gedeeltelijk" ? "ochtend" : null,
                    })
                );
            }
        } catch {
            /* tabel kan ontbreken tot migrate */
        }

        for (const f of leaveForms) {
            const data = (f.data ?? {}) as Record<string, unknown>;
            const from =
                typeof data.eersteDag === "string" ? data.eersteDag : null;
            if (!from) continue;
            busy.push(
                ...busyFromLeave({
                    userId: f.user.id,
                    from,
                    to:
                        typeof data.laatsteDag === "string"
                            ? data.laatsteDag
                            : from,
                    omvang: parseLeaveOmvang(data.omvang),
                    dagdeel:
                        typeof data.dagdeel === "string" ? data.dagdeel : null,
                })
            );
        }

        const options = findAvailability({
            aantalPersonen: resolved.query.aantalPersonen,
            duurUren: resolved.query.duurUren,
            staff,
            busy,
            now,
            limit: 3,
        });

        return NextResponse.json({
            query: resolved.query,
            options,
        });
    } catch (error) {
        console.error("PLANNING HULP", error);
        return NextResponse.json(
            { error: "Zoeken mislukt" },
            { status: 500 }
        );
    }
}
