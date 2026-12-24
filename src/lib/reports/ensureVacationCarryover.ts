import { prisma } from "@/lib/prisma";

let klaar = false;

export async function ensureVacationCarryoverTable(): Promise<void> {
    if (klaar) return;
    try {
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "VacationCarryover" (
                "id" TEXT NOT NULL,
                "userId" TEXT NOT NULL,
                "year" INTEGER NOT NULL,
                "days" DOUBLE PRECISION NOT NULL,
                "setById" TEXT,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "VacationCarryover_pkey" PRIMARY KEY ("id")
            )
        `);
        await prisma.$executeRawUnsafe(`
            CREATE UNIQUE INDEX IF NOT EXISTS "VacationCarryover_userId_year_key"
            ON "VacationCarryover"("userId", "year")
        `);
        await prisma.$executeRawUnsafe(`
            CREATE INDEX IF NOT EXISTS "VacationCarryover_year_idx"
            ON "VacationCarryover"("year")
        `);
        klaar = true;
    } catch (error) {
        console.error("ENSURE VACATION CARRYOVER", error);
    }
}
