import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SteamApiService } from './steam-api.service';

const RECENT_STALE_MS = 6 * 3_600_000; // 6h for recently played / tracked
const NORMAL_STALE_MS = 24 * 3_600_000; // 24h for older games
const REQUEST_GAP_MS = 200;

@Injectable()
export class SteamAchievementsService {
  private readonly logger = new Logger(SteamAchievementsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly api: SteamApiService,
  ) {}

  /**
   * Fetch schema, global rarity and player unlock history for a single owned game.
   * Uses batched SQL upserts so even games with 1,000+ achievements finish in
   * a couple of queries instead of thousands of round-trips.
   */
  private async refreshGame(
    userId: string,
    steamId: string,
    userGameId: string,
    gameId: string,
    appId: number,
  ): Promise<{ unlocked: number; total: number; rateLimited: boolean; skipped: boolean }> {
    const [schemaRes, playerRes, globalPct] = await Promise.all([
      this.api.getGameSchema(appId),
      this.api.getPlayerAchievements(steamId, appId),
      this.api.getGlobalAchievementPercentages(appId),
    ]);

    if (schemaRes.rateLimited || playerRes.rateLimited) {
      return { unlocked: 0, total: 0, rateLimited: true, skipped: true };
    }
    if (playerRes.failed) {
      return { unlocked: 0, total: 0, rateLimited: false, skipped: true };
    }

    const now = new Date();
    const schemaByName = new Map(schemaRes.achievements.map((s) => [s.name, s]));
    const allApiNames = new Set<string>();
    for (const s of schemaRes.achievements) if (s.name) allApiNames.add(s.name);
    for (const p of playerRes.items) if (p.apiname) allApiNames.add(p.apiname);

    if (allApiNames.size === 0 || (playerRes.noStats && schemaRes.achievements.length === 0)) {
      await Promise.all([
        this.prisma.steamGame.update({
          where: { id: gameId },
          data: { achievementsCheckedAt: now, totalAchievements: 0 },
        }),
        this.prisma.userGame.update({
          where: { id: userGameId },
          data: { achievementsUnlocked: 0, achievementsPct: null },
        }),
      ]);
      return { unlocked: 0, total: 0, rateLimited: false, skipped: false };
    }

    const playerByName = new Map(playerRes.items.map((p) => [p.apiname, p]));
    const catalogRows = [...allApiNames].map((apiName) => {
      const s = schemaByName.get(apiName);
      const p = playerByName.get(apiName);
      return {
        id: randomUUID(),
        gameId,
        apiName,
        name: s?.displayName?.trim() || p?.name?.trim() || apiName,
        description: s?.description?.trim() || p?.description?.trim() || null,
        iconUrl: s?.icon || null,
        iconGrayUrl: s?.icongray || null,
        hidden: Boolean(s?.hidden),
        globalPct: globalPct.get(apiName) ?? null,
      };
    });

    // Bulk upsert global achievement catalog in chunks.
    const CHUNK = 250;
    for (let i = 0; i < catalogRows.length; i += CHUNK) {
      const slice = catalogRows.slice(i, i + CHUNK);
      const values = slice.map(
        (r) =>
          Prisma.sql`(${r.id}, ${r.gameId}, ${r.apiName}, ${r.name}, ${r.description}, ${r.iconUrl}, ${r.iconGrayUrl}, ${r.hidden}, ${r.globalPct}, ${now}, ${now})`,
      );
      await this.prisma.$executeRaw`
        INSERT INTO "steam_achievements"
          ("id", "gameId", "apiName", "name", "description", "iconUrl", "iconGrayUrl", "hidden", "globalPct", "createdAt", "updatedAt")
        VALUES ${Prisma.join(values)}
        ON CONFLICT ("gameId", "apiName") DO UPDATE SET
          "name" = EXCLUDED."name",
          "description" = COALESCE(EXCLUDED."description", "steam_achievements"."description"),
          "iconUrl" = COALESCE(EXCLUDED."iconUrl", "steam_achievements"."iconUrl"),
          "iconGrayUrl" = COALESCE(EXCLUDED."iconGrayUrl", "steam_achievements"."iconGrayUrl"),
          "hidden" = EXCLUDED."hidden",
          "globalPct" = COALESCE(EXCLUDED."globalPct", "steam_achievements"."globalPct"),
          "updatedAt" = EXCLUDED."updatedAt"
      `;
    }

    const stored = await this.prisma.steamAchievement.findMany({
      where: { gameId },
      select: { id: true, apiName: true },
    });
    const idByApi = new Map(stored.map((s) => [s.apiName, s.id]));

    let unlocked = 0;
    const userRows: Array<{ id: string; achievementId: string; achieved: boolean; unlockedAt: Date | null }> = [];
    for (const p of playerRes.items) {
      const achievementId = idByApi.get(p.apiname);
      if (!achievementId) continue;
      const achieved = p.achieved === 1;
      if (achieved) unlocked += 1;
      const unlockedAt = achieved && p.unlocktime > 0 ? new Date(p.unlocktime * 1000) : null;
      userRows.push({ id: randomUUID(), achievementId, achieved, unlockedAt });
    }

    for (let i = 0; i < userRows.length; i += CHUNK) {
      const slice = userRows.slice(i, i + CHUNK);
      const values = slice.map(
        (r) => Prisma.sql`(${r.id}, ${userId}, ${r.achievementId}, ${r.achieved}, ${r.unlockedAt}, ${now})`,
      );
      await this.prisma.$executeRaw`
        INSERT INTO "user_steam_achievements"
          ("id", "userId", "achievementId", "achieved", "unlockedAt", "updatedAt")
        VALUES ${Prisma.join(values)}
        ON CONFLICT ("userId", "achievementId") DO UPDATE SET
          "achieved" = EXCLUDED."achieved",
          "unlockedAt" = COALESCE("user_steam_achievements"."unlockedAt", EXCLUDED."unlockedAt"),
          "updatedAt" = EXCLUDED."updatedAt"
      `;
    }

    const total = stored.length;
    const pct = total > 0 ? Math.min(100, Math.round((unlocked / total) * 100)) : null;

    await Promise.all([
      this.prisma.steamGame.update({
        where: { id: gameId },
        data: { achievementsCheckedAt: now, totalAchievements: total },
      }),
      this.prisma.userGame.update({
        where: { id: userGameId },
        data: { achievementsUnlocked: unlocked, achievementsPct: pct },
      }),
    ]);

    return { unlocked, total, rateLimited: false, skipped: false };
  }

