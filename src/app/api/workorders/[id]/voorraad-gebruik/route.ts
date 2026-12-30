import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { serializeStockItem, stockItemLabel } from "@/lib/voorraad/serialize";
import { applyCustomerStockDelta } from "@/lib/voorraad/applyStockDelta";
import {
    appendVoorraadPick,
    removeVoorraadPick,
    type MateriaalSoortKey,
} from "@/lib/klaarzetMateriaal";
import { mergeOpleverData } from "@/types/oplever";

const SOORTEN: MateriaalSoortKey[] = [
    "schermen",
    "players",
    "beugels",
    "kiosk",
    "versterkers",
];

function customerIdOf(w: {
    customerId: string | null;
    project: { customerId: string } | null;
}): string | null {
    return w.customerId || w.project?.customerId || null;
}

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole(["admin", "office", "engineer"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id } = await params;
        const workorder = await prisma.workorder.findUnique({
            where: { id },
            select: {
                customerId: true,
                projectId: true,
                customer: { select: { id: true, name: true } },
                project: {
                    select: {
                        id: true,
                        number: true,
                        name: true,
                        customerId: true,
                        customer: { select: { id: true, name: true } },
                    },
                },
            },
        });
        if (!workorder) {
            return NextResponse.json(
                { error: "Werkbon niet gevonden" },
                { status: 404 }
            );
        }

        const customerId = customerIdOf(workorder);
        const customerName =
            workorder.customer?.name
            ?? workorder.project?.customer?.name
            ?? null;

        if (!customerId) {
            return NextResponse.json({
                customerId: null,
                customerName,
                project: null,
                projects: [],
                items: [],
            });
        }

        const [rows, projects] = await Promise.all([
            prisma.customerStockItem.findMany({
                where: { customerId },
                orderBy: [{ brand: "asc" }, { type: "asc" }, { name: "asc" }],
            }),
            prisma.project.findMany({
                where: {
                    customerId,
                    status: { in: ["actief", "new"] },
                },
                select: { id: true, number: true, name: true },
                orderBy: { name: "asc" },
            }),
        ]);

        return NextResponse.json({
            customerId,
            customerName,
            project: workorder.project
                ? {
                    id: workorder.project.id,
                    number: workorder.project.number,
                    name: workorder.project.name,
                }
                : null,
            projects,
            items: rows.map((row) => serializeStockItem({ ...row, movements: [] })),
        });
    } catch (error) {
        console.error("WO VOORRAAD GET", error);
        return NextResponse.json(
            { error: "Voorraad laden mislukt" },
            { status: 500 }
        );
    }
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole(["admin", "office", "engineer"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id } = await params;
        const body = (await request.json().catch(() => ({}))) as {
            itemId?: unknown;
            quantity?: unknown;
            soort?: unknown;
            projectId?: unknown;
        };
        const itemId = typeof body.itemId === "string" ? body.itemId : "";
        const quantity = Math.round(Number(body.quantity));
        const soort = (
            typeof body.soort === "string" ? body.soort : ""
        ) as MateriaalSoortKey;

        if (!itemId || !SOORTEN.includes(soort)) {
            return NextResponse.json(
                { error: "Ongeldige keuze" },
                { status: 400 }
            );
        }
        if (!Number.isFinite(quantity) || quantity < 1) {
            return NextResponse.json(
                { error: "Kies een aantal van minstens 1" },
                { status: 400 }
            );
        }

        const stockRow = await prisma.customerStockItem.findUnique({
            where: { id: itemId },
            select: { serialNumber: true, quantity: true },
        });
        const serialNumber = (stockRow?.serialNumber || "").trim();
        const boekAantal = serialNumber ? 1 : quantity;
        if (serialNumber && (stockRow?.quantity ?? 0) < 1) {
            return NextResponse.json(
                { error: "Dit serienummer is niet meer op voorraad" },
                { status: 400 }
            );
        }

        const workorder = await prisma.workorder.findUnique({
            where: { id },
            select: {
                id: true,
                number: true,
                title: true,
                location: true,
                formData: true,
                customerId: true,
                projectId: true,
                customer: { select: { name: true } },
                project: {
                    select: {
                        id: true,
                        number: true,
                        name: true,
                        customerId: true,
                        customer: { select: { name: true } },
                    },
                },
            },
        });
        if (!workorder) {
            return NextResponse.json(
                { error: "Werkbon niet gevonden" },
                { status: 404 }
            );
        }

        const customerId = customerIdOf(workorder);
        if (!customerId) {
            return NextResponse.json(
                { error: "Geen opdrachtgever gekoppeld" },
                { status: 400 }
            );
        }

        const gekozenProjectId =
            typeof body.projectId === "string" ? body.projectId.trim() : "";
        let project = workorder.project;
        if (!project && gekozenProjectId) {
            project = await prisma.project.findFirst({
                where: {
                    id: gekozenProjectId,
                    customerId,
                    status: { in: ["actief", "new"] },
                },
                select: {
                    id: true,
                    number: true,
                    name: true,
                    customerId: true,
                    customer: { select: { name: true } },
                },
            });
            if (!project) {
                return NextResponse.json(
                    { error: "Project niet gevonden" },
                    { status: 400 }
                );
            }
        }

        const projectLabel = project
            ? `${project.number} · ${project.name}`
            : "";
        const destination = [
            projectLabel ? `Project ${projectLabel}` : "",
            `Werkbon ${workorder.number}`,
            workorder.title,
            workorder.location,
        ]
            .filter((v) => typeof v === "string" && v.trim())
            .join(" · ");

        const result = await applyCustomerStockDelta({
            customerId,
            itemId,
            delta: -boekAantal,
            destination,
            userId: guard.user.id,
        });
        if ("error" in result && result.error) {
            return NextResponse.json(
                { error: result.error },
                { status: result.status }
            );
        }

        const stock = result.item!;
        const merged = mergeOpleverData(workorder.formData);
        const pickLabel = serialNumber
            ? `${stockItemLabel(stock)} · S/N ${serialNumber}`
            : stockItemLabel(stock);

        let projectMateriaalId = "";
        if (project) {
            const materiaal = await prisma.projectMateriaal.create({
                data: {
                    projectId: project.id,
                    omschrijving: `${boekAantal}× ${pickLabel} uit voorraad · ${workorder.number}`,
                    leverancier: "Uit voorraad",
                    kosten: 0,
                    ingekochtOp: new Date(),
                },
            });
            projectMateriaalId = materiaal.id;
        }

        const nextKm = appendVoorraadPick(merged.klaarzetMateriaal, soort, {
            itemId: stock.id,
            label: pickLabel,
            quantity: boekAantal,
            ...(serialNumber ? { serialNumber } : {}),
            ...(projectMateriaalId ? { projectMateriaalId } : {}),
            ...(projectLabel ? { projectLabel } : {}),
        });

        await prisma.workorder.update({
            where: { id },
            data: {
                ...(!workorder.projectId && project
                    ? { projectId: project.id }
                    : {}),
                formData: JSON.parse(
                    JSON.stringify({
                        ...merged,
                        klaarzetMateriaal: nextKm,
                    })
                ),
            },
        });

        return NextResponse.json({
            item: stock,
            klaarzetMateriaal: nextKm,
            project: project
                ? {
                    id: project.id,
                    number: project.number,
                    name: project.name,
                }
                : null,
        });
    } catch (error) {
        console.error("WO VOORRAAD POST", error);
        return NextResponse.json(
            { error: "Voorraad bijwerken mislukt" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole(["admin", "office", "engineer"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id } = await params;
        const body = (await request.json().catch(() => ({}))) as {
            soort?: unknown;
            pickIndex?: unknown;
        };
        const soort = (
            typeof body.soort === "string" ? body.soort : ""
        ) as MateriaalSoortKey;
        const pickIndex = Math.round(Number(body.pickIndex));
        if (!SOORTEN.includes(soort) || !Number.isFinite(pickIndex)) {
            return NextResponse.json(
                { error: "Ongeldige keuze" },
                { status: 400 }
            );
        }

        const workorder = await prisma.workorder.findUnique({
            where: { id },
            select: {
                number: true,
                title: true,
                formData: true,
                customerId: true,
                projectId: true,
                project: { select: { customerId: true } },
            },
        });
        if (!workorder) {
            return NextResponse.json(
                { error: "Werkbon niet gevonden" },
                { status: 404 }
            );
        }
        const customerId = customerIdOf(workorder);
        if (!customerId) {
            return NextResponse.json(
                { error: "Geen opdrachtgever gekoppeld" },
                { status: 400 }
            );
        }

        const merged = mergeOpleverData(workorder.formData);
        const removed = removeVoorraadPick(
            merged.klaarzetMateriaal,
            soort,
            pickIndex
        );
        if (!removed) {
            return NextResponse.json(
                { error: "Regel niet gevonden" },
                { status: 404 }
            );
        }

        const result = await applyCustomerStockDelta({
            customerId,
            itemId: removed.removed.itemId,
            delta: removed.removed.quantity,
            destination: `Correctie werkbon ${workorder.number}`,
            userId: guard.user.id,
        });
        if ("error" in result && result.error) {
            return NextResponse.json(
                { error: result.error },
                { status: result.status }
            );
        }

        if (removed.removed.projectMateriaalId) {
            await prisma.projectMateriaal.deleteMany({
                where: {
                    id: removed.removed.projectMateriaalId,
                    ...(workorder.projectId
                        ? { projectId: workorder.projectId }
                        : {}),
                },
            });
        }

        await prisma.workorder.update({
            where: { id },
            data: {
                formData: JSON.parse(
                    JSON.stringify({
                        ...merged,
                        klaarzetMateriaal: removed.next,
                    })
                ),
            },
        });

        return NextResponse.json({
            item: result.item,
            klaarzetMateriaal: removed.next,
        });
    } catch (error) {
        console.error("WO VOORRAAD DELETE", error);
        return NextResponse.json(
            { error: "Terugboeken mislukt" },
            { status: 500 }
        );
    }
}
