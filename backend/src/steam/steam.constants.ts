export const STEAM_SYNC_QUEUE = 'steam-sync';

export enum SteamSyncJob {
  SYNC_ACCOUNT = 'sync-account',
}

export interface SteamSyncJobData {
  userId: string;
  full?: boolean;
  reason: 'cron' | 'manual';
}