  /**
   * Sync Steam achievements for a user's prioritized played games (or a single appId).
   */
  async syncForUser(
    userId: string,
    opts?: { appId?: number; limit?: number; force?: boolean },
  ): Promise<{ checked: number; unlockedTotal: number; gamesWithAchievements: number; rateLimited: boolean }> {
    const account = await this.prisma.steamAccount.findUnique({ where: { userId }, select: { steamId: true } });
    if (!account) throw new BadRequestException('No hay cuenta de Steam vinculada.');

    const now = Date.now();
    let targets: Array<{
      id: string;
      playtime2Weeks: number;
      trackUpdates: boolean;
      game: { id: string; appId: number; achievementsCheckedAt: Date | null };
    }>;

    if (opts?.appId != null) {
      const ug = await this.prisma.userGame.findFirst({
        where: { userId, game: { appId: opts.appId } },
        select: {
          id: true,
          playtime2Weeks: true,
          trackUpdates: true,
          game: { select: { id: true, appId: true, achievementsCheckedAt: true } },
        },
      });
      if (!ug) throw new NotFoundException('No tienes ese juego.');
      targets = [ug];
    } else {
      const limit = Math.min(40, Math.max(1, opts?.limit ?? 15));
      const all = await this.prisma.userGame.findMany({
        where: { userId, playtimeForever: { gt: 0 } },
        orderBy: [
          { playtime2Weeks: 'desc' },
          { trackUpdates: 'desc' },
          { lastPlayedAt: { sort: 'desc', nulls: 'last' } },
          { playtimeForever: 'desc' },
        ],
        select: {
          id: true,
          playtime2Weeks: true,
          trackUpdates: true,
          game: { select: { id: true, appId: true, achievementsCheckedAt: true } },
        },
        take: limit * 4,
      });

      targets = all
        .filter((ug) => {
          if (opts?.force) return true;
          if (!ug.game.achievementsCheckedAt) return true;
          const staleMs = ug.playtime2Weeks > 0 || ug.trackUpdates ? RECENT_STALE_MS : NORMAL_STALE_MS;
          return now - ug.game.achievementsCheckedAt.getTime() >= staleMs;
        })
        .slice(0, limit);
    }

    let checked = 0;
    let unlockedTotal = 0;
    let gamesWithAchievements = 0;
    let rateLimited = false;

    for (const t of targets) {
      const res = await this.refreshGame(userId, account.steamId, t.id, t.game.id, t.game.appId);
      if (res.rateLimited) {
        rateLimited = true;
        break;
      }
      if (!res.skipped) {
        checked += 1;
        unlockedTotal += res.unlocked;
        if (res.total > 0) gamesWithAchievements += 1;
      }
      if (targets.length > 1) {
        await new Promise((r) => setTimeout(r, REQUEST_GAP_MS));
      }
    }

    if (checked > 0) {
      this.logger.debug(`Steam achievements sync ${userId}: ${checked} games checked`);
    }
    return { checked, unlockedTotal, gamesWithAchievements, rateLimited };
  }

