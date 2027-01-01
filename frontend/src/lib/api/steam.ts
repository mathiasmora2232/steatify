import { request } from './client';

export const steamApi = {
  steamAvailable: () => request<{ available: boolean }>('/steam/available'),
  steamMe: () => request<SteamAccount | null>('/steam/me'),
  steamDashboard: () => request<SteamDashboard>('/steam/dashboard'),
  steamLink: (input: string) =>
    request<{ steamId: string; personaName: string; games: number }>('/steam/link', {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),
  steamSync: () => request<{ games: number }>('/steam/sync', { method: 'POST' }),
  steamSyncFull: () => request<{ games: number }>('/steam/sync?full=true', { method: 'POST' }),
  steamSyncDebug: () => request<SteamSyncDebug>('/steam/sync-debug'),
  steamSnapshot: () => request<SteamSnapshot>('/steam/snapshot'),
  steamStats: () => request<SteamStats>('/steam/stats'),
  steamGenres: () => request<SteamGenres>('/steam/genres'),
  steamEvolution: () => request<SteamEvolution>('/steam/evolution'),
  steamMomentum: () => request<SteamMomentum>('/steam/momentum'),
  steamEconomy: () => request<SteamEconomy>('/steam/economy'),
  steamInsight: () => request<{ text: string | null; model: string | null }>('/steam/insight'),
  steamGames: () => request<SteamGame[]>('/steam/games'),
  steamLibrary: () => request<SteamGame[]>('/steam/library'),
  steamGame: (appId: number) => request<SteamGame>(`/steam/game/${appId}`),
  steamGameAchievements: (appId: number, refresh = false) =>
    request<SteamGameAchievementsResponse>(`/steam/game/${appId}/achievements${refresh ? '?refresh=true' : ''}`),
  steamAchievements: () => request<SteamAchievementsOverview>('/steam/achievements'),
  steamRefreshAchievements: (opts?: { limit?: number; appId?: number; force?: boolean }) => {
    const qs = new URLSearchParams();
    if (opts?.limit) qs.set('limit', String(opts.limit));
    if (opts?.appId) qs.set('appId', String(opts.appId));
    if (opts?.force) qs.set('force', 'true');
    const q = qs.toString();
    return request<SteamAchievementsRefreshResult>(`/steam/achievements/refresh${q ? `?${q}` : ''}`, {
      method: 'POST',
    });
  },
  steamGameNews: (appId: number, refresh = false) =>
    request<SteamGameNewsResponse>(`/steam/game/${appId}/news${refresh ? '?refresh=true' : ''}`),
  steamTrackGame: (appId: number, tracked: boolean) =>
    request<{ appId: number; tracked: boolean; updatesTrackedAt: string | null }>(`/steam/game/${appId}/track`, {
      method: 'PATCH',
      body: JSON.stringify({ tracked }),
    }),
  steamUpdates: (days = 30, onlyUpdates = true) =>
    request<SteamUpdatesOverview>(`/steam/updates?days=${days}&onlyUpdates=${onlyUpdates}`),
  steamRefreshUpdates: (opts?: { limit?: number; appId?: number; force?: boolean }) => {
    const qs = new URLSearchParams();
    if (opts?.limit) qs.set('limit', String(opts.limit));
    if (opts?.appId) qs.set('appId', String(opts.appId));
    if (opts?.force) qs.set('force', 'true');
    const q = qs.toString();
    return request<SteamUpdatesRefreshResult>(`/steam/updates/refresh${q ? `?${q}` : ''}`, { method: 'POST' });
  },
  steamBacklog: () => request<SteamBacklog>('/steam/backlog'),
};

export interface SteamBacklog {
  total: number;
  playedCount: number;
  neverPlayedCount: number;
  barelyTouchedCount: number;
  completionPct: number;
  neverPlayed: SteamGame[];
  message: string;
}

export interface SteamAccount {
  steamId: string;
  personaName: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  country: string | null;
  lastSyncedAt: string | null;
}

export interface SteamGame {
  appId: number;
  name: string;
  iconUrl: string | null;
  headerUrl: string;
  hoursForever: number;
  hours2Weeks: number;
  lastPlayedAt: string | null;
  trackUpdates?: boolean;
  updatesTrackedAt?: string | null;
  achievementsUnlocked?: number;
  achievementsPct?: number | null;
  totalAchievements?: number | null;
  genres?: string[];
  metacritic?: number | null;
  recommendations?: number | null;
  priceCents?: number | null;
  isFree?: boolean | null;
}

export interface SteamNewsItem {
  gid: string;
  title: string;
  url: string | null;
  author?: string | null;
  feedLabel: string | null;
  summary: string | null;
  isUpdate: boolean;
  publishedAt: string;
  isSinceLastPlayed: boolean;
}

export interface SteamGameNewsResponse {
  appId: number;
  name: string;
  lastPlayedAt: string | null;
  hoursForever: number;
  hours2Weeks: number;
  trackUpdates: boolean;
  updatesTrackedAt: string | null;
  newsCheckedAt: string | null;
  updatesSinceLastPlayed: number;
  announcementsSinceLastPlayed: number;
  hasMoreSinceLastPlayed: boolean;
  latestUpdateAt: string | null;
  items: SteamNewsItem[];
}

export interface SteamUpdateGameSummary {
  appId: number;
  name: string;
  iconUrl: string | null;
  headerUrl: string;
  hoursForever: number;
  hours2Weeks: number;
  lastPlayedAt: string | null;
  trackUpdates: boolean;
  newsCheckedAt: string | null;
  updatesSinceLastPlayed: number;
  announcementsSinceLastPlayed: number;
  hasMoreSinceLastPlayed: boolean;
  updatesInWindow: number;
  latestUpdateAt: string | null;
  latestItem: {
    gid: string;
    title: string;
    url: string | null;
    summary: string | null;
    isUpdate: boolean;
    publishedAt: string;
  } | null;
}

export interface SteamUpdateFeedItem {
  gid: string;
  appId: number;
  gameName: string;
  headerUrl: string;
  title: string;
  url: string | null;
  summary: string | null;
  feedLabel: string | null;
  isUpdate: boolean;
  publishedAt: string;
  lastPlayedAt: string | null;
  isSinceLastPlayed: boolean;
  isTracked: boolean;
}

export interface SteamUpdatesOverview {
  summary: {
    ownedCount: number;
    checkedCount: number;
    trackedCount: number;
    windowDays: number;
    gamesUpdatedInWindow: number;
    gamesUpdated7d: number;
    gamesUpdated30d: number;
    gamesWithMissedUpdates: number;
    totalMissedUpdates: number;
    totalUpdatesInWindow: number;
  };
  games: SteamUpdateGameSummary[];
  feed: SteamUpdateFeedItem[];
}

export interface SteamUpdatesRefreshResult {
  checked: number;
  added: number;
  gamesUpdated: number;
  eventsCreated: number;
  rateLimited: boolean;
}

export interface SteamDashboard {
  account: SteamAccount | null;
  stats: SteamStats | null;
  library: SteamGame[];
  backlog: SteamBacklog | null;
  genres: SteamGenres | null;
  evolution: SteamEvolution | null;
  economy: SteamEconomy | null;
  snapshot: SteamSnapshot | null;
  momentum: SteamMomentum | null;
}

export interface SteamAchievementItem {
  apiName: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  hidden: boolean;
  globalPct: number | null;
  achieved: boolean;
  unlockedAt: string | null;
}

export interface SteamGameAchievementsResponse {
  appId: number;
  name: string;
  total: number;
  unlocked: number;
  pct: number | null;
  checkedAt: string | null;
  items: SteamAchievementItem[];
}

export interface SteamAchievementTimelineItem {
  apiName: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  globalPct: number | null;
  unlockedAt: string | null;
  appId: number;
  gameName: string;
  headerUrl: string;
}

export interface SteamAchievementGameSummary {
  appId: number;
  name: string;
  headerUrl: string;
  hoursForever: number;
  lastPlayedAt: string | null;
  unlocked: number;
  total: number;
  pct: number;
  checkedAt: string | null;
}

export interface SteamAchievementsOverview {
  summary: {
    ownedCount: number;
    checkedCount: number;
    gamesWithAchievements: number;
    totalUnlocked: number;
    totalPossible: number;
    perfectGames: number;
    avgCompletionPct: number;
    rarestUnlock: SteamAchievementTimelineItem | null;
  };
  monthly: { month: string; count: number }[];
  rarest: SteamAchievementTimelineItem[];
  timeline: SteamAchievementTimelineItem[];
  games: SteamAchievementGameSummary[];
}

export interface SteamAchievementsRefreshResult {
  checked: number;
  unlockedTotal: number;
  gamesWithAchievements: number;
  rateLimited: boolean;
}

export interface SteamGenres {
  genres: { genre: string; hours: number }[];
  topGenre: string | null;
  enrichedPct: number;
}

export interface SteamSyncLog {
  id: string;
  gamesReceived: number;
  hoursBefore: number;
  hoursAfter: number;
  diffHours: number;
  durationMs: number;
  full: boolean;
  error: string | null;
  createdAt: string;
}

export interface SteamSyncDebug {
  lastSyncedAt: string | null;
  logs: SteamSyncLog[];
}

export interface SteamEvolution {
  points: { date: string; hours: number }[];
  monthly: { month: string; hours: number }[];
}

export interface SteamMomentum {
  gainedTodayHours: number;
  gainedWeekHours: number;
  hasBaseline: boolean;
  recentlyPlayed: SteamGame[];
  rose: (SteamGame & { gainedHours: number })[];
  resumed: SteamGame[];
}

export interface SteamSnapshot {
  account: {
    personaName: string | null;
    avatarUrl: string | null;
    profileUrl: string | null;
    country: string | null;
    steamLevel: number | null;
    memberSince: string | null;
    accountAgeYears: number | null;
    lastSyncedAt: string | null;
  } | null;
  totalGames: number;
  playedGames: number;
  unplayedGames: number;
  playedPercent: number;
  totalHours: number;
  avgHoursPerGame: number;
  avgHoursPerPlayedGame: number;
  medianHours: number;
  medianPlayedHours: number;
  topGame: { appId: number; name: string; iconUrl: string | null; hours: number } | null;
  estimatedValue: number;
  avgGamePrice: number;
  costPerHour: number;
  pricedCount: number;
  coveragePct: number;
  histogram: { label: string; key: string; count: number }[];
}

export interface SteamEconomy {
  totalValue: number;
  playedValue: number;
  unplayedValue: number;
  pricedCount: number;
  totalGames: number;
  coveragePct: number;
  totalHours: number;
  pricePerHour: number;
  buckets: { pending: number; barely: number; tried: number; played: number; heavy: number; legend: number };
}

export interface SteamStats {
  totalMinutes: number;
  totalHours: number;
  gameCount: number;
  playedCount: number;
  unplayedCount: number;
  avgHoursPlayed: number;
  topGames: SteamGame[];
  recentGames: SteamGame[];
}
