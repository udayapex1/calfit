import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { ApiBodyOptions } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { CirclesService } from './circles.service.js';
import { answerSchema, inviteSchema } from './together.schemas.js';

const USER: ApiBodyOptions = { schema: { type: 'object', required: ['userId'], properties: { userId: { type: 'string', format: 'uuid' } } } };

@ApiTags('Homie circles')
@ApiBearerAuth()
@Controller('users/me/circle')
export class CirclesController {
  constructor(private readonly circles: CirclesService) {}

  @Get()
  @ApiOperation({
    summary: 'My circle, invites both ways, and the circles I am in',
    description:
      'The homie streak goes up by one on each day the owner and every homie check in. One day that is not complete ' +
      'resets it to 0; days a homie\'s gyms were all closed are safe. people is the ring: today\'s check-ins first, in order.',
  })
  @ApiResponse({ status: 200, description: '{ circle: Circle, invited: CircleInvite[], incoming: CircleInvite[], memberOf: Circle[] }' })
  mine(@CurrentUser() user: AuthUser) {
    return this.circles.mine(user.id);
  }

  @Post('invites')
  @ApiOperation({ summary: 'Invite someone into my circle', description: 'They get a notification and an email, and must say yes.' })
  @ApiBody(USER)
  @ApiResponse({ status: 201, description: '{ status: PENDING, inviteId }' })
  @ApiResponse({ status: 403, description: 'SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 409, description: 'ALREADY_IN_CIRCLE' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_INVITES' })
  invite(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.circles.invite(user.id, parseWith(inviteSchema, body).userId);
  }

  @Post('invites/:inviteId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Say yes or no to an invite into someone\'s circle' })
  @ApiBody({ schema: { type: 'object', required: ['accept'], properties: { accept: { type: 'boolean' } } } })
  @ApiResponse({ status: 200, description: '{ status: ACCEPTED | DECLINED, inviteId, circle: Circle | null }' })
  @ApiResponse({ status: 404, description: 'INVITE_NOT_FOUND' })
  answer(@CurrentUser() user: AuthUser, @Param('inviteId') inviteId: string, @Body() body: unknown) {
    return this.circles.answer(user.id, inviteId, parseWith(answerSchema, body).accept);
  }

  @Delete('invites/:inviteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take back an invite I sent' })
  cancel(@CurrentUser() user: AuthUser, @Param('inviteId') inviteId: string) {
    return this.circles.cancelInvite(user.id, inviteId);
  }

  @Delete('members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take a homie out of my circle', description: 'When they had not checked in today, today can still complete, without +1.' })
  @ApiResponse({ status: 404, description: 'NOT_IN_CIRCLE' })
  remove(@CurrentUser() user: AuthUser, @Param('userId') userId: string) {
    return this.circles.remove(user.id, userId);
  }

  @Delete('memberships/:ownerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave someone\'s circle' })
  @ApiResponse({ status: 404, description: 'NOT_IN_CIRCLE' })
  leave(@CurrentUser() user: AuthUser, @Param('ownerId') ownerId: string) {
    return this.circles.leave(user.id, ownerId);
  }

  @Post('pokes')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Poke a homie who has not checked in today', description: 'Once a day per homie; again only answers again: true.' })
  @ApiBody(USER)
  @ApiResponse({ status: 200, description: '{ poked: true, again: boolean }' })
  @ApiResponse({ status: 404, description: 'NOT_IN_CIRCLE' })
  @ApiResponse({ status: 409, description: 'ALREADY_IN' })
  poke(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.circles.poke(user.id, parseWith(inviteSchema, body).userId);
  }
}
