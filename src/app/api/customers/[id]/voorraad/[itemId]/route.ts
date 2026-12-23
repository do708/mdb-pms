import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { serializeStockItem } from "@/lib/voorraad/serialize";

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id, itemId } = await params;
        const item = await prisma.customerStockItem.findFirst({
            where: { id: itemId, customerId: id },
        });
        if (!item) {
            return NextResponse.json(
                { error: "Artikel niet gevonden" },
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
            delta?: unknown;
            destination?: unknown;
            silent?: unknown;
            counted?: unknown;
        };
        const silent = body.silent === true;
        const markCounted = body.counted === true;

        const destination =
            typeof body.destination === "string"
                ? body.destination.trim()
                : "";

        const hasFieldUpdate =
            typeof body.articleCode === "string"
            || typeof body.brand === "string"
            || typeof body.type === "string"
            || typeof body.serialNumber === "string"
            || typeof body.description === "string"
            || typeof body.name === "string";

        if (hasFieldUpdate && typeof body.delta === "undefined" && typeof body.quantity === "undefined") {
            const articleCode =
                typeof body.articleCode === "string"
                    ? body.articleCode.trim()
                    : item.articleCode || "";
            const brand =
                typeof body.brand === "string"
                    ? body.brand.trim()
                    : item.brand || "";
            const type =
                typeof body.type === "string" ? body.type.trim() : item.type || "";
            const serialNumber =
                typeof body.serialNumber === "string"
                    ? body.serialNumber.trim()
                    : item.serialNumber || "";
            const description =
                typeof body.description === "string"
                    ? body.description.trim()
                    : item.description || "";
            const name =
                [brand, type].filter(Boolean).join(" ")
                || articleCode
                || (typeof body.name === "string" ? body.name.trim() : "")
                || description
                || item.name;
            if (!brand && !type && !articleCode && !name) {
                return NextResponse.json(
                    { error: "Vul minstens artikelcode, merk of type in" },
                    { status: 400 }
                );
            }
            const updated = await prisma.customerStockItem.update({
                where: { id: itemId },
                data: {
                    name: name || "Artikel",
                    articleCode: articleCode || null,
                    brand: brand || null,
                    type: type || null,
                    serialNumber: serialNumber || null,
                    description: description || null,
                },
                include: {
                    movements: {
                        orderBy: { createdAt: "desc" },
                        take: 25,
                        include: { createdBy: { select: { name: true } } },
                    },
                },
            });
            return NextResponse.json(serializeStockItem(updated));
        }

        let nextQty = item.quantity;
        if (typeof body.delta !== "undefined") {
            const delta = Math.round(Number(body.delta));
            if (!Number.isFinite(delta) || delta === 0) {
                return NextResponse.json(
                    { error: "Ongeldig aantal" },
                    { status: 400 }
                );
            }
            nextQty = item.quantity + delta;
        } else if (typeof body.quantity !== "undefined") {
            const q = Math.round(Number(body.quantity));
            if (!Number.isFinite(q)) {
                return NextResponse.json(
                    { error: "Ongeldig aantal" },
                    { status: 400 }
                );
            }
            nextQty = q;
        } else if (markCounted) {
            const updated = await prisma.customerStockItem.update({
                where: { id: itemId },
                data: { countedAt: new Date() },
                include: {
                    movements: {
                        orderBy: { createdAt: "desc" },
                        take: 25,
                        include: { createdBy: { select: { name: true } } },
                    },
                },
            });
            return NextResponse.json(serializeStockItem(updated));
        } else {
            return NextResponse.json(
                { error: "Geen wijziging" },
                { status: 400 }
            );
        }

        if (nextQty < 0) {
            return NextResponse.json(
                { error: "Voorraad kan niet onder 0" },
                { status: 400 }
            );
        }

        const delta = nextQty - item.quantity;
        if (delta === 0) {
            if (silent || markCounted) {
                const updated = await prisma.customerStockItem.update({
                    where: { id: itemId },
                    data: { countedAt: new Date() },
                    include: {
                        movements: {
                            orderBy: { createdAt: "desc" },
                            take: 25,
                            include: { createdBy: { select: { name: true } } },
                        },
                    },
                });
                return NextResponse.json(serializeStockItem(updated));
            }
            return NextResponse.json(serializeStockItem({ ...item, movements: [] }));
        }

        if (!silent && delta < 0 && destination.length < 3) {
            return NextResponse.json(
                {
                    error: "Geef aan waar dit naartoe is gegaan, bijv. Elmer meegenomen of PLUS Almere.",
                },
                { status: 400 }
            );
        }

        const includeMovements = {
            movements: {
                orderBy: { createdAt: "desc" as const },
                take: 25,
                include: { createdBy: { select: { name: true } } },
            },
        };

        if (silent) {
            const updated = await prisma.customerStockItem.update({
                where: { id: itemId },
                data: { quantity: nextQty, countedAt: new Date() },
                include: includeMovements,
            });
            return NextResponse.json(serializeStockItem(updated));
        }

        const updated = await prisma.$transaction(async (tx) => {
            await tx.customerStockItem.update({
                where: { id: itemId },
                data: { quantity: nextQty },
            });
            await tx.customerStockMovement.create({
                data: {
                    itemId,
                    delta,
                    quantityAfter: nextQty,
                    destination:
                        destination || (delta > 0 ? "Voorraad bijgeboekt" : null),
                    createdById: guard.user.id,
                },
            });
            return tx.customerStockItem.findUnique({
                where: { id: itemId },
                include: includeMovements,
            });
        });

        return NextResponse.json(serializeStockItem(updated!));
    } catch (error) {
        console.error("VOORRAAD PATCH", error);
        return NextResponse.json(
            { error: "Voorraad bijwerken mislukt" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id, itemId } = await params;
        const item = await prisma.customerStockItem.findFirst({
            where: { id: itemId, customerId: id },
            select: { id: true },
        });
        if (!item) {
            return NextResponse.json(
                { error: "Artikel niet gevonden" },
                { status: 404 }
            );
        }
        await prisma.customerStockItem.delete({ where: { id: itemId } });
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("VOORRAAD DELETE", error);
        return NextResponse.json(
            { error: "Verwijderen mislukt" },
            { status: 500 }
        );
    }
}
