import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { chatSettingSchema, groupChallengeSchema, pageSchema, saySchema } from './community.schemas.js';
import { CommunityService } from './community.service.js';
import { GroupChallengesService } from './group-challenges.service.js';

@ApiTags('Community')
@ApiBearerAuth()
@Controller()
export class CommunityController {
  constructor(
    private readonly community: CommunityService,
    private readonly challenges: GroupChallengesService,
  ) {}

  @Get('gyms/:gymId/community')
  @ApiOperation({ summary: "A gym's community page", description: 'Members, mutuals, the latest notice, and whether I can write in the chat. Active adult members only.' })
  @ApiResponse({ status: 200, description: 'CommunityPage' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  page(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string) {
    return this.community.page(user.id, gymId);
  }

  @Get('gyms/:gymId/community/members')
  @ApiOperation({ summary: 'Members of the gym: mutuals first, then by streak' })
  @ApiResponse({ status: 200, description: '{ items: CommunityMember[], total }' })
  members(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string) {
    return this.community.members(user.id, gymId);
  }

  @Get('gyms/:gymId/community/messages')
  @ApiOperation({ summary: 'The gym chat, oldest first', description: 'Without a query: the newest page. after: newer ones, for polling. before: the page before.' })
  @ApiQuery({ name: 'after', required: false, type: String })
  @ApiQuery({ name: 'before', required: false, type: String })
  @ApiResponse({ status: 200, description: '{ items: CommunityMessage[], hasMore }' })
  messages(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Query('after') after?: string, @Query('before') before?: string) {
    return this.community.messages(user.id, gymId, parseWith(pageSchema, { after, before }));
  }

  @Post('gyms/:gymId/community/messages')
  @ApiOperation({ summary: 'Write in the gym chat', description: 'Members while the owner allows it (COMMUNITY_CHAT_CLOSED); the owner and trainers always.' })
  @ApiBody({ schema: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 1000 } } } })
  @ApiResponse({ status: 201, description: 'CommunityMessage' })
  send(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Body() body: unknown) {
    return this.community.send(user.id, gymId, parseWith(saySchema, body).text);
  }

  @Post('gyms/:gymId/community/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark the gym chat read' })
  async read(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string) {
    await this.community.read(user.id, gymId);
  }

  @Delete('gyms/:gymId/community/messages/:messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a message: my own, or any for the owner and trainers' })
  async remove(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Param('messageId') messageId: string) {
    await this.community.remove(user.id, gymId, messageId);
  }

  @Post('gyms/:gymId/community/messages/:messageId/report')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Report a message', description: 'Hidden for me at once, and for everyone after a few reports.' })
  @ApiResponse({ status: 200, description: '{ received: true }' })
  report(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Param('messageId') messageId: string) {
    return this.community.report(user.id, gymId, messageId);
  }

  @Put('gyms/:gymId/community/chat')
  @ApiOperation({ summary: 'Let members write in the chat, or not', description: 'The owner only (NOT_GYM_ADMIN).' })
  @ApiBody({ schema: { type: 'object', required: ['allowed'], properties: { allowed: { type: 'boolean' } } } })
  @ApiResponse({ status: 200, description: '{ allowed }' })
  setChat(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Body() body: unknown) {
    return this.community.setChat(user.id, gymId, parseWith(chatSettingSchema, body).allowed);
  }

  // ---------------------------------------------------------------- group challenges

  @Get('users/me/group-challenges')
  @ApiOperation({ summary: 'Group challenges I can see', description: "My gyms' and my friends' challenges, running or ended in the last 7 days. gymId: one gym only." })
  @ApiQuery({ name: 'gymId', required: false, type: String })
  @ApiResponse({ status: 200, description: '{ items: GroupChallenge[] }' })
  list(@CurrentUser() user: AuthUser, @Query('gymId') gymId?: string) {
    return this.challenges.list(user.id, gymId);
  }

  @Post('users/me/group-challenges')
  @ApiOperation({ summary: 'Start a group challenge, from today', description: 'scope GYM (with gymId) or FRIENDS. CHECK_INS with a goal (one rest day a week left), or LIFT with an exercise. 7, 14 or 30 days.' })
  @ApiBody({ schema: { type: 'object', required: ['scope', 'kind', 'days'], properties: { scope: { type: 'string', enum: ['GYM', 'FRIENDS'] }, gymId: { type: 'string' }, kind: { type: 'string', enum: ['CHECK_INS', 'LIFT'] }, goal: { type: 'integer' }, exercise: { type: 'string' }, days: { type: 'integer', enum: [7, 14, 30] } } } })
  @ApiResponse({ status: 201, description: 'GroupChallenge' })
  create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.challenges.create(user.id, parseWith(groupChallengeSchema, body));
  }

  @Get('group-challenges/:challengeId')
  @ApiOperation({ summary: 'One group challenge with everyone, best first' })
  @ApiResponse({ status: 200, description: 'GroupChallenge' })
  @ApiResponse({ status: 404, description: 'CHALLENGE_NOT_FOUND' })
  one(@CurrentUser() user: AuthUser, @Param('challengeId') challengeId: string) {
    return this.challenges.one(user.id, challengeId);
  }

  @Post('group-challenges/:challengeId/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Join a running group challenge' })
  @ApiResponse({ status: 200, description: 'GroupChallenge' })
  join(@CurrentUser() user: AuthUser, @Param('challengeId') challengeId: string) {
    return this.challenges.join(user.id, challengeId);
  }

  @Delete('group-challenges/:challengeId/join')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave a group challenge' })
  async leave(@CurrentUser() user: AuthUser, @Param('challengeId') challengeId: string) {
    await this.challenges.leave(user.id, challengeId);
  }

  @Delete('group-challenges/:challengeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my group challenge' })
  async removeChallenge(@CurrentUser() user: AuthUser, @Param('challengeId') challengeId: string) {
    await this.challenges.remove(user.id, challengeId);
  }
}
