-- AlterTable
ALTER TABLE "BallEvent" ADD COLUMN     "battingTeamId" TEXT,
ADD COLUMN     "bowlingTeamId" TEXT,
ADD COLUMN     "dismissedBatterId" TEXT,
ADD COLUMN     "nonStrikerId" TEXT;

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "currentInnings" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "firstBattingTeamId" TEXT,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "targetRuns" INTEGER,
ADD COLUMN     "winnerTeamId" TEXT;

-- AlterTable
ALTER TABLE "MatchSquad" ADD COLUMN     "battingOrder" INTEGER;

-- AlterTable
ALTER TABLE "MatchTeam" ADD COLUMN     "battingOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "guestMatchId" TEXT;

-- AlterTable
ALTER TABLE "PlayerSummaryOverride" ADD COLUMN     "catches" INTEGER,
ADD COLUMN     "isOut" BOOLEAN,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "oversBalls" INTEGER,
ADD COLUMN     "runOuts" INTEGER,
ADD COLUMN     "stumpings" INTEGER,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "BallEvent_matchId_sequence_idx" ON "BallEvent"("matchId", "sequence");

-- CreateIndex
CREATE INDEX "Match_deletedAt_status_matchDate_idx" ON "Match"("deletedAt", "status", "matchDate");

-- CreateIndex
CREATE INDEX "Player_isGuest_guestMatchId_idx" ON "Player"("isGuest", "guestMatchId");

-- AddForeignKey
ALTER TABLE "BallEvent" ADD CONSTRAINT "BallEvent_nonStrikerId_fkey" FOREIGN KEY ("nonStrikerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BallEvent" ADD CONSTRAINT "BallEvent_dismissedBatterId_fkey" FOREIGN KEY ("dismissedBatterId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;
