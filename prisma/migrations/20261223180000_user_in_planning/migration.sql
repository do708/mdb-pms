ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "inPlanning" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User" SET "inPlanning" = true WHERE "role" = 'engineer';

UPDATE "User"
SET "role" = 'admin',
    "inPlanning" = true,
    "staffKind" = 'monteur'
WHERE lower("email") IN (
    'dominic@mdb-networks.nl',
    'michel@mdb-networks.nl'
);
