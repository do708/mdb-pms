import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ensureCustomerStockTables } from "@/lib/voorraad/ensure";
import { serializeStockItem } from "@/lib/voorraad/serialize";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ token: string }> }
) {
    try {
        await ensureCustomerStockTables();
        const { token } = await params;
        if (!token || token.length < 16) {
            return NextResponse.json(
                { error: "Ongeldige link" },
                { status: 404 }
            );
        }

        const customer = await prisma.customer.findUnique({
            where: { publicToken: token },
            select: { id: true, name: true },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Deze voorraadlink is niet geldig" },
                { status: 404 }
            );
        }

        const items = await prisma.customerStockItem.findMany({
            where: { customerId: customer.id },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        });

        return NextResponse.json({
            customer: { name: customer.name },
            items: items.map((row) =>
                serializeStockItem({ ...row, movements: [] })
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
