import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { serializeStockItem } from "@/lib/voorraad/serialize";
import { serializePakbonListItem } from "@/lib/documents/servePakbon";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ token: string }> }
) {
    try {
        await ensureCustomerStockTables();
        await ensurePakbonTables();
        const { token } = await params;
        if (!token || token.length < 16) {
            return NextResponse.json(
                { error: "Ongeldige link" },
                { status: 404 }
            );
        }

        const customer = await prisma.customer.findUnique({
            where: { publicToken: token },
            select: { id: true, name: true, stockCountedAt: true },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Deze voorraadlink is niet geldig" },
                { status: 404 }
            );
        }

        const [items, pakbonnen] = await Promise.all([
            prisma.customerStockItem.findMany({
                where: { customerId: customer.id },
                orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
                include: {
                    movements: {
                        orderBy: { createdAt: "desc" },
                        take: 40,
                    },
                },
            }),
            prisma.pakbon.findMany({
                where: { customerId: customer.id },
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

        return NextResponse.json({
            customer: { name: customer.name },
            stockCountedAt: customer.stockCountedAt?.toISOString() ?? null,
            items: items.map(serializeStockItem),
            pakbonnen: pakbonnen.map((pakbon) =>
                serializePakbonListItem(
                    pakbon,
                    `/api/voorraad/${encodeURIComponent(token)}/pakbon/${pakbon.id}`
                )
            ),
        });
    } catch (error) {
        console.error("VOORRAAD PUBLIC GET", error);
        return NextResponse.json(
            { error: "Voorraad ophalen mislukt" },
            { status: 500 }
        );
    }
}
