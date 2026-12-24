import { prisma } from "@/lib/prisma";
import { serializeStockItem } from "@/lib/voorraad/serialize";

export async function applyCustomerStockDelta(opts: {
    customerId: string;
    itemId: string;
    delta: number;
    destination: string;
    userId: string;
}) {
    const { customerId, itemId, destination, userId } = opts;
    const delta = Math.round(opts.delta);
    if (!Number.isFinite(delta) || delta === 0) {
        return { error: "Ongeldig aantal", status: 400 as const };
    }

    const item = await prisma.customerStockItem.findFirst({
        where: { id: itemId, customerId },
    });
    if (!item) {
        return { error: "Artikel niet gevonden", status: 404 as const };
    }

    const nextQty = item.quantity + delta;
    if (nextQty < 0) {
        return { error: "Voorraad kan niet onder 0", status: 400 as const };
    }

    if (delta < 0 && destination.trim().length < 3) {
        return {
            error: "Geef aan waar dit naartoe is gegaan.",
            status: 400 as const,
        };
    }

    const includeMovements = {
        movements: {
            orderBy: { createdAt: "desc" as const },
            take: 25,
            include: { createdBy: { select: { name: true } } },
        },
    };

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
                    destination.trim()
                    || (delta > 0 ? "Voorraad bijgeboekt" : null),
                createdById: userId,
            },
        });
        return tx.customerStockItem.findUnique({
            where: { id: itemId },
            include: includeMovements,
        });
    });

    return { item: serializeStockItem(updated!) };
}
