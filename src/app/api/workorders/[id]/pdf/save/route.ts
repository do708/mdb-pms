import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { customerName } from "@/lib/workorderCustomer";
import { generateWorkorderPdf } from "@/lib/pdf/workorder";
import { sendWorkorderMail } from "@/lib/mail/sendWorkorderMail";
import { requireWorkorderAccess } from "@/lib/auth/guard";
import { replaceGeneratedWorkorderPdf } from "@/lib/documents/werkbonPdfStorage";
import { werkbonPdfBestandsnaam } from "@/lib/pdf/workorderPdfFilename";

export async function POST(
    _request: NextRequest,
    context: {
        params: Promise<{
            id: string;
        }>;
    }
) {
    try {
        const { id } = await context.params;
        const guard = await requireWorkorderAccess(id);

        if (!guard.ok) {
            return guard.response;
        }

        const workorder = await prisma.workorder.findUnique({
            where: { id },
            include: {
                customer: true,
                project: {
                    include: {
                        customer: true,
                    },
                },
                hours: true,
                hardware: true,
                photos: true,
                signature: true,
            },
        });

        if (!workorder) {
            return NextResponse.json(
                { error: "Opdracht niet gevonden" },
                { status: 404 }
            );
        }

        const pdf = await generateWorkorderPdf(workorder);
        const filename = werkbonPdfBestandsnaam({
            number: workorder.number,
            customerName: customerName(workorder),
            locationTitle: workorder.title,
            date:
                workorder.workDate
                ?? workorder.plannedDate
                ?? workorder.createdAt,
        });

        const document = await replaceGeneratedWorkorderPdf({
            workorderId: id,
            workorderNumber: workorder.number,
            displayName: filename,
            buffer: Buffer.from(pdf),
        });

        await sendWorkorderMail({
            pdf: Buffer.from(pdf),
            filename,
            workorderNumber: workorder.number,
            customer: customerName(workorder),
            project: workorder.project?.name ?? customerName(workorder),
        });

        return NextResponse.json({
            success: true,
            document,
        });
    } catch (error) {
        console.error("PDF SAVE ERROR", error);

        return NextResponse.json(
            { error: "Opdracht verzenden mislukt" },
            { status: 500 }
        );
    }
}
