import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SteamApiService } from './steam-api.service';
import { MusicEventsService } from '../events/music-events.service';
import { cleanSteamNewsText, countSinceDate, isGameUpdatePost } from './steam-news.util';

const TRACKED_STALE_MS = 3 * 3_600_000; // 3h
const NORMAL_STALE_MS = 12 * 3_600_000; // 12h
const SINGLE_GAME_STALE_MS = 2 * 3_600_000; // 2h
const FETCH_COUNT = 25;
const REQUEST_GAP_MS = 200;

@Injectable()
export class SteamNewsService {
  private readonly logger = new Logger(SteamNewsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly api: SteamApiService,
    private readonly events: MusicEventsService,
  ) {}

  /**
   * Fetch and cache official Steam announcements for a single SteamGame row.
   * Returns how many genuinely new items were inserted (and whether Steam 429'd).
   */
  private async refreshGame(gameId: string, appId: number, count = FETCH_COUNT) {
    const { items, rateLimited } = await this.api.getAppNews(appId, count);
    if (rateLimited) return { added: 0, fetched: 0, rateLimited: true };

    const rows = items
      .filter((it) => it.gid && it.title && it.date)
      .map((it) => {
        const summary = cleanSteamNewsText(it.contents, 280);
        return {
          gameId,
          gid: String(it.gid),
          title: it.title.trim(),
          url: it.url || `https://store.steampowered.com/news/app/${appId}/view/${it.gid}`,
          author: it.author?.trim() || null,
          feedName: it.feedname || null,
          feedLabel: it.feedlabel || null,
          summary: summary || null,
          isUpdate: isGameUpdatePost(it.title, summary, it.tags),
          publishedAt: new Date(it.date * 1000),
        };
      });

    let added = 0;
    if (rows.length > 0) {
      const res = await this.prisma.steamGameNews.createMany({ data: rows, skipDuplicates: true });
      added = res.count;
    }

    await this.prisma.steamGame.update({
      where: { id: gameId },
      data: { newsCheckedAt: new Date() },
    });

    return { added, fetched: rows.length, rateLimited: false };
  }

  /**
   * Refresh Steam news for a user's owned games, prioritizing:
   *  1. Tracked games (`trackUpdates = true`)
   *  2. Recently played (`playtime2Weeks > 0`)
   *  3. Most recently played / highest playtime games
   */
  async syncForUser(
    userId: string,
    opts?: { appId?: number; limit?: number; force?: boolean },
  ): Promise<{ checked: number; added: number; gamesUpdated: number; eventsCreated: number; rateLimited: boolean }> {
    const now = Date.now();
    let targets: Array<{ game: { id: string; appId: number; newsCheckedAt: Date | null }; trackUpdates: boolean }>;

    if (opts?.appId != null) {
      const ug = await this.prisma.userGame.findFirst({
        where: { userId, game: { appId: opts.appId } },
        select: { trackUpdates: true, game: { select: { id: true, appId: true, newsCheckedAt: true } } },
      });
      if (!ug) throw new NotFoundException('No tienes ese juego.');
      targets = [ug];
    } else {
      const limit = Math.min(60, Math.max(1, opts?.limit ?? 25));
      const all = await this.prisma.userGame.findMany({
        where: {
          userId,
          OR: [{ trackUpdates: true }, { playtime2Weeks: { gt: 0 } }, { playtimeForever: { gt: 0 } }],
        },
        orderBy: [
          { trackUpdates: 'desc' },
          { playtime2Weeks: 'desc' },
          { lastPlayedAt: { sort: 'desc', nulls: 'last' } },
          { playtimeForever: 'desc' },
        ],
        select: {
          trackUpdates: true,
          playtime2Weeks: true,
          game: { select: { id: true, appId: true, newsCheckedAt: true } },
        },
        take: limit * 4,
      });

      targets = all
        .filter((ug) => {
          if (opts?.force) return true;
          if (!ug.game.newsCheckedAt) return true;
          const staleMs = ug.trackUpdates ? TRACKED_STALE_MS : NORMAL_STALE_MS;
          return now - ug.game.newsCheckedAt.getTime() >= staleMs;
        })
        .slice(0, limit);
    }

    let checked = 0;
    let added = 0;
    let gamesUpdated = 0;
    let rateLimited = false;

    for (const t of targets) {
      const res = await this.refreshGame(t.game.id, t.game.appId);
      if (res.rateLimited) {
        rateLimited = true;
        break;
      }
      checked += 1;
      added += res.added;
      if (res.added > 0) gamesUpdated += 1;
      if (targets.length > 1) {
        await new Promise((r) => setTimeout(r, REQUEST_GAP_MS));
      }
    }

    const { created: eventsCreated } = await this.events
      .generateGameUpdates(userId)
      .catch((e) => {
        this.logger.warn(`game update events failed for ${userId}: ${e instanceof Error ? e.message : e}`);
        return { created: 0 };
      });

    if (checked > 0 || eventsCreated > 0) {
      this.logger.debug(`Steam news sync ${userId}: ${checked} checked, ${added} new, ${eventsCreated} events`);
    }

    return { checked, added, gamesUpdated, eventsCreated, rateLimited };
  }