  /** Achievement list & unlock history for a single owned game. */
  async gameAchievements(userId: string, appId: number, opts?: { refresh?: boolean }) {
    const [account, ug] = await Promise.all([
      this.prisma.steamAccount.findUnique({ where: { userId }, select: { steamId: true } }),
      this.prisma.userGame.findFirst({ where: { userId, game: { appId } }, include: { game: true } }),
    ]);
    if (!ug) throw new NotFoundException('No tienes ese juego.');

    const stale =
      !ug.game.achievementsCheckedAt || Date.now() - ug.game.achievementsCheckedAt.getTime() >= RECENT_STALE_MS;

    if (account && (opts?.refresh || stale)) {
      await this.refreshGame(userId, account.steamId, ug.id, ug.game.id, appId).catch((e) =>
        this.logger.warn(`game achievements refresh failed for ${appId}: ${e instanceof Error ? e.message : e}`),
      );
    }

    const [gameMeta, userGameMeta, definitions, userRows] = await Promise.all([
      this.prisma.steamGame.findUnique({
        where: { id: ug.gameId },
        select: { achievementsCheckedAt: true, totalAchievements: true },
      }),
      this.prisma.userGame.findUnique({
        where: { id: ug.id },
        select: { achievementsUnlocked: true, achievementsPct: true },
      }),
      this.prisma.steamAchievement.findMany({ where: { gameId: ug.gameId } }),
      this.prisma.userSteamAchievement.findMany({
        where: { userId, achievement: { gameId: ug.gameId } },
      }),
    ]);

    const stateByAch = new Map(userRows.map((u) => [u.achievementId, u]));
    const items = definitions
      .map((d) => {
        const u = stateByAch.get(d.id);
        return {
          apiName: d.apiName,
          name: d.name,
          description: d.description,
          iconUrl: d.iconUrl,
          iconGrayUrl: d.iconGrayUrl,
          hidden: d.hidden,
          globalPct: d.globalPct,
          achieved: u?.achieved ?? false,
          unlockedAt: u?.unlockedAt ?? null,
        };
      })
      .sort((a, b) => {
        if (a.achieved !== b.achieved) return a.achieved ? -1 : 1;
        if (a.achieved && b.achieved) {
          return (b.unlockedAt?.getTime() ?? 0) - (a.unlockedAt?.getTime() ?? 0);
        }
        return (b.globalPct ?? -1) - (a.globalPct ?? -1);
      });

    return {
      appId: ug.game.appId,
      name: ug.game.name,
      total: gameMeta?.totalAchievements ?? definitions.length,
      unlocked: userGameMeta?.achievementsUnlocked ?? items.filter((i) => i.achieved).length,
      pct: userGameMeta?.achievementsPct ?? null,
      checkedAt: gameMeta?.achievementsCheckedAt ?? null,
      items,
    };
  }

