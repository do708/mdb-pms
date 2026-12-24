CREATE TABLE IF NOT EXISTS "VacationCarryover" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "days" DOUBLE PRECISION NOT NULL,
    "setById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VacationCarryover_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VacationCarryover_userId_year_key"
ON "VacationCarryover"("userId", "year");

CREATE INDEX IF NOT EXISTS "VacationCarryover_year_idx"
ON "VacationCarryover"("year");

DO $$
BEGIN
    ALTER TABLE "VacationCarryover"
    ADD CONSTRAINT "VacationCarryover_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
