ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "weekUren" DOUBLE PRECISION NOT NULL DEFAULT 40;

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
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SickLeave_pkey" PRIMARY KEY ("id")
);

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
);

CREATE INDEX IF NOT EXISTS "SickLeave_userId_firstDay_idx" ON "SickLeave"("userId", "firstDay");
CREATE INDEX IF NOT EXISTS "SickLeave_status_idx" ON "SickLeave"("status");
CREATE INDEX IF NOT EXISTS "SickLeaveHistory_sickLeaveId_idx" ON "SickLeaveHistory"("sickLeaveId");

DO $$
BEGIN
    ALTER TABLE "SickLeave"
        ADD CONSTRAINT "SickLeave_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE "SickLeave"
        ADD CONSTRAINT "SickLeave_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE "SickLeaveHistory"
        ADD CONSTRAINT "SickLeaveHistory_sickLeaveId_fkey"
        FOREIGN KEY ("sickLeaveId") REFERENCES "SickLeave"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE "SickLeaveHistory"
        ADD CONSTRAINT "SickLeaveHistory_changedById_fkey"
        FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
