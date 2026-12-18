import { prisma } from "@/lib/prisma";
import {
    addAmsterdamCalendarDays,
    amsterdamIsoWeekday,
    amsterdamLocalToDate,
    formatAmsterdamDateIso,
} from "@/lib/datetime/amsterdam";
import {
    isSchedulableOnDay,
    parseStagiaireDays,
    stagiaireDaysLabel,
} from "@/constants/staffKind";
import { ensureStagiaireDaysColumn } from "@/lib/prismaEnsure";

export type StagiaireReminder = {
    userId: string;
    userName: string;
    dateIso: string;
    weekdayLabel: string;
};

function dayRange(dateIso: string): { gte: Date; lt: Date } {
    const start = amsterdamLocalToDate(dateIso, "00:00");
    const end = addAmsterdamCalendarDays(start, 1);
    return { gte: start, lt: end };
}

async function isIngezetOpDag(
    userId: string,
    dateIso: string
): Promise<boolean> {
    const range = dayRange(dateIso);
    const [wo, extra, ev] = await Promise.all([
        prisma.workorder.count({
            where: {
                assignedUserId: userId,
                plannedDate: range,
            },
        }),
        prisma.workorderEngineer.count({
            where: {
                userId,
                workorder: { plannedDate: range },
            },
        }),
        prisma.planningEvent.count({
            where: {
                assignedUserId: userId,
                startAt: range,
            },
        }),
    ]);
    return wo + extra + ev > 0;
}

/**
 * Stagiair heeft een stagedag binnen 2 dagen (t/m die dag) maar staat
 * nog nergens op de planning.
 */
export async function loadStagiaireNietIngepland(): Promise<
    StagiaireReminder[]
> {
    await ensureStagiaireDaysColumn();

    const stagiairs = await prisma.user.findMany({
        where: {
            role: "engineer",
            staffKind: "stagiaire",
            active: true,
        },
        select: {
            id: true,
            name: true,
            stagiaireUntil: true,
            stagiaireDays: true,
        },
    });

    const today = formatAmsterdamDateIso(new Date());
    const todayDate = amsterdamLocalToDate(today, "12:00");
    const out: StagiaireReminder[] = [];

    for (const user of stagiairs) {
        const days = parseStagiaireDays(user.stagiaireDays);
        for (let offset = 0; offset <= 2; offset++) {
            const dateIso = formatAmsterdamDateIso(
                addAmsterdamCalendarDays(todayDate, offset)
            );
            if (
                !isSchedulableOnDay(
                    "stagiaire",
                    user.stagiaireUntil,
                    dateIso,
                    days
                )
            ) {
                continue;
            }
            if (await isIngezetOpDag(user.id, dateIso)) {
                continue;
            }
            out.push({
                userId: user.id,
                userName: user.name || "Stagiair",
                dateIso,
                weekdayLabel: stagiaireDaysLabel([
                    amsterdamIsoWeekday(
                        amsterdamLocalToDate(dateIso, "12:00")
                    ),
                ]),
            });
        }
    }

    return out;
}
