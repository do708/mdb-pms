import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import {
    parseStaffKind,
    parseStagiaireDaysInput,
    serializeStagiaireDays,
} from "@/constants/staffKind";
import { normalizeKenteken } from "@/constants/voertuigen";
import {
    ensureGereedschapSchema,
    ensureGereedschapUserColumns,
    ensureStagiaireDaysColumn,
} from "@/lib/prismaEnsure";

import bcrypt from "bcryptjs";

type Ctx = { params: Promise<{ id: string }> };

const USER_DETAIL_SELECT = {
    id: true,
    name: true,
    email: true,
    role: true,
    staffKind: true,
    stagiaireUntil: true,
    stagiaireDays: true,
    active: true,
    gereedschapBeheer: true,
    keurmeester: true,
    overzichtAlleAssets: true,
    kenteken: true,
    inPlanning: true,
} as const;

const USER_DETAIL_SELECT_LEGACY = {
    id: true,
    name: true,
    email: true,
    role: true,
    staffKind: true,
    stagiaireUntil: true,
    active: true,
} as const;


export async function GET(request: NextRequest, context: Ctx) {

    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureGereedschapUserColumns();
        await ensureGereedschapSchema();
        await ensureStagiaireDaysColumn();

        const { id } = await context.params;

        let user;
        try {
            user = await prisma.user.findUnique({
                where: { id },
                select: USER_DETAIL_SELECT,
            });
        } catch (inner) {
            console.warn("USER GET fallback zonder gereedschap-flags", inner);
            const legacy = await prisma.user.findUnique({
                where: { id },
                select: USER_DETAIL_SELECT_LEGACY,
            });
            user = legacy
                ? {
                      ...legacy,
                      gereedschapBeheer: false,
                      keurmeester: false,
                      overzichtAlleAssets: false,
                      kenteken: null,
                  }
                : null;
        }

        if (!user) {
            return NextResponse.json(
                { error: "Gebruiker niet gevonden" },
                { status: 404 }
            );
        }

        return NextResponse.json(user);

    } catch (error) {

        console.error("USER GET ERROR", error);

        return NextResponse.json(
            { error: "Gebruiker ophalen mislukt" },
            { status: 500 }
        );
    }
}