  /** Enable or disable update notifications for an owned game. */
  async setTrack(userId: string, appId: number, tracked: boolean) {
    const ug = await this.prisma.userGame.findFirst({
      where: { userId, game: { appId } },
      select: { id: true, gameId: true, game: { select: { newsCheckedAt: true } } },
    });
    if (!ug) throw new NotFoundException('No tienes ese juego.');

    const updatesTrackedAt = tracked ? new Date() : null;
    await this.prisma.userGame.update({
      where: { id: ug.id },
      data: { trackUpdates: tracked, updatesTrackedAt },
    });

    // Warm news cache immediately when a user starts tracking a game.
    if (tracked && (!ug.game.newsCheckedAt || Date.now() - ug.game.newsCheckedAt.getTime() > SINGLE_GAME_STALE_MS)) {
      await this.refreshGame(ug.gameId, appId).catch((e) =>
        this.logger.warn(`track warm failed for ${appId}: ${e instanceof Error ? e.message : e}`),
      );
    }

    return { appId, tracked, updatesTrackedAt };
  }

  /** News and "updates since last played" for a single owned game. */
  async gameNews(userId: string, appId: number, opts?: { refresh?: boolean }) {
    const ug = await this.prisma.userGame.findFirst({
      where: { userId, game: { appId } },
      include: { game: true },
    });
    if (!ug) throw new NotFoundException('No tienes ese juego.');

    const isStale =
      !ug.game.newsCheckedAt || Date.now() - ug.game.newsCheckedAt.getTime() >= SINGLE_GAME_STALE_MS;

    if (opts?.refresh || isStale) {
      await this.refreshGame(ug.gameId, appId, 30).catch((e) =>
        this.logger.warn(`game news refresh failed for ${appId}: ${e instanceof Error ? e.message : e}`),
      );
      if (ug.trackUpdates) {
        await this.events.generateGameUpdates(userId).catch(() => undefined);
      }
    }

    const [gameMeta, rows] = await Promise.all([
      this.prisma.steamGame.findUnique({ where: { id: ug.gameId }, select: { newsCheckedAt: true } }),
      this.prisma.steamGameNews.findMany({
        where: { gameId: ug.gameId },
        orderBy: { publishedAt: 'desc' },
        take: 40,
      }),
    ]);

    const lastPlayedAt = ug.lastPlayedAt;
    const updatesSinceLastPlayed = countSinceDate(rows, lastPlayedAt, true);
    const announcementsSinceLastPlayed = countSinceDate(rows, lastPlayedAt, false);
    const latestUpdate = rows.find((r) => r.isUpdate) ?? null;

    // If we have a full cached page and even the oldest fetched announcement is
    // still newer than lastPlayedAt, signal the UI that there may be even more.
    const oldest = rows[rows.length - 1];
    const hasMoreSinceLastPlayed = Boolean(
      lastPlayedAt && rows.length >= FETCH_COUNT && oldest && oldest.publishedAt.getTime() > lastPlayedAt.getTime(),
    );

    return {
      appId: ug.game.appId,
      name: ug.game.name,
      lastPlayedAt,
      hoursForever: Math.round((ug.playtimeForever / 60) * 10) / 10,
      hours2Weeks: Math.round((ug.playtime2Weeks / 60) * 10) / 10,
      trackUpdates: ug.trackUpdates,
      updatesTrackedAt: ug.updatesTrackedAt,
      newsCheckedAt: gameMeta?.newsCheckedAt ?? null,
      updatesSinceLastPlayed,
      announcementsSinceLastPlayed,
      hasMoreSinceLastPlayed,
      latestUpdateAt: latestUpdate?.publishedAt ?? null,
      items: rows.map((r) => ({
        gid: r.gid,
        title: r.title,
        url: r.url,
        author: r.author,
        feedLabel: r.feedLabel,
        summary: r.summary,
        isUpdate: r.isUpdate,
        publishedAt: r.publishedAt,
        isSinceLastPlayed: Boolean(lastPlayedAt && r.publishedAt.getTime() > lastPlayedAt.getTime()),
      })),
    };
  }

