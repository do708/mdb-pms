import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import { contentTypeForFilename } from "@/lib/attachments/contentType";
import { createPakbonForCustomer } from "@/lib/documents/attachPakbon";
import { uploadPakbonToNas } from "@/lib/documents/pakbonStorage";
import { applyPakbonScanToStock } from "@/lib/pakbon/scanPakbon";
import { isNasConfigured } from "@/lib/nas/synologyConfig";
import { VOORRAAD_EDIT_ROLES } from "@/lib/voorraad/roles";

export const runtime = "nodejs";
export const maxDuration = 180;

const workorderSelect = {
    id: true,
    number: true,
    title: true,
    status: true,
    plannedDate: true,
    city: true,
    customerId: true,
    customer: { select: { id: true, name: true } },
    assignedUser: { select: { name: true } },
} as const;

export async function GET() {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);

    if (!guard.ok) {
        return guard.response;
    }

    try {
        await ensurePakbonTables();

        const [workorders, teKoppelen, customers, pakbonnen] = await Promise.all([
            prisma.workorder.findMany({
                where: {
                    NOT: { status: { in: ["gefactureerd"] } },
                    pakbonnen: { none: {} },
                },
                orderBy: [{ plannedDate: "asc" }, { number: "desc" }],
                take: 250,
                select: workorderSelect,
            }),
            prisma.pakbon.findMany({
                where: {
                    customerId: null,
                    workorders: { none: {} },
                },
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    originalName: true,
                    filename: true,
                    createdAt: true,
                    project: true,
                },
            }),
            prisma.customer.findMany({
                orderBy: { name: "asc" },
                select: { id: true, name: true },
            }),
            prisma.pakbon.findMany({
                where: { customerId: { not: null } },
                orderBy: { createdAt: "desc" },
                take: 40,
                select: {
                    id: true,
                    originalName: true,
                    filename: true,
                    createdAt: true,
                    project: true,
                    customerId: true,
                    customer: { select: { id: true, name: true } },
                    _count: { select: { stockItems: true } },
                },
            }),
        ]);

        return NextResponse.json({
            workorders,
            teKoppelen: teKoppelen.map((pakbon) => ({
                ...pakbon,
                viewUrl: `/api/pakbonnen/${pakbon.id}`,
            })),
            customers,
            pakbonnen: pakbonnen.map((row) => ({
                id: row.id,
                originalName: row.originalName,
                filename: row.filename,
                createdAt: row.createdAt,
                project: row.project || "",
                customerId: row.customerId,
                customerName: row.customer?.name ?? null,
                artikelCount: row._count.stockItems,
                viewUrl: `/api/pakbonnen/${row.id}`,
            })),
        });
    } catch (error) {
        console.error("PAKBONNEN LIST ERROR", error);
        const workorders = await prisma.workorder.findMany({
            where: { NOT: { status: { in: ["gefactureerd"] } } },
            orderBy: [{ plannedDate: "asc" }, { number: "desc" }],
            take: 250,
            select: workorderSelect,
        });
        return NextResponse.json({
            workorders,
            teKoppelen: [],
            customers: [],
            pakbonnen: [],
        });
    }
}

export async function POST(request: NextRequest) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);

    if (!guard.ok) {
        return guard.response;
    }

    if (!isNasConfigured()) {
        return NextResponse.json(
            {
                error:
                    "NAS is niet ingesteld. Pakbonnen horen op de NAS, niet in Supabase.",
            },
            { status: 503 }
        );
    }

    try {
        await ensurePakbonTables();
        const form = await request.formData();
        const file = form.get("file");
        const customerIdRaw = form.get("customerId");
        const customerId =
            typeof customerIdRaw === "string" ? customerIdRaw.trim() : "";
        const projectRaw = form.get("project");
        const project =
            typeof projectRaw === "string" ? projectRaw.trim() : "";
        const idsRaw = form.getAll("workorderIds").flatMap((value) =>
            typeof value === "string"
                ? value.split(",").map((part) => part.trim()).filter(Boolean)
                : []
        );

        if (!(file instanceof File) || file.size === 0) {
            return NextResponse.json(
                { error: "Geen pakbon ontvangen" },
                { status: 400 }
            );
        }

        if (!customerId) {
            return NextResponse.json(
                { error: "Kies eerst een opdrachtgever" },
                { status: 400 }
            );
        }

        const customer = await prisma.customer.findUnique({
            where: { id: customerId },
            select: { id: true, name: true },
        });
        if (!customer) {
            return NextResponse.json(
                { error: "Opdrachtgever niet gevonden" },
                { status: 404 }
            );
        }

        const workorderIds = [...new Set(idsRaw)];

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
            if (found.some((row) => row.customerId && row.customerId !== customerId)) {
                return NextResponse.json(
                    { error: "Een klus hoort bij een andere opdrachtgever" },
                    { status: 400 }
                );
            }
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const url = await uploadPakbonToNas(
            customer.name || "gedeeld",
            file.name,
            buffer,
            file.type || contentTypeForFilename(file.name)
        );

        const pakbon = await createPakbonForCustomer(
            customerId,
            {
                url,
                originalName: file.name,
                filename: file.name,
                contentType: file.type || contentTypeForFilename(file.name),
                project,
            },
            workorderIds
        );

        let scan;
        try {
            scan = await applyPakbonScanToStock({
                pakbonId: pakbon.id,
                customerId,
                userId: guard.user.id,
                buffer,
                contentType: file.type || contentTypeForFilename(file.name),
                filename: file.name,
            });
        } catch (error) {
            console.error("PAKBONNEN SCAN ERROR", error);
            scan = {
                added: 0,
                skipped: 0,
                found: 0,
                projectHint: "",
                items: [],
                warning:
                    "Pakbon is opgeslagen. Scannen lukte niet; voeg de artikelen handmatig toe.",
            };
        }

        return NextResponse.json({
            success: true,
            url,
            pakbonId: pakbon.id,
            customerId,
            workorderIds,
            count: workorderIds.length,
            scan,
        });
    } catch (error) {
        console.error("PAKBONNEN UPLOAD ERROR", error);

        return NextResponse.json(
            { error: "Pakbon uploaden mislukt" },
            { status: 500 }
        );
    }
}
