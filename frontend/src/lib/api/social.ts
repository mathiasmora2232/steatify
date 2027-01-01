import { request, uploadFormData } from './client';
import type { ChartsRecords, DnaArchetype, HallOfFameEntry, PersonalityMix, Wrapped } from './music';

/** Multipart upload of an image field (avatar/banner). Browser sets Content-Type. */
function uploadImage(field: 'avatar' | 'banner', file: File): Promise<UserProfile> {
  const fd = new FormData();
  fd.append(field, file);
  return uploadFormData<UserProfile>(`/users/me/${field}`, fd);
}

export const socialApi = {
  me: () => request<UserProfile>('/users/me'),
  guestLogin: () => request<{ ok: boolean }>('/auth/guest', { method: 'POST' }),
  register: (body: { email: string; username: string; password: string }) =>
    request<{ ok: boolean }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  loginAccount: (identifier: string, password: string) =>
    request<{ ok: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  updateProfile: (dto: Partial<UserProfile>) =>
    request<UserProfile>('/users/me', { method: 'PATCH', body: JSON.stringify(dto) }),
  uploadAvatar: (file: File) => uploadImage('avatar', file),
  uploadBanner: (file: File) => uploadImage('banner', file),
  setCredentials: (body: { email?: string; password: string }) =>
    request<{ ok: boolean }>('/users/me/credentials', { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAccount: () => request<{ deleted: boolean }>('/users/me', { method: 'DELETE' }),
  exportData: () => request<unknown>('/users/me/export'),
  connections: () => request<Connections>('/connections'),
  disconnectSpotify: () => request<{ ok: boolean }>('/connections/spotify', { method: 'DELETE' }),
  disconnectSteam: () => request<{ ok: boolean }>('/connections/steam', { method: 'DELETE' }),
  publicProfile: (username: string) => request<PublicProfile>(`/profiles/${username}`),
  compareSpaces: (a: string, b: string) => request<CompareResult>(`/compare/${a}/${b}`),
  follow: (username: string) => request<{ following: boolean }>(`/social/follow/${username}`, { method: 'POST' }),
  unfollow: (username: string) => request<{ following: boolean }>(`/social/follow/${username}`, { method: 'DELETE' }),
  following: () => request<FollowUser[]>('/social/following'),
  followStatus: (username: string) =>
    request<{ following: boolean; followers: number; followingCount: number }>(`/social/status/${username}`),
  socialFeed: (limit = 40) => request<FeedItem[]>(`/social/feed?limit=${limit}`),
  setTimezone: (offsetMinutes: number) =>
    request<{ ok: boolean }>('/users/me/timezone', {
      method: 'PUT',
      body: JSON.stringify({ offsetMinutes }),
    }),
  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  sessions: () => request<SessionInfo[]>('/auth/sessions'),
  revokeSession: (id: string) => request<{ ok: boolean }>(`/auth/sessions/${id}`, { method: 'DELETE' }),
  revokeOtherSessions: () => request<{ ok: boolean }>('/auth/sessions/revoke-others', { method: 'POST' }),

  // ── Admin / salud / waitlist ──
  adminOverview: () => request<AdminOverview>('/admin/overview'),
  joinWaitlist: (email: string, source?: string) =>
    request<{ ok: boolean }>('/waitlist', { method: 'POST', body: JSON.stringify({ email, source }) }),
  adminMetrics: () => request<AdminMetrics>('/admin/metrics'),
  adminUsers: () => request<AdminUser[]>('/admin/users'),
  adminSuspend: (id: string, suspended: boolean) =>
    request<{ ok: boolean }>(`/admin/users/${id}/suspend`, { method: 'POST', body: JSON.stringify({ suspended }) }),
};

interface VibeLite {
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  topArchetype: PersonalityMix | null;
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  current: boolean;
}

export interface FollowUser {
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  isPublic: boolean;
}

export interface FeedItem {
  user: FollowUser;
  type: string;
  entityType: string;
  title: string;
  metadata: unknown;
  createdAt: string;
}

export interface CompareResult {
  a: VibeLite;
  b: VibeLite;
  compatibility: number;
  breakdown: { music: number; gaming: number; behavior: number };
  shared: {
    artists: { name: string; img: string | null }[];
    games: { name: string; appId: number }[];
    genres: string[];
  };
  contrast: { a: string; b: string } | null;
}

type JobCounts = Record<string, number> | null;

export interface AdminMetrics {
  users: { total: number; newToday: number; new7d: number; suspended: number; withPassword: number };
  connections: { spotify: number; steam: number };
  activity: { syncedToday: number; synced7d: number; synced30d: number; loggedIn: number };
  plans: { FREE: number; PLUS: number; PRO: number };
  ai: { insightsTotal: number };
  waitlist?: number;
  system: {
    db: 'up' | 'down';
    redis: 'up' | 'down';
    queues: { sync: Record<string, number> | null; import: Record<string, number> | null };
  };
  data: { plays: number; games: number };
  timestamp: string;
}

export interface AdminUser {
  id: string;
  username: string | null;
  displayName: string | null;
  email: string | null;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  plan: 'FREE' | 'PLUS' | 'PRO';
  createdAt: string;
  lastSyncedAt: string | null;
  suspendedAt: string | null;
  spotifyId: string | null;
}

export interface AdminOverview {
  timestamp: string;
  services: { db: string; redis: string };
  queues: { sync: JobCounts; import: JobCounts };
  spotify: {
    lastSyncedAt: string | null;
    syncEnabled: boolean;
    tokenExpiresAt: string | null;
    tokenValid: boolean;
    scope: string | null;
  };
  steam: { lastSyncedAt: string | null };
  tzOffset: number;
  totals: {
    plays: number;
    tracks: number;
    artists: number;
    games: number;
    eras: number;
    achievementsUnlocked: number;
    insights: number;
  };
}

export interface ShowcasePick {
  id: string;
  name: string;
  image: string | null;
  sub: string | null;
}

export type ShowcaseType = 'song' | 'artist' | 'album' | 'game';

export interface ShowcaseItem {
  type: ShowcaseType;
  id: string;
  name: string;
  image: string | null;
  sub: string | null;
}

export interface Showcase {
  items?: ShowcaseItem[]; // Steam-style curated showcase (multiple items, mixed types)
  title?: string; // equipped title id (e.g. "loop_master")
  hidden?: string[]; // profile section keys the user chose to hide
  // legacy single picks — still rendered when `items` is empty
  song?: ShowcasePick;
  game?: ShowcasePick;
  artist?: ShowcasePick;
}

export interface UserProfile {
  id: string;
  email?: string | null;
  username?: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bannerUrl?: string | null;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  isPublic?: boolean;
  showSteam?: boolean;
  showMusic?: boolean;
  aiAuto?: boolean;
  showcase?: Showcase | null;
  theme?: string | null;
  role?: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  plan?: 'FREE' | 'PLUS' | 'PRO';
  planRenewsAt?: string | null;
  country: string | null;
  product: string | null;
  createdAt: string;
  lastSyncedAt: string | null;
  syncEnabled: boolean;
  tzOffset?: number;
  spotifyId?: string | null;
}

export interface Connections {
  spotify: { connected: boolean; displayName: string | null; country: string | null };
  steam: { connected: boolean; steamId: string | null; personaName: string | null; avatarUrl: string | null };
}

export interface PublicProfile {
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  isPublic: boolean;
  private?: boolean;
  createdAt: string;
  showcase?: Showcase | null;
  personalityName?: string;
  personality?: { key: string; label: string; emoji: string; tagline: string };
  mood?: { key: string; label: string; emoji: string; detail: string } | null;
  mix?: PersonalityMix[];
  music?: Wrapped['music'];
  gaming?: Wrapped['gaming'];
  dna?: { archetypes: DnaArchetype[]; personality: string };
  hallOfFame?: HallOfFameEntry[];
  records?: ChartsRecords['records'];
  collections?: { obsesiones: number; mundos: number; leyendas: number; cementerio: number };
  timeline?: { date: string; title: string; type: string | null }[];
  exploration?: number | null;
}
