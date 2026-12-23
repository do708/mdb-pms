import { prisma } from "@/lib/prisma";
import { leaveReasonFromData, parseLeaveOmvang } from "@/lib/reports/vacation";
import {
    defaultPlanningEventRange,
    expandPlanningEvents,
} from "@/lib/planning/expandPlanningEvents";
import { formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";
import { ensureSickLeaveTables } from "@/lib/ziekte/ensure";
import { toPlanningLeave } from "@/lib/ziekte/serialize";
import { countsTowardVerzuim } from "@/constants/staffKind";
import { PLANNABLE_USER_WHERE } from "@/lib/users/plannable";
import { ensureGereedschapUserColumns } from "@/lib/prismaEnsure";

const userPublic = { id: true, name: true, staffKind: true } as const;

export async function loadPlanningOverview() {
    const { rangeStart, rangeEnd } = defaultPlanningEventRange();
    await ensureSickLeaveTables();
    await ensureGereedschapUserColumns();

    const [workorders, leaveForms, eventMasters, engineers] =
        await Promise.all([
            prisma.workorder.findMany({
                where: {
                    plannedDate: { gte: rangeStart, lte: rangeEnd },
                },
                orderBy: { plannedDate: "asc" },
                omit: {
                    formData: true,
                    aanvraagSpecificaties: true,
                    pdfData: true,
                },
                include: {
                    customer: {
                        select: { name: true, color: true },
                    },
                    project: {
                        select: {
                            id: true,
                            number: true,
                            name: true,
                            location: true,
                            plaats: true,
                            customer: {
                                select: { name: true, color: true },
                            },
                        },
                    },
                    assignedUser: { select: userPublic },
                    extraEngineers: {
                        include: {
                            user: { select: { id: true, name: true } },
                        },
                    },
                },
            }),
            prisma.formSubmission.findMany({
                where: { type: "verlof", status: "geaccepteerd" },
                include: {
                    user: { select: { id: true, name: true } },
                },
            }),
            prisma.planningEvent.findMany({
                orderBy: { startAt: "asc" },
                include: {
                    assignedUser: { select: { id: true, name: true } },
                    createdBy: { select: { id: true, name: true } },
                    project: {
                        select: {
                            id: true,
                            number: true,
                            name: true,
                            location: true,
                            plaats: true,
                            customer: {
                                select: { name: true, color: true },
                            },
                        },
                    },
                },
            }),
            prisma.user.findMany({
                where: { ...PLANNABLE_USER_WHERE },
                select: {
                    id: true,
                    name: true,
                    staffKind: true,
                    stagiaireUntil: true,
                    stagiaireDays: true,
                    active: true,
                },
                orderBy: { name: "asc" },
            }),
        ]);

    const leave = leaveForms
        .map((f) => {
            const data = (f.data ?? {}) as Record<string, unknown>;
            return {
                id: f.id,
                userId: f.user.id,
                userName: f.user.name,
                from: (data.eersteDag as string) ?? null,
                to: (data.laatsteDag as string) ?? null,
                type: (data.typeVerlof as string) ?? "Verlof",
                reden: leaveReasonFromData(data),
                omvang: parseLeaveOmvang(data.omvang),
                dagdeel:
                    typeof data.dagdeel === "string" ? data.dagdeel : null,
            };
        })
        .filter((l) => l.from);

    let sickLeave: ReturnType<typeof toPlanningLeave>[] = [];
    try {
        const sickRows = await prisma.sickLeave.findMany({
            include: { user: { select: { name: true, staffKind: true } } },
        });
        const rangeEndIso = formatAmsterdamDateIso(rangeEnd);
        sickLeave = sickRows
            .filter((row) => countsTowardVerzuim(row.user.staffKind))
            .map((row) =>
                toPlanningLeave(
                    { ...row, userName: row.user.name },
                    rangeEndIso
                )
            );
    } catch {
        sickLeave = [];
    }

    const events = expandPlanningEvents(
        eventMasters,
        rangeStart,
        rangeEnd
    );

    return {
        workorders,
        leave: [...leave, ...sickLeave],
        events,
        engineers,
    };
}
