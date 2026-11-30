ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "kenteken" TEXT;

UPDATE "User" SET "kenteken" = 'VKB-01-K'
WHERE ("kenteken" IS NULL OR "kenteken" = '')
  AND lower(coalesce("name", '')) LIKE 'michel%';

UPDATE "User" SET "kenteken" = 'L-952-LH'
WHERE ("kenteken" IS NULL OR "kenteken" = '')
  AND lower(coalesce("name", '')) LIKE 'loes%';

UPDATE "User" SET "kenteken" = 'V-96-HBN'
WHERE ("kenteken" IS NULL OR "kenteken" = '')
  AND lower(coalesce("name", '')) LIKE 'jordy%';

UPDATE "User" SET "kenteken" = 'VNJ-18-K'
WHERE ("kenteken" IS NULL OR "kenteken" = '')
  AND lower(coalesce("name", '')) LIKE 'terice%';

UPDATE "User" SET "kenteken" = 'VVK-34-P'
WHERE ("kenteken" IS NULL OR "kenteken" = '')
  AND lower(coalesce("name", '')) LIKE 'dominic%';

UPDATE "User" SET "kenteken" = 'V-76-KVZ'
WHERE ("kenteken" IS NULL OR "kenteken" = '')
  AND lower(coalesce("name", '')) LIKE 'johan%';
