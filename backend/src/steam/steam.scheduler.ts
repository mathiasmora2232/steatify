import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { STEAM_SYNC_QUEUE, SteamSyncJob, SteamSyncJobData } from './steam.constants';

/**
 * Enqueues periodic Steam sync jobs into BullMQ instead of looping sequentially
 * inside the HTTP process. Playtime changes slowly, so every 6h is plenty;
 * jobId bucketing prevents duplicate jobs on overlapping ticks.
 */
@Injectable()
export class SteamScheduler {
  private readonly logger = new Logger(SteamScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(STEAM_SYNC_QUEUE) private readonly queue: Queue<SteamSyncJobData>,
  ) {}

  @Cron(CronExpression.EVERY_6_HOURS)
  async syncAll(): Promise<void> {
    const accounts = await this.prisma.steamAccount.findMany({ select: { userId: true } });
    if (accounts.length === 0) return;

    const bucket = Math.floor(Date.now() / (6 * 3_600_000));
    await this.queue.addBulk(
      accounts.map((a) => ({
        name: SteamSyncJob.SYNC_ACCOUNT,
        data: { userId: a.userId, reason: 'cron' as const },
        opts: {
          jobId: `steam:${a.userId}:${bucket}`,
          attempts: 3,
          backoff: { type: 'exponential', delay: 60_000 },
          removeOnComplete: 50,
          removeOnFail: 100,
        },
      })),
    );
    this.logger.log(`Steam auto-sync enqueued: ${accounts.length} accounts`);
  }
}
