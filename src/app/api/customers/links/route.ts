import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import {
    customerAanvraagUrl,
    customerVoorraadUrl,
} from "@/lib/customers/publicLinks";

export async function GET() {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        const customers = await prisma.customer.findMany({
            select: { id: true, name: true, publicToken: true },
            orderBy: { name: "asc" },
        });

        const rows = [];
        for (const c of customers) {
            let token = c.publicToken;
            if (!token) {
                token = randomBytes(24).toString("hex");
                await prisma.customer.update({
                    where: { id: c.id },
                    data: { publicToken: token },
                });
            }
            rows.push({
                id: c.id,
                name: c.name,
                aanvraagUrl: customerAanvraagUrl(token),
                voorraadUrl: customerVoorraadUrl(token),
            });
        }

        return NextResponse.json({ items: rows });
    } catch (error) {
        console.error("CUSTOMER LINKS GET", error);
        return NextResponse.json(
            { error: "Links ophalen mislukt" },
            { status: 500 }
        );
    }
}
