import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { serializeStockItem } from "@/lib/voorraad/serialize";

function voorraadUrl(token: string) {
    const appUrl = (
        process.env.NEXT_PUBLIC_APP_URL || "https://pms.mdb-networks.nl"
    ).replace(/\/$/, "");
    return `${appUrl}/voorraad?client_id=${token}`;
}

async function customerVoorraadUrl(customerId: string, existing: string | null) {
    let token = existing;
    if (!token) {
        token = randomBytes(24).toString("hex");
        await prisma.customer.update({
            where: { id: customerId },
            data: { publicToken: token },
        });
    }
    return voorraadUrl(token);
}

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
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

        const items = await prisma.customerStockItem.findMany({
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
        });

        const link = await customerVoorraadUrl(id, customer.publicToken);

        return NextResponse.json({
            customer: { id: customer.id, name: customer.name },
            voorraadUrl: link,
            stockCountedAt: customer.stockCountedAt?.toISOString() ?? null,
            items: items.map(serializeStockItem),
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
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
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
            description?: unknown;
            quantity?: unknown;
        };
        const articleCode =
            typeof body.articleCode === "string" ? body.articleCode.trim() : "";
        const brand = typeof body.brand === "string" ? body.brand.trim() : "";
        const type = typeof body.type === "string" ? body.type.trim() : "";
        const serialNumber =
            typeof body.serialNumber === "string"
                ? body.serialNumber.trim()
                : "";
        const description =
            typeof body.description === "string"
                ? body.description.trim()
                : "";
        const name =
            [brand, type].filter(Boolean).join(" ")
            || articleCode
            || (typeof body.name === "string" ? body.name.trim() : "")
            || description;
        if (!brand && !type && !articleCode && !name) {
            return NextResponse.json(
                { error: "Vul minstens artikelcode, merk of type in" },
                { status: 400 }
            );
        }

        const quantityRaw = Number(body.quantity);
        const quantity =
            Number.isFinite(quantityRaw) && quantityRaw >= 0
                ? Math.round(quantityRaw)
                : 0;

        const last = await prisma.customerStockItem.findFirst({
            where: { customerId: id },
            orderBy: { sortOrder: "desc" },
            select: { sortOrder: true },
        });

        const created = await prisma.customerStockItem.create({
            data: {
                customerId: id,
                name: name || "Artikel",
                articleCode: articleCode || null,
                brand: brand || null,
                type: type || null,
                serialNumber: serialNumber || null,
                description: description || null,
                quantity,
                sortOrder: (last?.sortOrder ?? 0) + 1,
            },
        });

        if (quantity > 0) {
            await prisma.customerStockMovement.create({
                data: {
                    itemId: created.id,
                    delta: quantity,
                    quantityAfter: quantity,
                    destination: "Beginstock",
                    createdById: guard.user.id,
                },
            });
        }

        const item = await prisma.customerStockItem.findUnique({
            where: { id: created.id },
            include: {
                movements: {
                    orderBy: { createdAt: "desc" },
                    take: 25,
                    include: { createdBy: { select: { name: true } } },
                },
            },
        });

        return NextResponse.json(serializeStockItem(item!), { status: 201 });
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
    const guard = await requireApiRole(["admin", "office"]);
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
