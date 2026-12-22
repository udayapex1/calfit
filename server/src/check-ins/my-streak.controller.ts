import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { myCheckInsQuerySchema } from './check-ins.schemas.js';
import { CheckInsService } from './check-ins.service.js';
import { PAUSE_MAX_DAYS } from './streak-pause.js';
import { StreakService } from './streak.service.js';

const pauseSchema = z.strictObject({ days: z.number().int().min(1).max(PAUSE_MAX_DAYS) });

// The signed-in person's own streak and check-ins (one streak per person, across all gyms).
@ApiTags('Check-ins')
@ApiBearerAuth()
@Controller('users/me')
export class MyStreakController {
  constructor(
    private readonly checkIns: CheckInsService,
    private readonly streaks: StreakService,
  ) {}

  @Post('streak/pause')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pause my streak for some days',
    description:
      'From today, or from tomorrow when today is done. Paused days neither count nor break the streak, alone or together. ' +
      'Up to 7 days a month; one pause at a time.',
  })
  @ApiBody({ schema: { type: 'object', required: ['days'], properties: { days: { type: 'integer', minimum: 1, maximum: PAUSE_MAX_DAYS } } } })
  @ApiResponse({ status: 200, description: 'My streak, with pause' })
  @ApiResponse({ status: 409, description: 'STREAK_NOT_ACTIVE, PAUSE_EXISTS or PAUSE_LIMIT' })
  pause(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.streaks.pause(user.id, parseWith(pauseSchema, body).days);
  }

  @Delete('streak/pause')
  @ApiOperation({ summary: 'End my pause now', description: 'Today is no longer paused.' })
  @ApiResponse({ status: 200, description: 'My streak' })
  unpause(@CurrentUser() user: AuthUser) {
    return this.streaks.unpause(user.id);
  }

  @Get('streak')
  @ApiOperation({
    summary: 'My streak and badges',
    description:
      'status: NONE, CHECKED_IN_TODAY, ALIVE (keeps going with a check-in today) or BROKEN (currentStreak 0). ' +
      'The streak counts check-in days. A day when every gym of yours is on holiday is skipped, and one missed day ' +
      'per 7 days is forgiven (restDay.pending is true while one is being relied on).',
  })
  @ApiResponse({
    status: 200,
    description:
      '{ status, currentStreak, longestStreak, totalCheckIns, lastCheckInDate, streakStartDate, checkedInToday, restDay, badges, nextBadge }',
  })
  async streak(@CurrentUser() user: AuthUser) {
    return this.checkIns.myStreak(user.id);
  }

  @Get('check-ins')
  @ApiOperation({ summary: 'My check-ins at every gym, newest first' })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: [{ checkInId, gymId, gymName, date, checkedInAt, source, voided }], nextCursor }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  async myCheckIns(
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.checkIns.myCheckIns(user.id, parseWith(myCheckInsQuerySchema, { limit, cursor }));
  }
}
