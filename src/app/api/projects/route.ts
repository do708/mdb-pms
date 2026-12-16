import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth/guard";
import { requireApiUser } from "@/lib/auth/guard";
import { projectSummaries } from "@/lib/projects/serialize";
import { ensureProjectUrenTravelColumns } from "@/lib/prismaEnsure";
import { amsterdamCalendarYear } from "@/lib/datetime/amsterdam";

function generateProjectNumber() {
    const year = amsterdamCalendarYear();

    const random = Math.floor(Math.random() * 9000) + 1000;

    return `PR-${year}-${random}`;
}

export async function GET() {
    try {
        const guard = await requireApiUser();

        if (!guard.ok) {
            return guard.response;
        }

        await ensureProjectUrenTravelColumns();

        const engineerFilter =
            guard.user.role === "engineer"
                ? {
                      status: {
                          in: ["actief", "new"],
                      },
                  }
                : {};

        const projects = await projectSummaries(engineerFilter, {
            forEngineer: guard.user.role === "engineer",
        });

        return NextResponse.json(projects);
    } catch (error) {
        console.error("PROJECTS GET ERROR", error);
        const code =
            error && typeof error === "object" && "code" in error
                ? String((error as { code: unknown }).code)
                : undefined;

        return NextResponse.json(
            {
                error:
                    code === "P2022"
                        ? "Database-schema mist kolommen. Draai npm run db:migrate tegen Production."
                        : "Projecten ophalen mislukt",
                code: code ?? "PROJECTS_ERROR",
            },
            {
                status: 500,
            }
        );
    }
}

export async function POST(request: Request) {
    try {
        const guard = await requireApiRole(["admin", "office"]);

        if (!guard.ok) {
            return guard.response;
        }

        await ensureProjectUrenTravelColumns();

        const body = await request.json();

        if (!body.name || !body.customerId) {
            return NextResponse.json(
                { error: "Naam en opdrachtgever zijn verplicht" },
                { status: 400 }
            );
        }

        const project = await prisma.project.create({
            data: {
                number: generateProjectNumber(),
                name: body.name,
                location: body.location || null,
                plaats: body.plaats || null,
                customerId: body.customerId,
                geoffreerdeUren:
                    body.billingType === "uren"
                        ? null
                        : body.geoffreerdeUren != null &&
                            body.geoffreerdeUren !== ""
                          ? body.geoffreerdeUren
                          : null,
                geoffreerdBedrag:
                    body.billingType === "uren"
                        ? null
                        : body.geoffreerdBedrag != null &&
                            body.geoffreerdBedrag !== ""
                          ? body.geoffreerdBedrag
                          : null,
                billingType:
                    body.billingType === "uren" ? "uren" : "offerte",
                status: body.status ?? "actief",
            },
            include: {
                customer: true,
            },
        });

        return NextResponse.json(project, {
            status: 201,
        });
    } catch (error) {
        console.error("PROJECT CREATE ERROR", error);

        return NextResponse.json(
            {
                error: "Project aanmaken mislukt",
            },
            {
                status: 500,
            }
        );
    }
}
