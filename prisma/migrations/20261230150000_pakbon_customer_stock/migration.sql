-- Pakbon koppelen aan opdrachtgever; voorraadregels kunnen naar de pakbon wijzen.

ALTER TABLE "Pakbon" ADD COLUMN IF NOT EXISTS "customerId" TEXT;

CREATE INDEX IF NOT EXISTS "Pakbon_customerId_idx" ON "Pakbon"("customerId");

DO $$
BEGIN
    ALTER TABLE "Pakbon"
        ADD CONSTRAINT "Pakbon_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "CustomerStockItem" ADD COLUMN IF NOT EXISTS "pakbonId" TEXT;

CREATE INDEX IF NOT EXISTS "CustomerStockItem_pakbonId_idx" ON "CustomerStockItem"("pakbonId");

DO $$
BEGIN
    ALTER TABLE "CustomerStockItem"
        ADD CONSTRAINT "CustomerStockItem_pakbonId_fkey"
        FOREIGN KEY ("pakbonId") REFERENCES "Pakbon"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