export async function PUT(request: NextRequest, context: Ctx) {

    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureGereedschapUserColumns();
        await ensureGereedschapSchema();
        await ensureStagiaireDaysColumn();

        const { id } = await context.params;
        const body = await request.json();

        if (guard.user.role === "office") {
            const existing = await prisma.user.findUnique({
                where: { id },
                select: { id: true, role: true },
            });

            if (!existing) {
                return NextResponse.json(
                    { error: "Gebruiker niet gevonden" },
                    { status: 404 }
                );
            }

            if (existing.role === "admin") {
                return NextResponse.json(
                    { error: "Kantoor mag geen admin-wachtwoord wijzigen" },
                    { status: 403 }
                );
            }

            const password = body.password ? String(body.password) : "";
            if (password.length < 8) {
                return NextResponse.json(
                    { error: "Wachtwoord moet minimaal 8 tekens zijn" },
                    { status: 400 }
                );
            }

            const user = await prisma.user.update({
                where: { id },
                data: { password: await bcrypt.hash(password, 10) },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    staffKind: true,
                    stagiaireUntil: true,
                    active: true,
                },
            });

            return NextResponse.json({ success: true, user });
        }

        const data: {
            name?: string | null;
            email?: string;
            role?: string;
            staffKind?: string;
            stagiaireUntil?: Date | null;
            stagiaireDays?: string | null;
            active?: boolean;
            password?: string;
            gereedschapBeheer?: boolean;
            keurmeester?: boolean;
            overzichtAlleAssets?: boolean;
            kenteken?: string | null;
            inPlanning?: boolean;
        } = {};

        if (body.name !== undefined) data.name = body.name;

        if (body.email !== undefined) {
            data.email = String(body.email).trim().toLowerCase();
        }

        if (body.role !== undefined) {
            if (!["admin", "office", "engineer", "magazijn"].includes(body.role)) {
                return NextResponse.json(
                    { error: "Ongeldige rol" },
                    { status: 400 }
                );
            }
            data.role = body.role;
        }

        if (body.active !== undefined) data.active = Boolean(body.active);

        if (body.gereedschapBeheer !== undefined) {
            data.gereedschapBeheer = Boolean(body.gereedschapBeheer);
        }
        if (body.keurmeester !== undefined) {
            data.keurmeester = Boolean(body.keurmeester);
        }
        if (body.overzichtAlleAssets !== undefined) {
            data.overzichtAlleAssets = Boolean(body.overzichtAlleAssets);
        }
        if (body.kenteken !== undefined) {
            data.kenteken = normalizeKenteken(body.kenteken);
        }
        if (body.inPlanning !== undefined) {
            data.inPlanning = Boolean(body.inPlanning);
        }

        // Wachtwoord reset: alleen als er een nieuw wachtwoord is meegestuurd
        if (body.password) {
            const password = String(body.password);

            if (password.length < 8) {
                return NextResponse.json(
                    { error: "Wachtwoord moet minimaal 8 tekens zijn" },
                    { status: 400 }
                );
            }

            data.password = await bcrypt.hash(password, 10);
        }

        // Voorkom dat de laatste admin zichzelf buitensluit
        if (
            id === guard.user.id &&
            (data.active === false || (data.role && data.role !== "admin"))
        ) {
            return NextResponse.json(
                { error: "Je kunt je eigen adminrechten niet intrekken" },
                { status: 400 }
            );
        }

        const existing = await prisma.user.findUnique({
            where: { id },
            select: { role: true, staffKind: true },
        });
        if (!existing) {
            return NextResponse.json(
                { error: "Gebruiker niet gevonden" },
                { status: 404 }
            );
        }

        const nextRole = data.role ?? existing.role;
        if (nextRole === "engineer" && data.inPlanning === undefined) {
            data.inPlanning = true;
        }
        if (nextRole === "engineer") {
            if (body.staffKind !== undefined || data.role !== undefined) {
                data.staffKind = parseStaffKind(body.staffKind);
            }
            const effectiveKind =
                data.staffKind !== undefined
                    ? parseStaffKind(data.staffKind)
                    : parseStaffKind(existing.staffKind);

            if (effectiveKind === "stagiaire") {
                const raw =
                    typeof body.stagiaireUntil === "string"
                        ? body.stagiaireUntil.trim().slice(0, 10)
                        : "";
                if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
                    return NextResponse.json(
                        {
                            error: "Vul de einddatum van de stageperiode in",
                        },
                        { status: 400 }
                    );
                }
                data.stagiaireUntil = new Date(`${raw}T12:00:00`);
                const days = parseStagiaireDaysInput(body.stagiaireDays);
                if (days.length === 0) {
                    return NextResponse.json(
                        {
                            error: "Kies minstens één stagedag (ma–vr)",
                        },
                        { status: 400 }
                    );
                }
                data.stagiaireDays = serializeStagiaireDays(days);
            } else {
                data.stagiaireUntil = null;
                data.stagiaireDays = null;
            }
        } else {
            data.staffKind = "monteur";
            data.stagiaireUntil = null;
            data.stagiaireDays = null;
        }

        const user = await prisma.user.update({
            where: { id },
            data,
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                staffKind: true,
                stagiaireUntil: true,
                stagiaireDays: true,
                active: true,
                gereedschapBeheer: true,
                keurmeester: true,
                overzichtAlleAssets: true,
                kenteken: true,
                inPlanning: true,
            },
        });

        return NextResponse.json({ success: true, user });

    } catch (error) {

        console.error("USER UPDATE ERROR", error);

        return NextResponse.json(
            { error: "Gebruiker aanpassen mislukt" },
            { status: 500 }
        );
    }
}


export async function DELETE(request: NextRequest, context: Ctx) {

    const guard = await requireApiRole(["admin"]);
    if (!guard.ok) return guard.response;

    try {

        const { id } = await context.params;

        if (id === guard.user.id) {
            return NextResponse.json(
                { error: "Je kunt jezelf niet verwijderen" },
                { status: 400 }
            );
        }

        // Opdrachten en planningen verwijzen naar de gebruiker.
        // Daarom deactiveren i.p.v. hard verwijderen: de historie blijft kloppen.
        const linked = await prisma.workorder.count({
            where: { assignedUserId: id },
        });

        if (linked > 0) {
            const user = await prisma.user.update({
                where: { id },
                data: { active: false },
                select: { id: true, name: true, active: true },
            });

            return NextResponse.json({
                success: true,
                deactivated: true,
                message:
                    "Gebruiker heeft opdrachten en is daarom op inactief gezet.",
                user,
            });
        }

        await prisma.user.delete({ where: { id } });

        return NextResponse.json({ success: true, deleted: true });

    } catch (error) {

        console.error("USER DELETE ERROR", error);

        return NextResponse.json(
            { error: "Gebruiker verwijderen mislukt" },
            { status: 500 }
        );
    }
}