  /**
   * Full Steam achievements overview & historical unlock timeline for
   * `/dashboard/steam/achievements`.
   */
  async overview(userId: string) {
    const [ownedCount, checkedGames, userGames, monthlyRows, timelineRows, rarestRows] = await Promise.all([
      this.prisma.userGame.count({ where: { userId } }),
      this.prisma.userGame.count({ where: { userId, game: { achievementsCheckedAt: { not: null } } } }),
      this.prisma.userGame.findMany({
        where: { userId, game: { totalAchievements: { gt: 0 } } },
        include: { game: { select: { appId: true, name: true, headerUrl: true, totalAchievements: true, achievementsCheckedAt: true } } },
      }),
      this.prisma.$queryRaw<Array<{ month: string; count: number }>>`
        SELECT TO_CHAR(DATE_TRUNC('month', "unlockedAt"), 'YYYY-MM') AS month,
               COUNT(*)::int AS count
        FROM user_steam_achievements
        WHERE "userId" = ${userId} AND achieved = true AND "unlockedAt" IS NOT NULL
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      this.prisma.userSteamAchievement.findMany({
        where: { userId, achieved: true, unlockedAt: { not: null } },
        orderBy: { unlockedAt: 'desc' },
        take: 100,
        include: {
          achievement: {
            include: { game: { select: { appId: true, name: true, headerUrl: true } } },
          },
        },
      }),
      this.prisma.userSteamAchievement.findMany({
        where: { userId, achieved: true, achievement: { globalPct: { not: null } } },
        orderBy: { achievement: { globalPct: 'asc' } },
        take: 8,
        include: {
          achievement: {
            include: { game: { select: { appId: true, name: true, headerUrl: true } } },
          },
        },
      }),
    ]);

    let totalUnlocked = 0;
    let totalPossible = 0;
    let perfectGames = 0;
    let sumPct = 0;

    const games = userGames
      .map((ug) => {
        const total = ug.game.totalAchievements ?? 0;
        const unlocked = ug.achievementsUnlocked;
        const pct = ug.achievementsPct ?? (total > 0 ? Math.min(100, Math.round((unlocked / total) * 100)) : 0);
        totalUnlocked += unlocked;
        totalPossible += total;
        sumPct += pct;
        if (total > 0 && unlocked >= total) perfectGames += 1;
        return {
          appId: ug.game.appId,
          name: ug.game.name,
          headerUrl: ug.game.headerUrl ?? `https://cdn.cloudflare.steamstatic.com/steam/apps/${ug.game.appId}/header.jpg`,
          hoursForever: Math.round((ug.playtimeForever / 60) * 10) / 10,
          lastPlayedAt: ug.lastPlayedAt,
          unlocked,
          total,
          pct,
          checkedAt: ug.game.achievementsCheckedAt,
        };
      })
      .sort((a, b) => {
        if (b.pct !== a.pct) return b.pct - a.pct;
        if (b.unlocked !== a.unlocked) return b.unlocked - a.unlocked;
        return (b.lastPlayedAt?.getTime() ?? 0) - (a.lastPlayedAt?.getTime() ?? 0);
      });

    const mapUnlock = (r: (typeof timelineRows)[number]) => ({
      apiName: r.achievement.apiName,
      name: r.achievement.name,
      description: r.achievement.description,
      iconUrl: r.achievement.iconUrl,
      globalPct: r.achievement.globalPct,
      unlockedAt: r.unlockedAt,
      appId: r.achievement.game.appId,
      gameName: r.achievement.game.name,
      headerUrl: r.achievement.game.headerUrl ?? `https://cdn.cloudflare.steamstatic.com/steam/apps/${r.achievement.game.appId}/header.jpg`,
    });

    const rarest = rarestRows.map(mapUnlock);

    return {
      summary: {
        ownedCount,
        checkedCount: checkedGames,
        gamesWithAchievements: games.length,
        totalUnlocked,
        totalPossible,
        perfectGames,
        avgCompletionPct: games.length > 0 ? Math.round(sumPct / games.length) : 0,
        rarestUnlock: rarest[0] ?? null,
      },
      monthly: monthlyRows,
      rarest,
      timeline: timelineRows.map(mapUnlock),
      games,
    };
  }
}
