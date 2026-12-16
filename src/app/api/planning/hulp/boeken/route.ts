import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { amsterdamLocalToDate } from "@/lib/datetime/amsterdam";

export async function POST(request: Request) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        if (!guard.user.id) {
            return NextResponse.json(
                { error: "Sessie ongeldig — log opnieuw in" },
                { status: 401 }
            );
        }

        const body = await request.json().catch(() => ({}));
        const userIds = Array.isArray(body.userIds)
            ? body.userIds.filter(
                  (id: unknown) => typeof id === "string" && id.trim()
              )
            : [];
        const dates = Array.isArray(body.dates)
            ? body.dates.filter(
                  (d: unknown) =>
                      typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
              )
            : [];
        const startTime =
            typeof body.startTime === "string" && body.startTime.trim()
                ? body.startTime.trim()
                : "08:00";
        const endTime =
            typeof body.endTime === "string" && body.endTime.trim()
                ? body.endTime.trim()
                : "16:00";
        const title =
            typeof body.title === "string" && body.title.trim()
                ? body.title.trim()
                : "Gereserveerd (hulp bij plannen)";

        if (userIds.length === 0 || dates.length === 0) {
            return NextResponse.json(
                { error: "Kies mensen en datums" },
                { status: 400 }
            );
        }

        const engineers = await prisma.user.findMany({
            where: { id: { in: userIds }, role: "engineer" },
            select: { id: true },
        });
        if (engineers.length !== userIds.length) {
            return NextResponse.json(
                { error: "Monteur niet gevonden" },
                { status: 400 }
            );
        }

        const lastDate = dates[dates.length - 1];
        const created = [];
        for (const dateIso of dates) {
            const isLast = dateIso === lastDate;
            const dayStart = dateIso === dates[0] ? startTime : "08:00";
            const dayEnd = isLast ? endTime : "16:00";
            const startAt = amsterdamLocalToDate(dateIso, dayStart);
            const endAt = amsterdamLocalToDate(dateIso, dayEnd);
            if (endAt.getTime() <= startAt.getTime()) {
                return NextResponse.json(
                    { error: "Eindtijd moet na starttijd liggen" },
                    { status: 400 }
                );
            }
            for (const assignedUserId of userIds) {
                const event = await prisma.planningEvent.create({
                    data: {
                        title,
                        notes: "Ingeschoten via Hulp bij plannen",
                        startAt,
                        endAt,
                        allDay: false,
                        assignedUserId,
                        createdById: guard.user.id,
                        recurrenceFreq: "none",
                        recurrenceInterval: 1,
                    },
                    include: {
                        assignedUser: { select: { id: true, name: true } },
                    },
                });
                created.push(event);
            }
        }

        return NextResponse.json(
            { count: created.length, events: created },
            { status: 201 }
        );
    } catch (error) {
        console.error("PLANNING HULP BOEKEN", error);
        return NextResponse.json(
            { error: "Inschieten mislukt" },
            { status: 500 }
        );
    }
}
