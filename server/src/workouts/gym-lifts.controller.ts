import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { GymLiftsService } from './gym-lifts.service.js';
import { EXERCISE_KEYS } from './workouts.constants.js';
import { leaderboardQuerySchema, reviewLiftSchema } from './workouts.schemas.js';
import type { ReviewLiftDto } from './workouts.schemas.js';

@ApiTags('Workouts and records')
@ApiBearerAuth()
@Controller('gyms/:gymId')
export class GymLiftsController {
  constructor(private readonly lifts: GymLiftsService) {}

  @Get('leaderboard')
  @ApiOperation({
    summary: 'The best lifts of one exercise in this gym',
    description:
      'Everyone active in the gym can read it. Heaviest weight first, then reps; equal lifts share a rank. Top 100, and ' +
      '"me" also when further down. Private profiles are shown to nobody but themselves.',
  })
  @ApiQuery({ name: 'exercise', required: true, enum: [...EXERCISE_KEYS] })
  @ApiQuery({ name: 'verified', required: false, enum: ['true', 'false'] })
  @ApiResponse({ status: 200, description: '{ exercise, name, verifiedOnly, items: Entry[], me: Entry | null }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  async leaderboard(
    @Param('gymId') gymId: string,
    @Query('exercise') exercise: string | undefined,
    @Query('verified') verified: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.lifts.leaderboard(user.id, gymId, parseWith(leaderboardQuerySchema, { exercise, verified }));
  }

  @Get('lift-requests')
  @ApiOperation({ summary: 'Lifts waiting to be confirmed (owner or trainer)', description: 'Oldest first, without your own.' })
  @ApiResponse({ status: 200, description: '{ items: LiftRequest[], nextCursor: null }' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  async requests(@Param('gymId') gymId: string, @CurrentUser() user: AuthUser) {
    return this.lifts.requests(user.id, gymId);
  }

  @Post('lift-requests/:liftId/review')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm or decline a lift (owner or trainer)', description: 'Never your own. The person is told.' })
  @ApiBody({ schema: { type: 'object', required: ['approve'], properties: { approve: { type: 'boolean' } } } })
  @ApiResponse({ status: 200, description: '{ liftId, status: VERIFIED | REJECTED }' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN, GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND or LIFT_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'LIFT_ALREADY_REVIEWED' })
  async review(
    @Param('gymId') gymId: string,
    @Param('liftId') liftId: string,
    @Body({ schema: reviewLiftSchema }) body: ReviewLiftDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.lifts.review(user.id, gymId, liftId, body.approve);
  }
}
