CREATE TABLE IF NOT EXISTS "CustomerStockItem" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerStockItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CustomerStockMovement" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "quantityAfter" INTEGER NOT NULL,
    "destination" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerStockMovement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CustomerStockItem_customerId_idx" ON "CustomerStockItem"("customerId");
CREATE INDEX IF NOT EXISTS "CustomerStockMovement_itemId_idx" ON "CustomerStockMovement"("itemId");
CREATE INDEX IF NOT EXISTS "CustomerStockMovement_createdAt_idx" ON "CustomerStockMovement"("createdAt");

DO $$
BEGIN
    ALTER TABLE "CustomerStockItem"
        ADD CONSTRAINT "CustomerStockItem_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE "CustomerStockMovement"
        ADD CONSTRAINT "CustomerStockMovement_itemId_fkey"
        FOREIGN KEY ("itemId") REFERENCES "CustomerStockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE "CustomerStockMovement"
        ADD CONSTRAINT "CustomerStockMovement_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
