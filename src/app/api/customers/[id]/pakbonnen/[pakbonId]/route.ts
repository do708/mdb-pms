import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import { servePakbonFile } from "@/lib/documents/servePakbon";
import { VOORRAAD_EDIT_ROLES } from "@/lib/voorraad/roles";

export const runtime = "nodejs";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string; pakbonId: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        await ensurePakbonTables();
        const { id, pakbonId } = await params;
        const pakbon = await prisma.pakbon.findFirst({
            where: { id: pakbonId, customerId: id },
            select: {
                url: true,
                originalName: true,
                filename: true,
            },
        });
        if (!pakbon) {
            return NextResponse.json(
                { error: "Pakbon niet gevonden" },
                { status: 404 }
            );
        }
        return servePakbonFile(
            pakbon.url,
            pakbon.originalName || pakbon.filename
        );
    } catch (error) {
        console.error("CUSTOMER PAKBON GET", error);
        return NextResponse.json(
            { error: "Pakbon ophalen mislukt" },
            { status: 500 }
        );
    }
}
