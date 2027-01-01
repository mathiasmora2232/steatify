-- AlterTable
ALTER TABLE "steam_games" ADD COLUMN     "newsCheckedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "user_games" ADD COLUMN     "trackUpdates" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "updatesTrackedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "steam_game_news" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "gid" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "author" TEXT,
    "feedName" TEXT,
    "feedLabel" TEXT,
    "summary" TEXT,
    "isUpdate" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "steam_game_news_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "steam_game_news_gid_key" ON "steam_game_news"("gid");

-- CreateIndex
CREATE INDEX "steam_game_news_gameId_publishedAt_idx" ON "steam_game_news"("gameId", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "steam_game_news_publishedAt_idx" ON "steam_game_news"("publishedAt" DESC);

-- AddForeignKey
ALTER TABLE "steam_game_news" ADD CONSTRAINT "steam_game_news_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "steam_games"("id") ON DELETE CASCADE ON UPDATE CASCADE;
