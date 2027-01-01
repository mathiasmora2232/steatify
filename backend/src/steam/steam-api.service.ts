import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, isAxiosError } from 'axios';
import type { Env } from '../config/env';
import type {
  SteamPlayer,
  SteamOwnedGame,
  SteamNewsApiItem,
  SteamAchievementSchemaItem,
  SteamPlayerAchievementItem,
  SteamGlobalAchievementPctItem,
} from './steam.types';

const BASE = 'https://api.steampowered.com';

/**
 * Stateless client for the public Steam Web API. Uses one app-level key
 * (STEAM_API_KEY) — Steam identifies users by SteamID64, not per-user OAuth.
 */
@Injectable()
export class SteamApiService {
  private readonly logger = new Logger(SteamApiService.name);
  private readonly http: AxiosInstance;

  constructor(private readonly config: ConfigService<Env, true>) {
    this.http = axios.create({ baseURL: BASE, timeout: 15_000 });
  }

  hasKey(): boolean {
    return Boolean(this.config.get('STEAM_API_KEY', { infer: true }));
  }

  private key(): string {
    const k = this.config.get('STEAM_API_KEY', { infer: true });
    if (!k) throw new ServiceUnavailableException('Steam no está configurado (falta STEAM_API_KEY).');
    return k;
  }

  /** Resolve a vanity/custom-URL name to a SteamID64, or null if not found. */
  async resolveVanity(vanity: string): Promise<string | null> {
    const { data } = await this.http.get<{ response: { success: number; steamid?: string } }>(
      '/ISteamUser/ResolveVanityURL/v1/',
      { params: { key: this.key(), vanityurl: vanity } },
    );
    return data.response.success === 1 ? (data.response.steamid ?? null) : null;
  }

  async getPlayer(steamId: string): Promise<SteamPlayer | null> {
    const { data } = await this.http.get<{ response: { players: SteamPlayer[] } }>(
      '/ISteamUser/GetPlayerSummaries/v2/',
      { params: { key: this.key(), steamids: steamId } },
    );
    return data.response.players?.[0] ?? null;
  }

  /** Owned games with playtime. Requires the profile's game details to be public. */
  async getOwnedGames(steamId: string): Promise<SteamOwnedGame[]> {
    const { data } = await this.http.get<{ response: { games?: SteamOwnedGame[] } }>(
      '/IPlayerService/GetOwnedGames/v1/',
      {
        params: {
          key: this.key(),
          steamid: steamId,
          include_appinfo: 1,
          include_played_free_games: 1,
        },
      },
    );
    return data.response.games ?? [];
  }

  /** Steam community level (the RPG-style profile level), or null if private/unknown. */
  async getSteamLevel(steamId: string): Promise<number | null> {
    try {
      const { data } = await this.http.get<{ response: { player_level?: number } }>(
        '/IPlayerService/GetSteamLevel/v1/',
        { params: { key: this.key(), steamid: steamId } },
      );
      return data.response?.player_level ?? null;
    } catch (e) {
      this.logger.warn(`steam level failed for ${steamId}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }

  /** Construct the small icon URL from the game's img_icon_url hash. */
  iconUrl(appId: number, hash?: string): string | undefined {
    if (!hash) return undefined;
    return `https://media.steampowered.com/steamcommunity/public/images/apps/${appId}/${hash}.jpg`;
  }

  /**
   * Fetch official Steam community announcements for an app (no API key needed).
   * Filtered to `steam_community_announcements` so press articles don't drown
   * out real developer patch notes and updates.
   */
  async getAppNews(
    appId: number,
    count = 20,
  ): Promise<{ items: SteamNewsApiItem[]; rateLimited: boolean }> {
    try {
      const { data } = await this.http.get<{ appnews?: { newsitems?: SteamNewsApiItem[] } }>(
        '/ISteamNews/GetNewsForApp/v2/',
        {
          params: {
            appid: appId,
            count,
            maxlength: 700,
            feeds: 'steam_community_announcements',
            format: 'json',
          },
          timeout: 12_000,
        },
      );
      return { items: data.appnews?.newsitems ?? [], rateLimited: false };
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 429) {
        return { items: [], rateLimited: true };
      }
      this.logger.warn(`news fetch failed for ${appId}: ${e instanceof Error ? e.message : e}`);
      return { items: [], rateLimited: false };
    }
  }

  /** Achievement metadata (names, descriptions, icons) for a Steam game. */
  async getGameSchema(
    appId: number,
  ): Promise<{ achievements: SteamAchievementSchemaItem[]; rateLimited: boolean }> {
    try {
      const { data } = await this.http.get<{
        game?: { availableGameStats?: { achievements?: SteamAchievementSchemaItem[] } };
      }>('/ISteamUserStats/GetSchemaForGame/v2/', {
        params: { key: this.key(), appid: appId, l: 'spanish' },
        timeout: 12_000,
      });
      return {
        achievements: data.game?.availableGameStats?.achievements ?? [],
        rateLimited: false,
      };
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 429) {
        return { achievements: [], rateLimited: true };
      }
      this.logger.warn(`schema fetch failed for ${appId}: ${e instanceof Error ? e.message : e}`);
      return { achievements: [], rateLimited: false };
    }
  }

