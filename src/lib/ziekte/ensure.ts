import { prisma } from "@/lib/prisma";

let klaar = false;

export async function ensureSickLeaveTables(): Promise<void> {
    if (klaar) return;
    try {
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "weekUren" DOUBLE PRECISION NOT NULL DEFAULT 40`
        );
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "SickLeave" (
                "id" TEXT NOT NULL,
                "userId" TEXT NOT NULL,
                "firstDay" TIMESTAMP(3) NOT NULL,
                "startTime" TEXT NOT NULL DEFAULT '08:00',
                "scope" TEXT NOT NULL DEFAULT 'volledig',
                "hours" DOUBLE PRECISION,
                "expectedEnd" TIMESTAMP(3),
                "recoveredAt" TIMESTAMP(3),
                "recoveredTime" TEXT,
                "status" TEXT NOT NULL DEFAULT 'ziek',
                "createdById" TEXT NOT NULL,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "SickLeave_pkey" PRIMARY KEY ("id")
            )
        `);
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "SickLeaveHistory" (
                "id" TEXT NOT NULL,
                "sickLeaveId" TEXT NOT NULL,
                "changedById" TEXT NOT NULL,
                "action" TEXT NOT NULL,
                "field" TEXT,
                "oldValue" TEXT,
                "newValue" TEXT,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "SickLeaveHistory_pkey" PRIMARY KEY ("id")
            )
        `);
        klaar = true;
    } catch (error) {
        console.error("ENSURE SICK LEAVE", error);
    }
}
