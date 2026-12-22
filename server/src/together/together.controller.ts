import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { ApiBodyOptions } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { EXERCISE_KEYS } from '../workouts/workouts.constants.js';
import { BuddiesService } from './buddies.service.js';
import { ChallengesService } from './challenges.service.js';
import { CHALLENGE_DAYS } from './together.constants.js';
import { answerSchema, challengeSchema, codeSchema, inviteSchema } from './together.schemas.js';

const ANSWER: ApiBodyOptions = { schema: { type: 'object', required: ['accept'], properties: { accept: { type: 'boolean' } } } };

@ApiTags('Streaks together and challenges')
@ApiBearerAuth()
@Controller('users/me')
export class TogetherController {
  constructor(
    private readonly buddies: BuddiesService,
    private readonly challenges: ChallengesService,
  ) {}

  @Get('buddies')
  @ApiOperation({
    summary: 'My streaks together, invites and my code',
    description:
      'A day counts when both check in. One day in a row without a shared check-in is forgiven, and paused days are ' +
      'skipped. endsToday: it ends unless both check in today.',
  })
  @ApiResponse({ status: 200, description: '{ items: Buddy[], incoming: Invite[], outgoing: Invite[], code: { code, expiresAt } | null }' })
  buddiesList(@CurrentUser() user: AuthUser) {
    return this.buddies.list(user.id);
  }

  @Post('buddies/code')
  @ApiOperation({ summary: 'A new 6-digit code for a friend to enter', description: 'Lasts 24 hours; an earlier code stops working.' })
  @ApiResponse({ status: 201, description: '{ code, expiresAt }' })
  @ApiResponse({ status: 403, description: 'SOCIAL_ADULTS_ONLY' })
  newCode(@CurrentUser() user: AuthUser) {
    return this.buddies.newCode(user.id);
  }

  @Post('buddies/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Start a streak together with a friend's code" })
  @ApiBody({ schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', example: '482913' } } } })
  @ApiResponse({ status: 200, description: 'Buddy' })
  @ApiResponse({ status: 404, description: 'INVITE_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'OWN_CODE' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_BUDDIES' })
  join(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.buddies.join(user.id, parseWith(codeSchema, body).code);
  }

  @Post('buddies/invites')
  @ApiOperation({ summary: 'Invite a friend to a streak together', description: 'They get a notification and an email. If they invited me already, this says yes.' })
  @ApiBody({ schema: { type: 'object', required: ['userId'], properties: { userId: { type: 'string', format: 'uuid' } } } })
  @ApiResponse({ status: 201, description: '{ status: PENDING | ACCEPTED, inviteId, buddy: Buddy | null }' })
  @ApiResponse({ status: 403, description: 'FRIENDS_ONLY or SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 409, description: 'ALREADY_TOGETHER' })
  invite(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.buddies.invite(user.id, parseWith(inviteSchema, body).userId);
  }

  @Post('buddies/invites/:inviteId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Say yes or no to an invite' })
  @ApiBody(ANSWER)
  @ApiResponse({ status: 200, description: '{ status: ACCEPTED | DECLINED, inviteId, buddy: Buddy | null }' })
  @ApiResponse({ status: 404, description: 'INVITE_NOT_FOUND' })
  answerInvite(@CurrentUser() user: AuthUser, @Param('inviteId') inviteId: string, @Body() body: unknown) {
    return this.buddies.answer(user.id, inviteId, parseWith(answerSchema, body).accept);
  }

  @Delete('buddies/invites/:inviteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take back an invite or a code I made' })
  cancelInvite(@CurrentUser() user: AuthUser, @Param('inviteId') inviteId: string) {
    return this.buddies.cancelInvite(user.id, inviteId);
  }

  @Delete('buddies/:buddyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'End a streak together', description: 'The other person is not told.' })
  @ApiResponse({ status: 404, description: 'BUDDY_NOT_FOUND' })
  end(@CurrentUser() user: AuthUser, @Param('buddyId') buddyId: string) {
    return this.buddies.end(user.id, buddyId);
  }

  @Get('challenges')
  @ApiOperation({ summary: 'My challenges: waiting, running and ended in the last 30 days' })
  @ApiResponse({ status: 200, description: '{ items: Challenge[] }' })
  challengeList(@CurrentUser() user: AuthUser) {
    return this.challenges.list(user.id);
  }

  @Post('challenges')
  @ApiOperation({
    summary: 'Challenge a friend',
    description: 'CHECK_INS: most check-in days. LIFT: the best set of one exercise. 3, 7 or 14 days from when they accept.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['userId', 'kind', 'days'],
      properties: {
        userId: { type: 'string', format: 'uuid' },
        kind: { type: 'string', enum: ['CHECK_INS', 'LIFT'] },
        exercise: { type: 'string', enum: [...EXERCISE_KEYS] },
        days: { type: 'integer', enum: [...CHALLENGE_DAYS] },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Challenge' })
  @ApiResponse({ status: 403, description: 'FRIENDS_ONLY or SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 409, description: 'CHALLENGE_EXISTS' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_CHALLENGES' })
  challenge(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.challenges.create(user.id, parseWith(challengeSchema, body));
  }

  @Post('challenges/:challengeId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept or decline a challenge' })
  @ApiBody(ANSWER)
  @ApiResponse({ status: 200, description: 'Challenge' })
  @ApiResponse({ status: 404, description: 'CHALLENGE_NOT_FOUND' })
  answerChallenge(@CurrentUser() user: AuthUser, @Param('challengeId') challengeId: string, @Body() body: unknown) {
    return this.challenges.answer(user.id, challengeId, parseWith(answerSchema, body).accept);
  }

  @Delete('challenges/:challengeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take back a challenge that was not answered yet' })
  cancelChallenge(@CurrentUser() user: AuthUser, @Param('challengeId') challengeId: string) {
    return this.challenges.cancel(user.id, challengeId);
  }
}