  /** Player unlock states + exact unix `unlocktime` for a Steam game. */
  async getPlayerAchievements(
    steamId: string,
    appId: number,
  ): Promise<{ items: SteamPlayerAchievementItem[]; noStats: boolean; rateLimited: boolean; failed: boolean }> {
    try {
      const { data } = await this.http.get<{
        playerstats?: { success?: boolean; error?: string; achievements?: SteamPlayerAchievementItem[] };
      }>('/ISteamUserStats/GetPlayerAchievements/v1/', {
        params: { key: this.key(), steamid: steamId, appid: appId, l: 'spanish' },
        timeout: 12_000,
      });
      const ps = data.playerstats;
      if (!ps?.success) {
        return { items: [], noStats: true, rateLimited: false, failed: false };
      }
      return { items: ps.achievements ?? [], noStats: false, rateLimited: false, failed: false };
    } catch (e) {
      if (isAxiosError(e)) {
        const status = e.response?.status;
        if (status === 429) return { items: [], noStats: false, rateLimited: true, failed: true };
        if (status === 400 || status === 403) {
          // 400 = app has no stats/achievements; 403 = profile/game stats private.
          return { items: [], noStats: status === 400, rateLimited: false, failed: status === 403 };
        }
      }
      this.logger.warn(`player achievements failed for ${appId}: ${e instanceof Error ? e.message : e}`);
      return { items: [], noStats: false, rateLimited: false, failed: true };
    }
  }

  /** Global rarity percentage (0-100) per achievement for a game (no API key). */
  async getGlobalAchievementPercentages(appId: number): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    try {
      const { data } = await this.http.get<{
        achievementpercentages?: { achievements?: SteamGlobalAchievementPctItem[] };
      }>('/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/', {
        params: { gameid: appId, format: 'json' },
        timeout: 12_000,
      });
      for (const a of data.achievementpercentages?.achievements ?? []) {
        const pct = Number(a.percent);
        if (a.name && Number.isFinite(pct)) {
          out.set(a.name, Math.round(pct * 10) / 10);
        }
      }
    } catch (e) {
      this.logger.warn(`global achievement pct failed for ${appId}: ${e instanceof Error ? e.message : e}`);
    }
    return out;
  }

  /**
   * Store details for an app from the public Steam store API (no key): genres,
   * metacritic score (quality) and total recommendations (popularity). These
   * feed the catalog + the "pendingScore" that ranks unplayed games. Returns
   * empty/nulls for delisted/unknown apps or on rate-limit.
   */
  async getAppDetails(appId: number): Promise<{
    genres: string[];
    metacritic: number | null;
    recommendations: number | null;
    priceCents: number | null;
    isFree: boolean | null;
    headerImage: string | null;
    rateLimited: boolean;
  }> {
    const empty = {
      genres: [],
      metacritic: null,
      recommendations: null,
      priceCents: null,
      isFree: null,
      headerImage: null,
      rateLimited: false,
    };
    try {
      const { data } = await axios.get<
        Record<
          string,
          {
            success: boolean;
            data?: {
              is_free?: boolean;
              header_image?: string;
              genres?: { description: string }[];
              metacritic?: { score?: number };
              recommendations?: { total?: number };
              price_overview?: { final?: number };
            };
          }
        >
      >('https://store.steampowered.com/api/appdetails', {
        params: { appids: appId, filters: 'basic,genres,metacritic,recommendations,price_overview', l: 'english' },
        timeout: 12_000,
      });
      const entry = data[String(appId)];
      if (!entry?.success || !entry.data) return empty;
      const d = entry.data;
      return {
        genres: (d.genres ?? []).map((g) => g.description).filter(Boolean),
        metacritic: d.metacritic?.score ?? null,
        recommendations: d.recommendations?.total ?? null,
        priceCents: d.is_free ? 0 : (d.price_overview?.final ?? null),
        isFree: d.is_free ?? null,
        headerImage: d.header_image ?? null,
        rateLimited: false,
      };
    } catch (e) {
      // 429 = hit the store rate limit; signal the caller to stop and retry later
      // (instead of marking the game "enriched" with no data and never retrying).
      if (isAxiosError(e) && e.response?.status === 429) return { ...empty, rateLimited: true };
      this.logger.warn(`store details failed for ${appId}: ${e instanceof Error ? e.message : e}`);
      return empty;
    }
  }
}
