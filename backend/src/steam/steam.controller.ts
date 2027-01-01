import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsString, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/jwt.strategy';
import { SteamService } from './steam.service';
import { SteamApiService } from './steam-api.service';
import { SteamNewsService } from './steam-news.service';
import { SteamAchievementsService } from './steam-achievements.service';

class LinkSteamDto {
  @IsString()
  @MinLength(2)
  input!: string;
}

class TrackGameDto {
  @IsBoolean()
  tracked!: boolean;
}

@UseGuards(JwtAuthGuard)
@Controller('steam')
export class SteamController {
  constructor(
    private readonly steam: SteamService,
    private readonly api: SteamApiService,
    private readonly news: SteamNewsService,
    private readonly achievements: SteamAchievementsService,
  ) {}

  /** Whether the server has a Steam key configured at all. */
  @Get('available')
  available() {
    return { available: this.api.hasKey() };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.steam.me(user.id);
  }

  /** Aggregated dashboard payload (single request instead of ~9 parallel calls). */
  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.steam.dashboard(user.id);
  }

  /** Link by SteamID64, vanity name, or profile URL; runs an initial sync. */
  @Post('link')
  link(@CurrentUser() user: AuthUser, @Body() dto: LinkSteamDto) {
    return this.steam.link(user.id, dto.input);
  }

  @Post('sync')
  sync(@CurrentUser() user: AuthUser, @Query('full') full?: string) {
    return this.steam.sync(user.id, { full: full === 'true' || full === '1' });
  }

  @Get('sync-debug')
  syncDebug(@CurrentUser() user: AuthUser) {
    return this.steam.syncDebug(user.id);
  }

  @Get('snapshot')
  snapshot(@CurrentUser() user: AuthUser) {
    return this.steam.snapshot(user.id);
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.steam.stats(user.id);
  }

  @Get('genres')
  genres(@CurrentUser() user: AuthUser) {
    return this.steam.genreBreakdown(user.id);
  }

  @Get('economy')
  economy(@CurrentUser() user: AuthUser) {
    return this.steam.economy(user.id);
  }

  @Get('evolution')
  evolution(@CurrentUser() user: AuthUser) {
    return this.steam.evolution(user.id);
  }

  @Get('momentum')
  momentum(@CurrentUser() user: AuthUser) {
    return this.steam.momentum(user.id);
  }

  @Get('insight')
  insight(@CurrentUser() user: AuthUser) {
    return this.steam.gamerInsight(user.id);
  }

  @Get('games')
  games(@CurrentUser() user: AuthUser) {
    return this.steam.topGames(user.id, 100);
  }

  /** Full owned-games library (searched/sorted client-side). */
  @Get('library')
  library(@CurrentUser() user: AuthUser) {
    return this.steam.library(user.id);
  }

  @Get('game/:appId')
  game(@CurrentUser() user: AuthUser, @Param('appId', ParseIntPipe) appId: number) {
    return this.steam.game(user.id, appId);
  }

  /** Recent game updates across owned games + missed updates since last session. */
  @Get('updates')
  updates(
    @CurrentUser() user: AuthUser,
    @Query('days') days?: string,
    @Query('onlyUpdates') onlyUpdates?: string,
  ) {
    const d = Number(days);
    return this.news.overview(user.id, {
      days: Number.isFinite(d) && d > 0 ? d : 30,
      onlyUpdates: onlyUpdates !== 'false' && onlyUpdates !== '0',
    });
  }

  /** Refresh Steam announcements/updates for prioritized owned games (or one appId). */
  @Post('updates/refresh')
  refreshUpdates(
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
    @Query('appId') appId?: string,
    @Query('force') force?: string,
  ) {
    const nLimit = Number(limit);
    const nAppId = Number(appId);
    return this.news.syncForUser(user.id, {
      appId: Number.isFinite(nAppId) && nAppId > 0 ? nAppId : undefined,
      limit: Number.isFinite(nLimit) && nLimit > 0 ? nLimit : 25,
      force: force === 'true' || force === '1',
    });
  }

  /** Official Steam announcements/updates + count since last played for one game. */
  @Get('game/:appId/news')
  gameNews(
    @CurrentUser() user: AuthUser,
    @Param('appId', ParseIntPipe) appId: number,
    @Query('refresh') refresh?: string,
  ) {
    return this.news.gameNews(user.id, appId, {
      refresh: refresh === 'true' || refresh === '1',
    });
  }

  /** Enable/disable update notifications for an owned game. */
  @Patch('game/:appId/track')
  trackGame(
    @CurrentUser() user: AuthUser,
    @Param('appId', ParseIntPipe) appId: number,
    @Body() dto: TrackGameDto,
  ) {
    return this.news.setTrack(user.id, appId, dto.tracked);
  }

  /** Steam achievement overview + historical unlock timeline across owned games. */
  @Get('achievements')
  steamAchievements(@CurrentUser() user: AuthUser) {
    return this.achievements.overview(user.id);
  }

  /** Refresh Steam achievements for prioritized played games (or one appId). */
  @Post('achievements/refresh')
  refreshAchievements(
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
    @Query('appId') appId?: string,
    @Query('force') force?: string,
  ) {
    const nLimit = Number(limit);
    const nAppId = Number(appId);
    return this.achievements.syncForUser(user.id, {
      appId: Number.isFinite(nAppId) && nAppId > 0 ? nAppId : undefined,
      limit: Number.isFinite(nLimit) && nLimit > 0 ? nLimit : 15,
      force: force === 'true' || force === '1',
    });
  }

  /** Full achievement list & unlock history for a single owned game. */
  @Get('game/:appId/achievements')
  gameAchievements(
    @CurrentUser() user: AuthUser,
    @Param('appId', ParseIntPipe) appId: number,
    @Query('refresh') refresh?: string,
  ) {
    return this.achievements.gameAchievements(user.id, appId, {
      refresh: refresh === 'true' || refresh === '1',
    });
  }

  /** Backlog analysis (never-played, barely-touched, completion). */
  @Get('backlog')
  backlog(@CurrentUser() user: AuthUser) {
    return this.steam.backlog(user.id);
  }
}
