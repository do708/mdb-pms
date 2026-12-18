-- Stagedagen (ma–vr) voor stagiairs
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "stagiaireDays" TEXT;
