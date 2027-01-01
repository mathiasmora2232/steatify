-- AlterTable
ALTER TABLE "steam_games" ADD COLUMN     "achievementsCheckedAt" TIMESTAMP(3),
ADD COLUMN     "totalAchievements" INTEGER;

-- AlterTable
ALTER TABLE "user_games" ADD COLUMN     "achievementsPct" INTEGER,
ADD COLUMN     "achievementsUnlocked" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "steam_achievements" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "apiName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "iconUrl" TEXT,
    "iconGrayUrl" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "globalPct" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "steam_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_steam_achievements" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "achieved" BOOLEAN NOT NULL DEFAULT false,
    "unlockedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_steam_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "steam_achievements_gameId_idx" ON "steam_achievements"("gameId");

-- CreateIndex
CREATE UNIQUE INDEX "steam_achievements_gameId_apiName_key" ON "steam_achievements"("gameId", "apiName");

-- CreateIndex
CREATE INDEX "user_steam_achievements_userId_unlockedAt_idx" ON "user_steam_achievements"("userId", "unlockedAt" DESC);

-- CreateIndex
CREATE INDEX "user_steam_achievements_userId_achieved_idx" ON "user_steam_achievements"("userId", "achieved");

-- CreateIndex
CREATE UNIQUE INDEX "user_steam_achievements_userId_achievementId_key" ON "user_steam_achievements"("userId", "achievementId");

-- AddForeignKey
ALTER TABLE "steam_achievements" ADD CONSTRAINT "steam_achievements_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "steam_games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_steam_achievements" ADD CONSTRAINT "user_steam_achievements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_steam_achievements" ADD CONSTRAINT "user_steam_achievements_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "steam_achievements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
