import { prisma } from "@/lib/prisma";
import { amsterdamLocalToDate } from "@/lib/datetime/amsterdam";

export type ReleasedSickJob = {
    id: string;
    number: string;
    title: string;
    plannedDate: Date | null;
    project: { number: string; name: string } | null;
    action: "unassigned" | "promoted" | "extra_removed";
    promotedToName?: string | null;
};

/**
 * Haal de zieke monteur van overlappinge klussen.
 * Extra monteur wordt hoofdmonteur; anders opdracht vrij voor opnieuw inplannen.
 */
export async function releasePlanningOnSick(args: {
    userId: string;
    userName: string;
    firstIso: string;
    endIso: string;
}): Promise<ReleasedSickJob[]> {
    const start = amsterdamLocalToDate(args.firstIso, "00:00");
    const end = amsterdamLocalToDate(args.endIso, "23:59");
    const dateFilter = { gte: start, lte: end };

    const workorders = await prisma.workorder.findMany({
        where: {
            status: { notIn: ["uitgevoerd", "gefactureerd"] },
            plannedDate: dateFilter,
            OR: [
                { assignedUserId: args.userId },
                { extraEngineers: { some: { userId: args.userId } } },
            ],
        },
        select: {
            id: true,
            number: true,
            title: true,
            plannedDate: true,
            assignedUserId: true,
            project: { select: { number: true, name: true } },
            extraEngineers: {
                select: {
                    id: true,
                    userId: true,
                    user: { select: { name: true } },
                },
            },
        },
    });

    const released: ReleasedSickJob[] = [];

    for (const wo of workorders) {
        const extras = wo.extraEngineers.filter((e) => e.userId !== args.userId);

        if (wo.assignedUserId === args.userId) {
            const next = extras[0];
            if (next) {
                await prisma.$transaction([
                    prisma.workorder.update({
                        where: { id: wo.id },
                        data: { assignedUserId: next.userId },
                    }),
                    prisma.workorderEngineer.delete({
                        where: { id: next.id },
                    }),
                ]);
                released.push({
                    id: wo.id,
                    number: wo.number,
                    title: wo.title,
                    plannedDate: wo.plannedDate,
                    project: wo.project,
                    action: "promoted",
                    promotedToName: next.user?.name ?? null,
                });
            } else {
                await prisma.workorder.update({
                    where: { id: wo.id },
                    data: { assignedUserId: null },
                });
                await prisma.notification.create({
                    data: {
                        type: "opnieuw_inplannen",
                        title: `Opnieuw inplannen — ${wo.number}`,
                        message: `${args.userName} is ziek. ${wo.title} stond gepland en heeft geen monteur meer.`,
                        workorderId: wo.id,
                    },
                });
                released.push({
                    id: wo.id,
                    number: wo.number,
                    title: wo.title,
                    plannedDate: wo.plannedDate,
                    project: wo.project,
                    action: "unassigned",
                });
            }
        } else {
            await prisma.workorderEngineer.deleteMany({
                where: { workorderId: wo.id, userId: args.userId },
            });
            released.push({
                id: wo.id,
                number: wo.number,
                title: wo.title,
                plannedDate: wo.plannedDate,
                project: wo.project,
                action: "extra_removed",
            });
        }
    }

    await prisma.planningEvent.updateMany({
        where: {
            assignedUserId: args.userId,
            startAt: dateFilter,
        },
        data: { assignedUserId: null },
    });

    return released;
}
