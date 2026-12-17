import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole, requireApiUser } from "@/lib/auth/guard";
import { amsterdamLocalToDate, formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";
import { ensureSickLeaveTables } from "@/lib/ziekte/ensure";
import { serializeSickLeave } from "@/lib/ziekte/serialize";

type Ctx = { params: Promise<{ id: string }> };

function parseDay(value: unknown): Date | null {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
        return null;
    }
    return amsterdamLocalToDate(value.trim(), "12:00");
}

export async function GET(_request: Request, context: Ctx) {
    const guard = await requireApiUser();
    if (!guard.ok) return guard.response;
    const { id } = await context.params;
    await ensureSickLeaveTables();

    const row = await prisma.sickLeave.findUnique({
        where: { id },
        include: {
            user: { select: { name: true } },
            createdBy: { select: { name: true } },
            history: {
                orderBy: { createdAt: "desc" },
                include: { changedBy: { select: { name: true } } },
            },
        },
    });
    if (!row) {
        return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
    }
    const office = guard.user.role === "admin" || guard.user.role === "office";
    if (!office && row.userId !== guard.user.id) {
        return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
    }
    return NextResponse.json(serializeSickLeave(row));
}

export async function PATCH(request: Request, context: Ctx) {
    const guard = await requireApiUser();
    if (!guard.ok) return guard.response;
    const office = guard.user.role === "admin" || guard.user.role === "office";
    const { id } = await context.params;
    await ensureSickLeaveTables();

    const existing = await prisma.sickLeave.findUnique({ where: { id } });
    if (!existing) {
        return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
    }
    if (!office && existing.userId !== guard.user.id) {
        return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const data: Record<string, unknown> = {};
    const history: { field: string; oldValue: string | null; newValue: string | null }[] = [];

    function track(field: string, next: unknown, prev: unknown) {
        const n = next == null ? null : String(next);
        const p = prev == null ? null : String(prev);
        if (n === p) return;
        history.push({ field, oldValue: p, newValue: n });
    }

    if (typeof body.startTime === "string") {
        data.startTime = body.startTime;
        track("startTime", body.startTime, existing.startTime);
    }
    if (body.scope === "volledig" || body.scope === "gedeeltelijk") {
        data.scope = body.scope;
        track("scope", body.scope, existing.scope);
    }
    if (body.hours !== undefined) {
        const h = body.hours === null ? null : Number(body.hours);
        data.hours = h;
        track("hours", h, existing.hours);
    }
    if (body.expectedEnd !== undefined) {
        const d = body.expectedEnd ? parseDay(body.expectedEnd) : null;
        data.expectedEnd = d;
        track("expectedEnd", d ? formatAmsterdamDateIso(d) : null, existing.expectedEnd);
    }
    if (body.recoveredAt !== undefined || body.status === "hersteld" || body.status === "gedeeltelijk_hersteld") {
        const rec = parseDay(body.recoveredAt) || amsterdamLocalToDate(formatAmsterdamDateIso(new Date()), "12:00");
        data.recoveredAt = rec;
        track("recoveredAt", formatAmsterdamDateIso(rec), existing.recoveredAt);
    }
    if (typeof body.recoveredTime === "string") {
        data.recoveredTime = body.recoveredTime;
        track("recoveredTime", body.recoveredTime, existing.recoveredTime);
    }
    if (
        body.status === "ziek" ||
        body.status === "gedeeltelijk_hersteld" ||
        body.status === "hersteld"
    ) {
        data.status = body.status;
        track("status", body.status, existing.status);
        if (body.status !== "hersteld" && body.recoveredAt === undefined) {
            data.recoveredAt = null;
            data.recoveredTime = null;
        }
    }

    const updated = await prisma.sickLeave.update({
        where: { id },
        data,
        include: {
            user: { select: { name: true } },
            createdBy: { select: { name: true } },
            history: {
                orderBy: { createdAt: "desc" },
                take: 20,
                include: { changedBy: { select: { name: true } } },
            },
        },
    });

    if (history.length && guard.user.id) {
        await prisma.sickLeaveHistory.createMany({
            data: history.map((h) => ({
                sickLeaveId: id,
                changedById: guard.user.id!,
                action: data.status === "hersteld" ? "beter_gemeld" : "gewijzigd",
                field: h.field,
                oldValue: h.oldValue,
                newValue: h.newValue,
            })),
        });
    }

    return NextResponse.json(serializeSickLeave(updated));
}

export async function DELETE(_request: Request, context: Ctx) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;
    const { id } = await context.params;
    await ensureSickLeaveTables();

    const existing = await prisma.sickLeave.findUnique({
        where: { id },
        include: { user: { select: { name: true } } },
    });
    if (!existing) {
        return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
    }

    await prisma.sickLeave.delete({ where: { id } });
    return NextResponse.json({
        ok: true,
        id,
        userName: existing.user.name,
    });
}
