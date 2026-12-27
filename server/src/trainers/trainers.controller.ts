import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth.types.js';
import { ClientInfo } from '../auth/client-info.decorator.js';
import type { ClientDetails } from '../auth/client-info.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { TrainerGroupsService } from './trainer-groups.service.js';
import { assignedMembersQuerySchema, createGroupSchema, groupMembersSchema, inviteTrainerSchema, listTrainersQuerySchema, updateGroupSchema } from './trainers.schemas.js';
import type { InviteTrainerDto } from './trainers.schemas.js';
import { TrainersService } from './trainers.service.js';

// Every route is protected (no @Public()). Staff writes are refused in read-only and suspended gyms.
@ApiTags('Trainers')
@ApiBearerAuth()
@Controller('gyms/:gymId')
export class TrainersController {
  constructor(
    private readonly trainers: TrainersService,
    private readonly groups: TrainerGroupsService,
  ) {}

  @Post('trainers')
  @ApiOperation({
    summary: 'Invite a trainer (owner)',
    description:
      "A name with an email, a phone or both. With an email an invitation email is sent; the person signs in with Google " +
      "with that address (or verifies that phone) and accepts in the app. Someone with an account also gets a notice. " +
      "A removed trainer's row is reused.",
  })
  @ApiBody({ schema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, email: { type: 'string', example: 'coach@example.com' }, phone: { type: 'string', example: '+919876543210' } } } })
  @ApiResponse({ status: 201, description: 'TrainerItem' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN, GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'TRAINER_EXISTS or TRAINER_IS_OWNER' })
  async invite(
    @Param('gymId') gymId: string,
    @Body({ schema: inviteTrainerSchema }) body: InviteTrainerDto,
    @CurrentUser() user: AuthUser,
    @ClientInfo() client: ClientDetails,
  ) {
    return this.trainers.invite(user.id, gymId, body, client.ip);
  }

  @Get('trainers')
  @ApiOperation({ summary: 'List trainers (owner)', description: 'Default: ACTIVE and INVITED, by name. Page with nextCursor.' })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'INVITED', 'REMOVED'] })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: TrainerItem[], nextCursor }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND' })
  async list(
    @Param('gymId') gymId: string,
    @Query('status') status: string | undefined,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.trainers.list(user.id, gymId, parseWith(listTrainersQuerySchema, { status, limit, cursor }));
  }

  @Delete('trainers/:trainerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a trainer (owner)',
    description: "Their member assignments are deleted. Templates they wrote and plans they sent are kept.",
  })
  @ApiResponse({ status: 204, description: 'Removed' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN, GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND or TRAINER_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'TRAINER_NOT_REMOVABLE' })
  async remove(
    @Param('gymId') gymId: string,
    @Param('trainerId') trainerId: string,
    @CurrentUser() user: AuthUser,
    @ClientInfo() client: ClientDetails,
  ): Promise<void> {
    await this.trainers.remove(user.id, gymId, trainerId, client.ip);
  }

  @Post('trainer-invitation/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Accept a trainer invitation (the invited person)',
    description: 'Refused with GYM_READ_ONLY or GYM_SUSPENDED when the gym cannot accept changes.',
  })
  @ApiResponse({ status: 200, description: '{ gymId, gymName, status: "ACTIVE" }' })
  @ApiResponse({ status: 403, description: 'GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'INVITATION_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'ALREADY_TRAINER' })
  async accept(@Param('gymId') gymId: string, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    return this.trainers.accept(user.id, gymId, client.ip);
  }

  @Put('trainers/:trainerId/members/:memberId')
  @ApiOperation({
    summary: 'Assign a member to a trainer (owner)',
    description: 'Both must be ACTIVE. 201 when assigned now; 200 with created: false when already assigned.',
  })
  @ApiResponse({ status: 201, description: '{ trainerId, memberId, assignedAt, created: true }' })
  @ApiResponse({ status: 200, description: '{ trainerId, memberId, assignedAt, created: false }' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN, GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND, TRAINER_NOT_FOUND or MEMBER_NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'TRAINER_NOT_ACTIVE or MEMBER_NOT_ACTIVE' })
  async assign(
    @Param('gymId') gymId: string,
    @Param('trainerId') trainerId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthUser,
    @ClientInfo() client: ClientDetails,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.trainers.assign(user.id, gymId, trainerId, memberId, client.ip);
    res.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
    return result;
  }

  @Delete('trainers/:trainerId/members/:memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unassign a member from a trainer (owner)' })
  @ApiResponse({ status: 204, description: 'Unassigned' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN, GYM_READ_ONLY or GYM_SUSPENDED' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND, TRAINER_NOT_FOUND or TRAINER_ASSIGNMENT_NOT_FOUND' })
  async unassign(
    @Param('gymId') gymId: string,
    @Param('trainerId') trainerId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthUser,
    @ClientInfo() client: ClientDetails,
  ): Promise<void> {
    await this.trainers.unassign(user.id, gymId, trainerId, memberId, client.ip);
  }

  @Get('trainers/:trainerId/members')
  @ApiOperation({
    summary: "A trainer's assigned members (owner, or that trainer)",
    description: 'Given one by one (direct) or through the trainer\'s groups (groups: their names). A trainer uses "me" as trainerId. Only ACTIVE members, by name. No phone numbers.',
  })
  @ApiParam({ name: 'trainerId', description: 'A trainer id, or "me"' })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: [{ memberId, userId, name, username, avatarUrl, assignedAt, direct, groups }], nextCursor }' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, description: 'GYM_FORBIDDEN' })
  @ApiResponse({ status: 404, description: 'GYM_NOT_FOUND or TRAINER_NOT_FOUND' })
  async assignedMembers(
    @Param('gymId') gymId: string,
    @Param('trainerId') trainerId: string,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.trainers.assignedMembers(user.id, gymId, trainerId, parseWith(assignedMembersQuerySchema, { limit, cursor }));
  }

  @Post('trainers/:trainerId/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send the invitation again (owner)', description: 'The email, and the notice for someone with an account. Once every 5 minutes.' })
  @ApiResponse({ status: 200, description: '{ sent: true }' })
  @ApiResponse({ status: 404, description: 'TRAINER_NOT_FOUND or INVITATION_NOT_FOUND' })
  @ApiResponse({ status: 429, description: 'INVITE_SENT_RECENTLY' })
  resend(@Param('gymId') gymId: string, @Param('trainerId') trainerId: string, @CurrentUser() user: AuthUser) {
    return this.trainers.resend(user.id, gymId, trainerId);
  }

  // ---------------------------------------------------------------- groups

  @Get('trainer-groups')
  @ApiOperation({ summary: 'Groups of members, each with one trainer (owner)', description: 'By name. memberCount counts ACTIVE members.' })
  @ApiResponse({ status: 200, description: '{ items: TrainerGroup[] }' })
  listGroups(@Param('gymId') gymId: string, @CurrentUser() user: AuthUser) {
    return this.groups.list(user.id, gymId);
  }

  @Post('trainer-groups')
  @ApiOperation({ summary: 'Make a group (owner)', description: 'trainerId: an ACTIVE trainer, or none yet. memberIds: ACTIVE members. Up to 50 groups.' })
  @ApiBody({ schema: { type: 'object', required: ['name'], properties: { name: { type: 'string', example: 'Morning batch' }, trainerId: { type: 'string', nullable: true }, memberIds: { type: 'array', items: { type: 'string' } } } } })
  @ApiResponse({ status: 201, description: 'TrainerGroup' })
  @ApiResponse({ status: 409, description: 'GROUP_NAME_TAKEN, TOO_MANY_GROUPS, TRAINER_NOT_ACTIVE or MEMBER_NOT_ACTIVE' })
  createGroup(@Param('gymId') gymId: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.groups.create(user.id, gymId, parseWith(createGroupSchema, body));
  }

  @Patch('trainer-groups/:groupId')
  @ApiOperation({ summary: 'Rename a group or change its trainer (owner)', description: 'trainerId null leaves it without a trainer.' })
  @ApiBody({ schema: { type: 'object', properties: { name: { type: 'string' }, trainerId: { type: 'string', nullable: true } } } })
  @ApiResponse({ status: 200, description: 'TrainerGroup' })
  @ApiResponse({ status: 404, description: 'GROUP_NOT_FOUND or TRAINER_NOT_FOUND' })
  updateGroup(@Param('gymId') gymId: string, @Param('groupId') groupId: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.groups.update(user.id, gymId, groupId, parseWith(updateGroupSchema, body));
  }

  @Delete('trainer-groups/:groupId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a group (owner)', description: 'The members stay in the gym and keep their plans.' })
  async removeGroup(@Param('gymId') gymId: string, @Param('groupId') groupId: string, @CurrentUser() user: AuthUser) {
    await this.groups.remove(user.id, gymId, groupId);
  }

  @Get('trainer-groups/:groupId/members')
  @ApiOperation({ summary: 'The members of a group (owner)', description: 'ACTIVE members, by name.' })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: [{ memberId, userId, name, username, avatarUrl, addedAt }], nextCursor }' })
  groupMembers(@Param('gymId') gymId: string, @Param('groupId') groupId: string, @Query('limit') limit: string | undefined, @Query('cursor') cursor: string | undefined, @CurrentUser() user: AuthUser) {
    return this.groups.members(user.id, gymId, groupId, parseWith(assignedMembersQuerySchema, { limit, cursor }));
  }

  @Put('trainer-groups/:groupId/members')
  @ApiOperation({ summary: 'Add members to a group (owner)', description: 'Up to 500 at once. Those already in it are skipped.' })
  @ApiBody({ schema: { type: 'object', required: ['memberIds'], properties: { memberIds: { type: 'array', items: { type: 'string' } } } } })
  @ApiResponse({ status: 200, description: '{ added }' })
  addGroupMembers(@Param('gymId') gymId: string, @Param('groupId') groupId: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.groups.addMembers(user.id, gymId, groupId, parseWith(groupMembersSchema, body));
  }

  @Delete('trainer-groups/:groupId/members/:memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take a member out of a group (owner)' })
  @ApiResponse({ status: 404, description: 'GROUP_NOT_FOUND or MEMBER_NOT_IN_GROUP' })
  async removeGroupMember(@Param('gymId') gymId: string, @Param('groupId') groupId: string, @Param('memberId') memberId: string, @CurrentUser() user: AuthUser) {
    await this.groups.removeMember(user.id, gymId, groupId, memberId);
  }
}
