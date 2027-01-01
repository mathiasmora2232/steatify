import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SteamController } from './steam.controller';
import { SteamService } from './steam.service';
import { SteamApiService } from './steam-api.service';
import { SteamNewsService } from './steam-news.service';
import { SteamAchievementsService } from './steam-achievements.service';
import { SteamScheduler } from './steam.scheduler';
import { SteamProcessor } from './steam.processor';
import { STEAM_SYNC_QUEUE } from './steam.constants';
import { MusicEventsModule } from '../events/music-events.module';
import { MlModule } from '../ml/ml.module';

@Module({
  imports: [MusicEventsModule, MlModule, BullModule.registerQueue({ name: STEAM_SYNC_QUEUE })],
  controllers: [SteamController],
  providers: [
    SteamService,
    SteamApiService,
    SteamNewsService,
    SteamAchievementsService,
    SteamScheduler,
    SteamProcessor,
  ],
  exports: [SteamService, SteamNewsService, SteamAchievementsService],
})
export class SteamModule {}
