import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import { linkPakbonToWorkorders } from "@/lib/documents/attachPakbon";
import { VOORRAAD_EDIT_ROLES } from "@/lib/voorraad/roles";

export async function PATCH(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);

    if (!guard.ok) {
        return guard.response;
    }

    const { id } = await context.params;

    try {
        await ensurePakbonTables();
        const body = (await request.json()) as {
            workorderIds?: unknown;
            customerId?: unknown;
        };
        const idsRaw = Array.isArray(body.workorderIds)
            ? body.workorderIds.filter((value): value is string =>
                  typeof value === "string" && value.trim().length > 0
              )
            : [];
        const workorderIds = [...new Set(idsRaw)];
        const customerId =
            typeof body.customerId === "string" ? body.customerId.trim() : "";

        if (!customerId && workorderIds.length === 0) {
            return NextResponse.json(
                { error: "Kies een opdrachtgever of minstens één klus" },
                { status: 400 }
            );
        }

        const pakbon = await prisma.pakbon.findUnique({
            where: { id },
            select: { id: true, customerId: true },
        });

        if (!pakbon) {
            return NextResponse.json(
                { error: "Pakbon niet gevonden" },
                { status: 404 }
            );
        }

        let nextCustomerId = pakbon.customerId;
        if (customerId) {
            const customer = await prisma.customer.findUnique({
                where: { id: customerId },
                select: { id: true },
            });
            if (!customer) {
                return NextResponse.json(
                    { error: "Opdrachtgever niet gevonden" },
                    { status: 404 }
                );
            }
            await prisma.pakbon.update({
                where: { id },
                data: { customerId },
            });
            nextCustomerId = customerId;
        }

        if (workorderIds.length > 0) {
            const found = await prisma.workorder.findMany({
                where: { id: { in: workorderIds } },
                select: { id: true, customerId: true },
            });

            if (found.length !== workorderIds.length) {
                return NextResponse.json(
                    { error: "Een of meer klussen zijn niet gevonden" },
                    { status: 400 }
                );
            }
            if (
                nextCustomerId
                && found.some(
                    (row) => row.customerId && row.customerId !== nextCustomerId
                )
            ) {
                return NextResponse.json(
                    { error: "Een klus hoort bij een andere opdrachtgever" },
                    { status: 400 }
                );
            }

            await linkPakbonToWorkorders(id, workorderIds);
        }

        return NextResponse.json({
            success: true,
            pakbonId: id,
            customerId: nextCustomerId,
            workorderIds,
            count: workorderIds.length,
        });
    } catch (error) {
        console.error("PAKBON KOPPELEN ERROR", error);

        return NextResponse.json(
            { error: "Pakbon koppelen mislukt" },
            { status: 500 }
        );
    }
}
