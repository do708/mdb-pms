import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth/guard";
import { amsterdamLocalToDate, formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";
import { ensureSickLeaveTables } from "@/lib/ziekte/ensure";
import { rangesOverlap } from "@/lib/ziekte/calc";
import { serializeSickLeave } from "@/lib/ziekte/serialize";
import { countsTowardVerzuim } from "@/constants/staffKind";

function parseDay(value: unknown): Date | null {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
        return null;
    }
    return amsterdamLocalToDate(value.trim(), "12:00");
}

export async function GET(request: Request) {
    const guard = await requireApiUser();
    if (!guard.ok) return guard.response;

    try {
        await ensureSickLeaveTables();
        const url = new URL(request.url);
        const userId = url.searchParams.get("userId");
        const status = url.searchParams.get("status");
        const office = guard.user.role === "admin" || guard.user.role === "office";

        const rows = await prisma.sickLeave.findMany({
            where: {
                ...(office
                    ? userId
                        ? { userId }
                        : {}
                    : { userId: guard.user.id }),
                ...(status === "actief"
                    ? { status: { in: ["ziek", "gedeeltelijk_hersteld"] } }
                    : status === "afgerond"
                      ? { status: "hersteld" }
                      : status
                        ? { status }
                        : {}),
            },
            orderBy: { firstDay: "desc" },
            include: {
                user: { select: { name: true, staffKind: true } },
                createdBy: { select: { name: true } },
            },
            take: 500,
        });

        return NextResponse.json(
            rows
                .filter((row) => countsTowardVerzuim(row.user.staffKind))
                .map(serializeSickLeave)
        );
    } catch (error) {
        console.error("ZIEKTE GET", error);
        return NextResponse.json(
            { error: "Ziekmeldingen ophalen mislukt" },
            { status: 500 }
        );
    }
}

export async function POST(request: Request) {
    const guard = await requireApiUser();
    if (!guard.ok) return guard.response;

    try {
        await ensureSickLeaveTables();
        const office = guard.user.role === "admin" || guard.user.role === "office";
        const body = await request.json().catch(() => ({}));

        const userId =
            office && typeof body.userId === "string"
                ? body.userId
                : guard.user.id;

        if (!office && userId !== guard.user.id) {
            return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
        }

        const target = await prisma.user.findUnique({
            where: { id: userId },
            select: { staffKind: true },
        });
        if (!target || !countsTowardVerzuim(target.staffKind)) {
            return NextResponse.json(
                { error: "Verzuim geldt niet voor inleners" },
                { status: 400 }
            );
        }

        const firstDay = parseDay(body.firstDay);
        if (!firstDay) {
            return NextResponse.json(
                { error: "Eerste ziektedag is verplicht" },
                { status: 400 }
            );
        }
        const firstIso = formatAmsterdamDateIso(firstDay);
        const expectedEnd = parseDay(body.expectedEnd);
        const startTime =
            typeof body.startTime === "string" && /^\d{1,2}:\d{2}$/.test(body.startTime)
                ? body.startTime
                : "08:00";
        const scope =
            body.scope === "gedeeltelijk" ? "gedeeltelijk" : "volledig";
        const hours =
            scope === "gedeeltelijk" && Number(body.hours) > 0
                ? Number(body.hours)
                : null;
        const status =
            scope === "gedeeltelijk" ? "gedeeltelijk_hersteld" : "ziek";

        const open = await prisma.sickLeave.findMany({
            where: {
                userId,
                status: { in: ["ziek", "gedeeltelijk_hersteld"] },
            },
        });
        const clash = open.find((row) => {
            const from = formatAmsterdamDateIso(row.firstDay);
            const to = row.expectedEnd
                ? formatAmsterdamDateIso(row.expectedEnd)
                : "9999-12-31";
            return rangesOverlap(from, to, firstIso, firstIso);
        });
        if (clash) {
            return NextResponse.json(
                { error: "Er loopt al een ziekmelding voor deze medewerker" },
                { status: 409 }
            );
        }

        const created = await prisma.sickLeave.create({
            data: {
                userId,
                firstDay,
                startTime,
                scope,
                hours,
                expectedEnd,
                status,
                createdById: guard.user.id!,
            },
            include: {
                user: { select: { name: true } },
                createdBy: { select: { name: true } },
            },
        });

        await prisma.sickLeaveHistory.create({
            data: {
                sickLeaveId: created.id,
                changedById: guard.user.id!,
                action: "aangemaakt",
                field: "status",
                newValue: status,
            },
        });

        const endIso = expectedEnd
            ? formatAmsterdamDateIso(expectedEnd)
            : firstIso;

        const rangeStart = amsterdamLocalToDate(firstIso, "00:00");
        const rangeEnd = amsterdamLocalToDate(endIso, "23:59");
        const workorders = await prisma.workorder.findMany({
            where: {
                status: { notIn: ["uitgevoerd", "gefactureerd"] },
                plannedDate: { gte: rangeStart, lte: rangeEnd },
                OR: [
                    { assignedUserId: userId },
                    { extraEngineers: { some: { userId } } },
                ],
            },
            select: {
                id: true,
                number: true,
                title: true,
                plannedDate: true,
                project: { select: { number: true, name: true } },
            },
        });

        const leaveForms = await prisma.formSubmission.findMany({
            where: { userId, type: "verlof", status: "geaccepteerd" },
        });
        const vacationOverlap = leaveForms.filter((f) => {
            const data = (f.data ?? {}) as Record<string, unknown>;
            const from =
                typeof data.eersteDag === "string" ? data.eersteDag : "";
            const to =
                typeof data.laatsteDag === "string" ? data.laatsteDag : from;
            return from && rangesOverlap(from, to, firstIso, endIso);
        });

        return NextResponse.json(
            {
                ...serializeSickLeave(created),
                planningConflicts: workorders.map((w) => ({
                    id: w.id,
                    number: w.number,
                    title: w.title,
                    plannedDate: w.plannedDate,
                    project: w.project,
                })),
                vacationOverlap: vacationOverlap.length > 0,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("ZIEKTE POST", error);
        return NextResponse.json(
            { error: "Ziekmelding opslaan mislukt" },
            { status: 500 }
        );
    }
}
