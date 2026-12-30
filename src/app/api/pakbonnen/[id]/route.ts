import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { ensurePakbonTables } from "@/lib/prismaEnsure";
import {
    linkPakbonToWorkorders,
    pakbonUrlFromFormData,
} from "@/lib/documents/attachPakbon";
import { deletePakbonFromNas } from "@/lib/documents/pakbonStorage";
import { servePakbonFile } from "@/lib/documents/servePakbon";
import {
    applyConfirmedPakbonItems,
    normalizePakbonItems,
    previewStoredPakbon,
} from "@/lib/pakbon/scanPakbon";
import { VOORRAAD_EDIT_ROLES } from "@/lib/voorraad/roles";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);

    if (!guard.ok) {
        return guard.response;
    }

    try {
        await ensurePakbonTables();
        const { id } = await context.params;
        const pakbon = await prisma.pakbon.findUnique({
            where: { id },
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
        console.error("PAKBON GET", error);
        return NextResponse.json(
            { error: "Pakbon ophalen mislukt" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireApiRole([...VOORRAAD_EDIT_ROLES]);

    if (!guard.ok) {
        return guard.response;
    }

    try {
        await ensurePakbonTables();
        const { id } = await context.params;
        const pakbon = await prisma.pakbon.findUnique({
            where: { id },
            select: {
                id: true,
                url: true,
                workorders: { select: { workorderId: true } },
            },
        });
        if (!pakbon) {
            return NextResponse.json(
                { error: "Pakbon niet gevonden" },
                { status: 404 }
            );
        }

        await deletePakbonFromNas(pakbon.url);

        for (const link of pakbon.workorders) {
            const workorder = await prisma.workorder.findUnique({
                where: { id: link.workorderId },
                select: { formData: true },
            });
            if (!workorder) continue;
            if (pakbonUrlFromFormData(workorder.formData) !== pakbon.url) {
                continue;
            }
            const formData =
                workorder.formData
                && typeof workorder.formData === "object"
                && !Array.isArray(workorder.formData)
                    ? { ...(workorder.formData as Record<string, unknown>) }
                    : {};
            const klaarzet =
                formData.klaarzetMateriaal
                && typeof formData.klaarzetMateriaal === "object"
                && !Array.isArray(formData.klaarzetMateriaal)
                    ? {
                          ...(formData.klaarzetMateriaal as Record<
                              string,
                              unknown
                          >),
                      }
                    : {};
            klaarzet.pakbonUrl = "";
            formData.klaarzetMateriaal = klaarzet;
            await prisma.workorder.update({
                where: { id: link.workorderId },
                data: { formData: JSON.parse(JSON.stringify(formData)) },
            });
        }

        await prisma.pakbon.delete({ where: { id } });

        return NextResponse.json({ success: true, pakbonId: id });
    } catch (error) {
        console.error("PAKBON DELETE", error);
        return NextResponse.json(
            { error: "Pakbon verwijderen mislukt. Het bestand staat mogelijk nog op de NAS." },
            { status: 500 }
        );
    }
}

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
            project?: unknown;
            scan?: unknown;
            apply?: unknown;
            items?: unknown;
        };
        const idsRaw = Array.isArray(body.workorderIds)
            ? body.workorderIds.filter((value): value is string =>
                  typeof value === "string" && value.trim().length > 0
              )
            : [];
        const workorderIds = [...new Set(idsRaw)];
        const customerId =
            typeof body.customerId === "string" ? body.customerId.trim() : "";
        const project =
            typeof body.project === "string" ? body.project.trim() : "";
        const scan = body.scan === true;
        const apply = body.apply === true;

        if (!customerId && workorderIds.length === 0 && !project && !scan && !apply) {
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
                data: {
                    customerId,
                    ...(project ? { project } : {}),
                },
            });
            nextCustomerId = customerId;
        } else if (project) {
            await prisma.pakbon.update({
                where: { id },
                data: { project },
            });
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

        let scanResult = null;
        if (apply && nextCustomerId) {
            try {
                scanResult = await applyConfirmedPakbonItems({
                    pakbonId: id,
                    customerId: nextCustomerId,
                    userId: guard.user.id,
                    items: normalizePakbonItems(body.items),
                });
            } catch (error) {
                console.error("PAKBON TOEVOEGEN", error);
                scanResult = {
                    added: 0,
                    skipped: 0,
                    found: 0,
                    projectHint: "",
                    items: [],
                    warning:
                        "Artikelen toevoegen mislukt. Probeer het opnieuw of voeg ze handmatig toe.",
                };
            }
        } else if (scan && nextCustomerId) {
            try {
                scanResult = await previewStoredPakbon({
                    pakbonId: id,
                    customerId: nextCustomerId,
                });
            } catch (error) {
                console.error("PAKBON KOPPELEN SCAN", error);
                scanResult = {
                    added: 0,
                    skipped: 0,
                    found: 0,
                    projectHint: "",
                    items: [],
                    warning:
                        "Pakbon is gekoppeld. Scannen lukte niet; voeg de artikelen handmatig toe.",
                };
            }
        }

        return NextResponse.json({
            success: true,
            pakbonId: id,
            customerId: nextCustomerId,
            workorderIds,
            count: workorderIds.length,
            scan: scanResult,
        });
    } catch (error) {
        console.error("PAKBON KOPPELEN ERROR", error);

        return NextResponse.json(
            { error: "Pakbon koppelen mislukt" },
            { status: 500 }
        );
    }
}
