-- AlterTable
ALTER TABLE "BallEvent"
  ADD COLUMN IF NOT EXISTS "fieldingEvent" TEXT,
  ADD COLUMN IF NOT EXISTS "commentary" TEXT;

-- AlterTable
ALTER TABLE "PlayerSummaryOverride"
  ADD COLUMN IF NOT EXISTS "misfields" INTEGER,
  ADD COLUMN IF NOT EXISTS "catchDrops" INTEGER;
