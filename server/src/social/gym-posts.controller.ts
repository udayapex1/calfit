import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { GymPostsService } from './gym-posts.service.js';
import { pageSchema, postSchema } from './social.schemas.js';

@ApiTags('Gym posts')
@ApiBearerAuth()
@Controller('gyms/:gymId/posts')
export class GymPostsController {
  constructor(private readonly posts: GymPostsService) {}

  @Get()
  @ApiOperation({ summary: "The gym's own posts, newest first (owner)" })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiResponse({ status: 200, description: '{ items: Post[], nextCursor }' })
  list(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Query('limit') limit?: string, @Query('cursor') cursor?: string) {
    return this.posts.list(user.id, gymId, parseWith(pageSchema, { limit, cursor }));
  }

  @Post()
  @ApiOperation({
    summary: 'Post as the gym (owner)',
    description: 'Shown as the gym in the Home feed of every active member. No notification. Up to 5 a day.',
  })
  @ApiBody({ schema: { type: 'object', properties: { id: { type: 'string' }, caption: { type: 'string' }, photo: { type: 'object' } } } })
  @ApiResponse({ status: 201, description: 'Post' })
  create(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Body() body: unknown) {
    return this.posts.create(user.id, gymId, parseWith(postSchema, body));
  }

  @Delete(':postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Take down one of the gym's posts (owner)" })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  async remove(@CurrentUser() user: AuthUser, @Param('gymId') gymId: string, @Param('postId') postId: string) {
    await this.posts.remove(user.id, gymId, postId);
  }
}
