import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { ClientInfo } from '../auth/client-info.decorator.js';
import type { ClientDetails } from '../auth/client-info.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { FeedService } from './feed.service.js';
import { PeopleService } from './people.service.js';
import { answerRequestSchema, feedSchema, searchSchema, sharingSchema } from './social.schemas.js';
import type { AnswerRequestDto, SharingDto } from './social.schemas.js';

@ApiTags('Friends and feed')
@ApiBearerAuth()
@Controller('users/me')
export class MySocialController {
  constructor(
    private readonly people: PeopleService,
    private readonly posts: FeedService,
  ) {}

  @Get('feed')
  @ApiOperation({
    summary: 'Activity of the people I follow, or of my gyms',
    description:
      'following: records and badges of people I follow, check-ins of friends (both follow each other) who share them, and ' +
      'my own. gym: new records of people with a public profile in my gyms. A page can hold fewer items than asked; only ' +
      'nextCursor = null means the end.',
  })
  @ApiQuery({ name: 'scope', required: false, enum: ['following', 'gym'] })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: Post[], nextCursor }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  feed(
    @Query('scope') scope: string | undefined,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.posts.feed(user.id, parseWith(feedSchema, { scope, limit, cursor }));
  }

  @Get('people/search')
  @ApiOperation({
    summary: 'Find people',
    description:
      'By part of a name, username or gym: public profiles in my gyms, that chose to be found or joined the city board, and people I follow. An exact ' +
      'username finds anyone. Never people under 18, and never by phone number. At most 30.',
  })
  @ApiQuery({ name: 'q', required: true, example: 'riya' })
  @ApiResponse({ status: 200, description: '{ items: Person[] }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  search(@Query('q') q: string | undefined, @CurrentUser() user: AuthUser) {
    return this.people.search(user.id, parseWith(searchSchema, { q }).q);
  }

  @Get('people/suggestions')
  @ApiOperation({ summary: 'People in my gyms that I do not follow yet' })
  @ApiResponse({ status: 200, description: '{ items: Person[] }' })
  suggestions(@CurrentUser() user: AuthUser) {
    return this.people.suggestions(user.id);
  }

  @Get('follow-requests')
  @ApiOperation({ summary: 'People who asked to follow me', description: 'Only a private profile gets requests.' })
  @ApiResponse({ status: 200, description: '{ items: Person[] }' })
  requests(@CurrentUser() user: AuthUser) {
    return this.people.requests(user.id);
  }

  @Post('follow-requests/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept or decline a follow request', description: 'A declined person is not told.' })
  @ApiBody({ schema: { type: 'object', required: ['accept'], properties: { accept: { type: 'boolean' } } } })
  @ApiResponse({ status: 200, description: 'Person' })
  @ApiResponse({ status: 404, description: 'FOLLOW_REQUEST_NOT_FOUND or PERSON_NOT_FOUND' })
  answer(
    @Param('userId') userId: string,
    @Body({ schema: answerRequestSchema }) body: AnswerRequestDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.people.answerRequest(user.id, userId, body.accept);
  }

  @Get('blocked')
  @ApiOperation({ summary: 'People I blocked' })
  @ApiResponse({ status: 200, description: '{ items: [{ userId, name, username, avatarUrl }] }' })
  blocked(@CurrentUser() user: AuthUser) {
    return this.people.blocked(user.id);
  }

  @Get('sharing')
  @ApiOperation({ summary: 'What I share' })
  @ApiResponse({ status: 200, description: '{ shareAchievements, shareCheckIns, isDiscoverable }' })
  sharing(@CurrentUser() user: AuthUser) {
    return this.people.sharing(user.id);
  }

  @Patch('sharing')
  @ApiOperation({
    summary: 'Change what I share',
    description:
      'shareAchievements (on by default): records and badges in the feed and on my profile. shareCheckIns (off by default): ' +
      'friends see when I check in. isDiscoverable (off by default): people outside my gyms can find me by name. ' +
      'Switching something off also hides what was shared before.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { shareAchievements: { type: 'boolean' }, shareCheckIns: { type: 'boolean' }, isDiscoverable: { type: 'boolean' } },
    },
  })
  @ApiResponse({ status: 200, description: '{ shareAchievements, shareCheckIns, isDiscoverable }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, description: 'SOCIAL_ADULTS_ONLY' })
  setSharing(@Body({ schema: sharingSchema }) body: SharingDto, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    return this.people.setSharing(user.id, body, client.ip);
  }
}
