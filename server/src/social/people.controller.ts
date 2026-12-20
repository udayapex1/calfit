import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { FeedService } from './feed.service.js';
import { PeopleService } from './people.service.js';
import { CHEER_KINDS } from './social.constants.js';
import { cheerSchema, pageSchema, reportSchema } from './social.schemas.js';
import type { CheerDto, ReportDto } from './social.schemas.js';

export const REPORT_BODY = {
  type: 'object',
  required: ['reason'],
  properties: {
    reason: { type: 'string', enum: ['SPAM', 'INAPPROPRIATE', 'HARASSMENT', 'FAKE_ACCOUNT', 'OTHER'] },
    details: { type: 'string', maxLength: 500 },
  },
};

@ApiTags('Friends and feed')
@ApiBearerAuth()
@ApiResponse({ status: 404, description: 'PERSON_NOT_FOUND: no such person, under 18, or blocked either way' })
@Controller('people/:userId')
export class PeopleController {
  constructor(
    private readonly people: PeopleService,
    private readonly posts: FeedService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'A profile, also my own',
    description:
      'bio and stats are null for a private profile I do not follow; stats also when the person shares no achievements. gyms ' +
      'are named only to friends and to people of the same gym.',
  })
  @ApiResponse({ status: 200, description: 'Profile' })
  profile(@Param('userId') userId: string, @CurrentUser() user: AuthUser) {
    return this.people.profile(user.id, userId);
  }

  @Get('posts')
  @ApiOperation({ summary: 'Activity of one person that I may see, newest first' })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: Post[], nextCursor }' })
  ofPerson(
    @Param('userId') userId: string,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.posts.ofPerson(user.id, userId, parseWith(pageSchema, { limit, cursor }));
  }

  @Get('followers')
  @ApiOperation({ summary: 'Followers', description: 'Empty for a private profile I do not follow.' })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: Person[], nextCursor }' })
  followers(
    @Param('userId') userId: string,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.people.connections(user.id, userId, 'followers', parseWith(pageSchema, { limit, cursor }));
  }

  @Get('following')
  @ApiOperation({ summary: 'Who this person follows', description: 'Empty for a private profile I do not follow.' })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: Person[], nextCursor }' })
  following(
    @Param('userId') userId: string,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.people.connections(user.id, userId, 'following', parseWith(pageSchema, { limit, cursor }));
  }

  @Put('follow')
  @ApiOperation({ summary: 'Follow, or ask to follow a private profile' })
  @ApiResponse({ status: 200, description: 'Person; relation.follow is FOLLOWING or REQUESTED' })
  @ApiResponse({ status: 403, description: 'SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 409, description: 'CANNOT_FOLLOW_YOURSELF or TOO_MANY_FOLLOWING' })
  follow(@Param('userId') userId: string, @CurrentUser() user: AuthUser) {
    return this.people.follow(user.id, userId);
  }

  @Delete('follow')
  @ApiOperation({ summary: 'Stop following, or take back a request' })
  @ApiResponse({ status: 200, description: 'Person' })
  unfollow(@Param('userId') userId: string, @CurrentUser() user: AuthUser) {
    return this.people.unfollow(user.id, userId);
  }

  @Delete('follower')
  @ApiOperation({ summary: 'Remove someone from my followers', description: 'They are not told.' })
  @ApiResponse({ status: 200, description: 'Person' })
  removeFollower(@Param('userId') userId: string, @CurrentUser() user: AuthUser) {
    return this.people.removeFollower(user.id, userId);
  }

  @Post('cheer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a friend encouragement', description: 'One a day to each friend, with a fixed message.' })
  @ApiBody({ schema: { type: 'object', required: ['kind'], properties: { kind: { type: 'string', enum: [...CHEER_KINDS] } } } })
  @ApiResponse({ status: 200, description: '{ sent: true }' })
  @ApiResponse({ status: 403, description: 'NOT_FRIENDS or SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 409, description: 'ALREADY_CHEERED' })
  cheer(@Param('userId') userId: string, @Body({ schema: cheerSchema }) body: CheerDto, @CurrentUser() user: AuthUser) {
    return this.people.cheer(user.id, userId, body.kind);
  }

  @Put('block')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Block', description: 'Ends the following both ways and hides each from the other. They are not told.' })
  @ApiResponse({ status: 204, description: 'Blocked' })
  async block(@Param('userId') userId: string, @CurrentUser() user: AuthUser): Promise<void> {
    await this.people.block(user.id, userId);
  }

  @Delete('block')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unblock', description: 'Does not bring the following back.' })
  @ApiResponse({ status: 204, description: 'Not blocked any more' })
  async unblock(@Param('userId') userId: string, @CurrentUser() user: AuthUser): Promise<void> {
    await this.people.unblock(user.id, userId);
  }

  @Post('report')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Report a person to CALFIT' })
  @ApiBody({ schema: REPORT_BODY })
  @ApiResponse({ status: 200, description: '{ received: true }' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_REPORTS' })
  report(@Param('userId') userId: string, @Body({ schema: reportSchema }) body: ReportDto, @CurrentUser() user: AuthUser) {
    return this.people.reportPerson(user.id, userId, body);
  }
}
