import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { VOORRAAD_EDIT_ROLES } from "@/lib/voorraad/roles";

export async function DELETE(
    _request: Request,
    {
        params,
    }: {
        params: Promise<{ id: string; itemId: string; movementId: string }>;
    }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        await ensureCustomerStockTables();
        const { id, itemId, movementId } = await params;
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

        const movement = await prisma.customerStockMovement.findFirst({
            where: { id: movementId, itemId },
            select: { id: true },
        });
        if (!movement) {
            return NextResponse.json(
                { error: "Mutatie niet gevonden" },
                { status: 404 }
            );
        }

        await prisma.customerStockMovement.delete({
            where: { id: movementId },
        });
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("VOORRAAD LOG DELETE", error);
        return NextResponse.json(
            { error: "Mutatie verwijderen mislukt" },
            { status: 500 }
        );
    }
}
