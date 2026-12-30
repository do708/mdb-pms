import { NextResponse } from "next/server";
import { scheduleWorkorderNasLayout } from "@/lib/nas/workorderNasLayout";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import {
    amsterdamCalendarYear,
    amsterdamLocalToDate,
    formatAmsterdamHHmm,
    parsePlanningDateInput,
} from "@/lib/datetime/amsterdam";
import { syncEngineerDayKilometers } from "@/lib/travel/syncEngineerDayKilometers";
import { syncWorkorderForms } from "@/lib/workorders/syncForms";
import { parseOpleverModules } from "@/lib/workorders/opleverModules";

function generateWorkorderNumber() {
    const year = amsterdamCalendarYear();
    const random = Math.floor(Math.random() * 9000) + 1000;
    return `WB-${year}-${random}`;
}

async function uniqueWorkorderNumber() {
    for (let i = 0; i < 12; i += 1) {
        const number = generateWorkorderNumber();
        const exists = await prisma.workorder.findUnique({
            where: { number },
            select: { id: true },
        });
        if (!exists) return number;
    }
    return `WB-${amsterdamCalendarYear()}-${Date.now().toString().slice(-6)}`;
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await params;
        const body = (await request.json().catch(() => ({}))) as {
            dateIso?: string;
            hour?: number;
            assignedUserId?: string | null;
        };

        const source = await prisma.workorder.findUnique({
            where: { id },
            include: {
                extraEngineers: { select: { userId: true } },
                forms: { select: { formTypeId: true } },
            },
        });

        if (!source) {
            return NextResponse.json(
                { error: "Opdracht niet gevonden" },
                { status: 404 }
            );
        }

        const dateIso =
            typeof body.dateIso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.dateIso)
                ? body.dateIso
                : null;

        let time = "08:00";
        if (source.plannedDate) {
            time = formatAmsterdamHHmm(source.plannedDate);
        }
        if (typeof body.hour === "number" && Number.isFinite(body.hour)) {
            const h = Math.floor(body.hour);
            const m = Math.round((body.hour - h) * 60);
            time = `${String(h).padStart(2, "0")}:${String(Math.max(0, Math.min(59, m))).padStart(2, "0")}`;
        }

        const plannedDate = dateIso
            ? amsterdamLocalToDate(dateIso, time)
            : parsePlanningDateInput(source.plannedDate);

        let plannedEndDate: Date | null = null;
        if (plannedDate && source.plannedDate && source.plannedEndDate) {
            const duration =
                source.plannedEndDate.getTime() - source.plannedDate.getTime();
            if (duration > 0) {
                plannedEndDate = new Date(plannedDate.getTime() + duration);
            }
        }

        const assignedUserId =
            typeof body.assignedUserId === "string" && body.assignedUserId
                ? body.assignedUserId
                : source.assignedUserId;

        const created = await prisma.workorder.create({
            data: {
                number: await uniqueWorkorderNumber(),
                title: source.title,
                description: source.description,
                werkInstructie: source.werkInstructie,
                internalNotes: source.internalNotes,
                projectId: source.projectId,
                customerId: source.customerId,
                location: source.location,
                straat: source.straat,
                huisnummer: source.huisnummer,
                postcode: source.postcode,
                city: source.city,
                contactPersoon: source.contactPersoon,
                contactEmail: source.contactEmail,
                contactPhone: source.contactPhone,
                assignedUserId,
                plannedDate,
                plannedEndDate,
                plannedHours: source.plannedHours,
                opleverModules: parseOpleverModules(source.opleverModules),
                aanvraagSpecificaties: source.aanvraagSpecificaties ?? undefined,
                opdrachtnummerOpdrachtgever: source.opdrachtnummerOpdrachtgever,
                status: assignedUserId && plannedDate ? "ingepland" : "ontvangen",
            },
        });

        const extras = source.extraEngineers
            .map((e) => e.userId)
            .filter((uid) => uid && uid !== assignedUserId);

        for (const userId of extras) {
            await prisma.workorderEngineer.create({
                data: { workorderId: created.id, userId },
            }).catch(() => {});
        }

        await syncWorkorderForms(
            created.id,
            source.forms.map((f) => f.formTypeId)
        );

        try {
            await syncEngineerDayKilometers(
                created.assignedUserId,
                created.plannedDate
            );
        } catch (travelError) {
            console.error("DUPLICATE WORKORDER TRAVEL ERROR", travelError);
        }

        scheduleWorkorderNasLayout(created.id);

        return NextResponse.json(created, { status: 201 });
    } catch (error) {
        console.error("DUPLICATE WORKORDER ERROR", error);
        return NextResponse.json(
            { error: "Dupliceren mislukt" },
            { status: 500 }
        );
    }
}
