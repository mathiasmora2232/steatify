import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { STEAM_SYNC_QUEUE, SteamSyncJob, SteamSyncJobData } from './steam.constants';
import { SteamService } from './steam.service';
import { SteamNewsService } from './steam-news.service';
import { SteamAchievementsService } from './steam-achievements.service';

/**
 * BullMQ worker for Steam background syncs. Low concurrency keeps requests
 * gentle on the shared Steam Web API key while giving us retries and backoff.
 */
@Processor(STEAM_SYNC_QUEUE, { concurrency: 2 })
export class SteamProcessor extends WorkerHost {
  private readonly logger = new Logger(SteamProcessor.name);

  constructor(
    private readonly steam: SteamService,
    private readonly steamNews: SteamNewsService,
    private readonly steamAchievements: SteamAchievementsService,
  ) {
    super();
  }

  async process(job: Job<SteamSyncJobData>): Promise<unknown> {
    if (job.name !== SteamSyncJob.SYNC_ACCOUNT) return;
    const { userId, full } = job.data;
    try {
      const synced = await this.steam.sync(userId, { full });
      await this.steamNews
        .syncForUser(userId, { limit: 20 })
        .catch((e) => this.logger.warn(`Steam news sync failed for ${userId}: ${e instanceof Error ? e.message : e}`));
      await this.steamAchievements
        .syncForUser(userId, { limit: 10 })
        .catch((e) =>
          this.logger.warn(`Steam achievements sync failed for ${userId}: ${e instanceof Error ? e.message : e}`),
        );
      return synced;
    } catch (err) {
      this.logger.error(
        `Steam sync job ${job.id} for user ${userId} failed: ${err instanceof Error ? err.message : err}`,
      );
      throw err;
    }
  }
}
