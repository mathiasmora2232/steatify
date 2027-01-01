import { Module } from '@nestjs/common';
import { SteamController } from './steam.controller';
import { SteamService } from './steam.service';
import { SteamApiService } from './steam-api.service';
import { SteamNewsService } from './steam-news.service';
import { SteamScheduler } from './steam.scheduler';
import { MusicEventsModule } from '../events/music-events.module';
import { MlModule } from '../ml/ml.module';

@Module({
  imports: [MusicEventsModule, MlModule],
  controllers: [SteamController],
  providers: [SteamService, SteamApiService, SteamNewsService, SteamScheduler],
  exports: [SteamService, SteamNewsService],
})
export class SteamModule {}
