ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "stockCountedAt" TIMESTAMP(3);

UPDATE "Customer" c
SET "stockCountedAt" = s.max_counted
FROM (
    SELECT "customerId", MAX("countedAt") AS max_counted
    FROM "CustomerStockItem"
    WHERE "countedAt" IS NOT NULL
    GROUP BY "customerId"
) s
WHERE c.id = s."customerId"
  AND c."stockCountedAt" IS NULL;
