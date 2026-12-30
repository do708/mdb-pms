import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import { servePakbonFile } from "@/lib/documents/servePakbon";

export const runtime = "nodejs";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ token: string; pakbonId: string }> }
) {
    try {
        await ensurePakbonTables();
        const { token, pakbonId } = await params;
        if (!token || token.length < 16) {
            return NextResponse.json(
                { error: "Ongeldige link" },
                { status: 404 }
            );
        }

        const customer = await prisma.customer.findUnique({
            where: { publicToken: token },
            select: { id: true },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Deze voorraadlink is niet geldig" },
                { status: 404 }
            );
        }

        const pakbon = await prisma.pakbon.findFirst({
            where: { id: pakbonId, customerId: customer.id },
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
        console.error("VOORRAAD PUBLIC PAKBON GET", error);
        return NextResponse.json(
            { error: "Pakbon ophalen mislukt" },
            { status: 500 }
        );
    }
}
