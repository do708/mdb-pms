-- Project of opmerking bij een pakbon, zichtbaar op de voorraadlijst.

ALTER TABLE "Pakbon" ADD COLUMN IF NOT EXISTS "project" TEXT;
