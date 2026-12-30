import { prisma } from "@/lib/prisma";

let klaar = false;

export async function ensureCustomerStockTables(): Promise<void> {
    if (klaar) return;
    try {
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "CustomerStockItem" (
                "id" TEXT NOT NULL,
                "customerId" TEXT NOT NULL,
                "name" TEXT NOT NULL,
                "quantity" INTEGER NOT NULL DEFAULT 0,
                "sortOrder" INTEGER NOT NULL DEFAULT 0,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "CustomerStockItem_pkey" PRIMARY KEY ("id")
            )
        `);
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "CustomerStockMovement" (
                "id" TEXT NOT NULL,
                "itemId" TEXT NOT NULL,
                "delta" INTEGER NOT NULL,
                "quantityAfter" INTEGER NOT NULL,
                "destination" TEXT,
                "createdById" TEXT,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "CustomerStockMovement_pkey" PRIMARY KEY ("id")
            )
        `);
        await prisma.$executeRawUnsafe(
            `CREATE INDEX IF NOT EXISTS "CustomerStockItem_customerId_idx" ON "CustomerStockItem"("customerId")`
        );
        await prisma.$executeRawUnsafe(
            `CREATE INDEX IF NOT EXISTS "CustomerStockMovement_itemId_idx" ON "CustomerStockMovement"("itemId")`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "brand" TEXT`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "type" TEXT`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "serialNumber" TEXT`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "description" TEXT`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "articleCode" TEXT`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "countedAt" TIMESTAMP(3)`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "stockCountedAt" TIMESTAMP(3)`
        );
        await prisma.$executeRawUnsafe(
            `ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "pakbonId" TEXT`
        );
        await prisma.$executeRawUnsafe(
            `CREATE INDEX IF NOT EXISTS "CustomerStockItem_pakbonId_idx" ON "CustomerStockItem"("pakbonId")`
        );
        klaar = true;
    } catch (error) {
        console.error("ENSURE CUSTOMER STOCK", error);
    }
}