  /**
   * Dashboard overview for `/dashboard/steam/updates`:
   *  - how many owned games received updates recently
   *  - per-game list with "last played" + "updates since last session"
   *  - chronological feed of recent announcements/patches
   */
  async overview(userId: string, opts?: { days?: number; onlyUpdates?: boolean }) {
    const windowDays = Math.min(180, Math.max(1, opts?.days ?? 30));
    const onlyUpdates = opts?.onlyUpdates !== false;
    const now = Date.now();
    const windowCut = new Date(now - windowDays * 86_400_000);
    const cut7d = new Date(now - 7 * 86_400_000);
    const cut30d = new Date(now - 30 * 86_400_000);

    const [ownedCount, checkedCount, trackedCount, userGames] = await Promise.all([
      this.prisma.userGame.count({ where: { userId } }),
      this.prisma.userGame.count({ where: { userId, game: { newsCheckedAt: { not: null } } } }),
      this.prisma.userGame.count({ where: { userId, trackUpdates: true } }),
      this.prisma.userGame.findMany({
        where: {
          userId,
          OR: [
            { trackUpdates: true },
            { playtime2Weeks: { gt: 0 } },
            { game: { newsCheckedAt: { not: null } } },
          ],
        },
        include: {
          game: {
            include: {
              news: {
                orderBy: { publishedAt: 'desc' },
                take: FETCH_COUNT,
              },
            },
          },
        },
      }),
    ]);

    let gamesUpdatedInWindow = 0;
    let gamesUpdated7d = 0;
    let gamesUpdated30d = 0;
    let gamesWithMissedUpdates = 0;
    let totalMissedUpdates = 0;
    let totalUpdatesInWindow = 0;

    type FeedItem = {
      gid: string;
      appId: number;
      gameName: string;
      headerUrl: string;
      title: string;
      url: string | null;
      summary: string | null;
      feedLabel: string | null;
      isUpdate: boolean;
      publishedAt: Date;
      lastPlayedAt: Date | null;
      isSinceLastPlayed: boolean;
      isTracked: boolean;
    };

    const feed: FeedItem[] = [];

    const games = userGames.map((ug) => {
      const allNews = ug.game.news;
      const updateNews = allNews.filter((n) => n.isUpdate);
      const visibleNews = onlyUpdates ? updateNews : allNews;

      const updated7d = updateNews.some((n) => n.publishedAt.getTime() >= cut7d.getTime());
      const updated30d = updateNews.some((n) => n.publishedAt.getTime() >= cut30d.getTime());
      const inWindow = updateNews.filter((n) => n.publishedAt.getTime() >= windowCut.getTime());

      if (updated7d) gamesUpdated7d += 1;
      if (updated30d) gamesUpdated30d += 1;
      if (inWindow.length > 0) {
        gamesUpdatedInWindow += 1;
        totalUpdatesInWindow += inWindow.length;
      }

      const updatesSinceLastPlayed = countSinceDate(allNews, ug.lastPlayedAt, true);
      const announcementsSinceLastPlayed = countSinceDate(allNews, ug.lastPlayedAt, false);
      const oldest = allNews[allNews.length - 1];
      const hasMoreSinceLastPlayed = Boolean(
        ug.lastPlayedAt &&
          allNews.length >= FETCH_COUNT &&
          oldest &&
          oldest.publishedAt.getTime() > ug.lastPlayedAt.getTime(),
      );

      if (updatesSinceLastPlayed > 0) {
        gamesWithMissedUpdates += 1;
        totalMissedUpdates += updatesSinceLastPlayed;
      }

      const latest = visibleNews[0] ?? allNews[0] ?? null;
      const latestUpdate = updateNews[0] ?? null;

      for (const n of visibleNews) {
        if (n.publishedAt.getTime() < windowCut.getTime()) continue;
        feed.push({
          gid: n.gid,
          appId: ug.game.appId,
          gameName: ug.game.name,
          headerUrl: ug.game.headerUrl ?? `https://cdn.cloudflare.steamstatic.com/steam/apps/${ug.game.appId}/header.jpg`,
          title: n.title,
          url: n.url,
          summary: n.summary,
          feedLabel: n.feedLabel,
          isUpdate: n.isUpdate,
          publishedAt: n.publishedAt,
          lastPlayedAt: ug.lastPlayedAt,
          isSinceLastPlayed: Boolean(ug.lastPlayedAt && n.publishedAt.getTime() > ug.lastPlayedAt.getTime()),
          isTracked: ug.trackUpdates,
        });
      }

      return {
        appId: ug.game.appId,
        name: ug.game.name,
        iconUrl: ug.game.iconUrl,
        headerUrl: ug.game.headerUrl ?? `https://cdn.cloudflare.steamstatic.com/steam/apps/${ug.game.appId}/header.jpg`,
        hoursForever: Math.round((ug.playtimeForever / 60) * 10) / 10,
        hours2Weeks: Math.round((ug.playtime2Weeks / 60) * 10) / 10,
        lastPlayedAt: ug.lastPlayedAt,
        trackUpdates: ug.trackUpdates,
        newsCheckedAt: ug.game.newsCheckedAt,
        updatesSinceLastPlayed,
        announcementsSinceLastPlayed,
        hasMoreSinceLastPlayed,
        updatesInWindow: inWindow.length,
        latestUpdateAt: latestUpdate?.publishedAt ?? null,
        latestItem: latest
          ? {
              gid: latest.gid,
              title: latest.title,
              url: latest.url,
              summary: latest.summary,
              isUpdate: latest.isUpdate,
              publishedAt: latest.publishedAt,
            }
          : null,
      };
    });

    // Sort: tracked with missed updates first, then missed updates, then tracked,
    // then newest update date, then most recently played.
    games.sort((a, b) => {
      const score = (g: typeof a) =>
        (g.trackUpdates && g.updatesSinceLastPlayed > 0 ? 4 : 0) +
        (g.updatesSinceLastPlayed > 0 ? 2 : 0) +
        (g.trackUpdates ? 1 : 0);
      const sd = score(b) - score(a);
      if (sd !== 0) return sd;
      const ta = a.latestUpdateAt?.getTime() ?? 0;
      const tb = b.latestUpdateAt?.getTime() ?? 0;
      if (tb !== ta) return tb - ta;
      return (b.lastPlayedAt?.getTime() ?? 0) - (a.lastPlayedAt?.getTime() ?? 0);
    });

    feed.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

    return {
      summary: {
        ownedCount,
        checkedCount,
        trackedCount,
        windowDays,
        gamesUpdatedInWindow,
        gamesUpdated7d,
        gamesUpdated30d,
        gamesWithMissedUpdates,
        totalMissedUpdates,
        totalUpdatesInWindow,
      },
      games,
      feed: feed.slice(0, 80),
    };
  }
}
