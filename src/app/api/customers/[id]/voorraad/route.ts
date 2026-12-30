import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { serializeStockItem } from "@/lib/voorraad/serialize";
import { createCustomerStockItems } from "@/lib/voorraad/createStockItems";
import { serializePakbonListItem } from "@/lib/documents/servePakbon";
import { VOORRAAD_EDIT_ROLES } from "@/lib/voorraad/roles";

import { customerVoorraadUrl } from "@/lib/customers/publicLinks";

async function ensureCustomerVoorraadUrl(
    customerId: string,
    existing: string | null
) {
    let token = existing;
    if (!token) {
        token = randomBytes(24).toString("hex");
        await prisma.customer.update({
            where: { id: customerId },
            data: { publicToken: token },
        });
    }
    return customerVoorraadUrl(token);
}

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        await ensurePakbonTables();
        const { id } = await params;
        const customer = await prisma.customer.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                publicToken: true,
                stockCountedAt: true,
            },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Opdrachtgever niet gevonden" },
                { status: 404 }
            );
        }

        const [items, pakbonnen] = await Promise.all([
            prisma.customerStockItem.findMany({
                where: { customerId: id },
                orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
                include: {
                    movements: {
                        orderBy: { createdAt: "desc" },
                        take: 25,
                        include: {
                            createdBy: { select: { name: true } },
                        },
                    },
                },
            }),
            prisma.pakbon.findMany({
                where: { customerId: id },
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    originalName: true,
                    filename: true,
                    createdAt: true,
                    project: true,
                },
            }),
        ]);

        const link = await ensureCustomerVoorraadUrl(id, customer.publicToken);

        return NextResponse.json({
            customer: { id: customer.id, name: customer.name },
            voorraadUrl: link,
            stockCountedAt: customer.stockCountedAt?.toISOString() ?? null,
            items: items.map(serializeStockItem),
            pakbonnen: pakbonnen.map((pakbon) =>
                serializePakbonListItem(
                    pakbon,
                    `/api/customers/${id}/pakbonnen/${pakbon.id}`
                )
            ),
        });
    } catch (error) {
        console.error("VOORRAAD GET", error);
        return NextResponse.json(
            { error: "Voorraad ophalen mislukt" },
            { status: 500 }
        );
    }
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        await ensurePakbonTables();
        const { id } = await params;
        const customer = await prisma.customer.findUnique({
            where: { id },
            select: { id: true },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Opdrachtgever niet gevonden" },
                { status: 404 }
            );
        }

        const body = (await request.json().catch(() => ({}))) as {
            name?: unknown;
            articleCode?: unknown;
            brand?: unknown;
            type?: unknown;
            serialNumber?: unknown;
            serialNumbers?: unknown;
            description?: unknown;
            quantity?: unknown;
            pakbonId?: unknown;
        };

        const result = await createCustomerStockItems({
            customerId: id,
            userId: guard.user.id,
            name: typeof body.name === "string" ? body.name : "",
            articleCode:
                typeof body.articleCode === "string" ? body.articleCode : "",
            brand: typeof body.brand === "string" ? body.brand : "",
            type: typeof body.type === "string" ? body.type : "",
            serialNumber:
                typeof body.serialNumber === "string" ? body.serialNumber : "",
            serialNumbers: body.serialNumbers,
            description:
                typeof body.description === "string" ? body.description : "",
            quantity: body.quantity,
            pakbonId:
                typeof body.pakbonId === "string" ? body.pakbonId : null,
        });

        if ("error" in result && result.error) {
            return NextResponse.json(
                { error: result.error },
                { status: result.status }
            );
        }

        const items = result.items ?? [];
        if (items.length === 1) {
            return NextResponse.json(items[0], { status: 201 });
        }
        return NextResponse.json({ items }, { status: 201 });
    } catch (error) {
        console.error("VOORRAAD POST", error);
        return NextResponse.json(
            { error: "Artikel toevoegen mislukt" },
            { status: 500 }
        );
    }
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id } = await params;
        const body = (await request.json().catch(() => ({}))) as {
            counted?: unknown;
        };
        if (body.counted !== true) {
            return NextResponse.json(
                { error: "Geen wijziging" },
                { status: 400 }
            );
        }

        const customer = await prisma.customer.findUnique({
            where: { id },
            select: { id: true },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Opdrachtgever niet gevonden" },
                { status: 404 }
            );
        }

        const updated = await prisma.customer.update({
            where: { id },
            data: { stockCountedAt: new Date() },
            select: { stockCountedAt: true },
        });

        return NextResponse.json({
            stockCountedAt: updated.stockCountedAt?.toISOString() ?? null,
        });
    } catch (error) {
        console.error("VOORRAAD COUNT PATCH", error);
        return NextResponse.json(
            { error: "Telling opslaan mislukt" },
            { status: 500 }
        );
    }
}
