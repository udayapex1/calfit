import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { PHOTO_BODY } from '../media/media.controller.js';
import { FeedService } from './feed.service.js';
import { REPORT_BODY } from './people.controller.js';
import { PeopleService } from './people.service.js';
import { commentSchema, hypeSchema, pageSchema, postSchema, reportSchema } from './social.schemas.js';
import type { CommentDto, PostDto, ReportDto } from './social.schemas.js';
import { WritingService } from './writing.service.js';

@ApiTags('Friends and feed')
@ApiBearerAuth()
@Controller()
export class FeedController {
  constructor(
    private readonly posts: FeedService,
    private readonly people: PeopleService,
    private readonly writing: WritingService,
  ) {}

  @Post('posts')
  @ApiOperation({
    summary: 'Write a post',
    description:
      'A caption (up to 500 characters), a photo, or both. For a photo, first POST /users/me/uploads. Followers see it, and for a ' +
      'public profile also the people of my gyms. Send an "id" (UUID made by the app) to make a repeated request safe.',
  })
  @ApiBody({
    schema: { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, caption: { type: 'string', maxLength: 500 }, photo: PHOTO_BODY } },
  })
  @ApiResponse({ status: 201, description: 'Post' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, description: 'SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 409, description: 'PHOTO_NOT_USABLE or POST_ID_TAKEN' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_POSTS' })
  create(@Body({ schema: postSchema }) body: PostDto, @CurrentUser() user: AuthUser) {
    return this.writing.post(user.id, body);
  }

  @Get('posts/:postId')
  @ApiOperation({ summary: 'One post' })
  @ApiResponse({ status: 200, description: 'Post' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND: gone, or not mine to see' })
  get(@Param('postId') postId: string, @CurrentUser() user: AuthUser) {
    return this.posts.get(user.id, postId);
  }

  @Delete('posts/:postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my post', description: 'Its photo goes too. The workout, badge or check-in it was about stays.' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  async remove(@Param('postId') postId: string, @CurrentUser() user: AuthUser): Promise<void> {
    await this.posts.remove(user.id, postId);
  }

  @Put('posts/:postId/like')
  @ApiOperation({ summary: 'Hype a post', description: 'level: 1 to 3 (holding the button). Without a body: 1. Again with another level changes it.' })
  @ApiBody({ required: false, schema: { type: 'object', properties: { level: { type: 'integer', minimum: 1, maximum: 3 } } } })
  @ApiResponse({ status: 200, description: '{ postId, likedByMe, likesCount, myHype }' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  like(@Param('postId') postId: string, @CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.posts.like(user.id, postId, true, parseWith(hypeSchema, body ?? {}).level ?? 1);
  }

  @Delete('posts/:postId/like')
  @ApiOperation({ summary: 'Take a like back' })
  @ApiResponse({ status: 200, description: '{ postId, likedByMe, likesCount, myHype }' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  unlike(@Param('postId') postId: string, @CurrentUser() user: AuthUser) {
    return this.posts.like(user.id, postId, false);
  }

  @Post('posts/:postId/report')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Report a post to CALFIT' })
  @ApiBody({ schema: REPORT_BODY })
  @ApiResponse({ status: 200, description: '{ received: true }' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_REPORTS' })
  report(@Param('postId') postId: string, @Body({ schema: reportSchema }) body: ReportDto, @CurrentUser() user: AuthUser) {
    return this.people.reportPost(user.id, postId, body);
  }

  @Get('posts/:postId/comments')
  @ApiOperation({ summary: 'Comments on a post, oldest first' })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({ status: 200, description: '{ items: Comment[], nextCursor }' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  comments(
    @Param('postId') postId: string,
    @Query('limit') limit: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.writing.comments(user.id, postId, parseWith(pageSchema, { limit, cursor }));
  }

  @Post('posts/:postId/comments')
  @ApiOperation({ summary: 'Comment on a post', description: 'Up to 300 characters.' })
  @ApiBody({ schema: { type: 'object', required: ['body'], properties: { body: { type: 'string', maxLength: 300 } } } })
  @ApiResponse({ status: 201, description: 'Comment' })
  @ApiResponse({ status: 403, description: 'SOCIAL_ADULTS_ONLY' })
  @ApiResponse({ status: 404, description: 'POST_NOT_FOUND' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_COMMENTS' })
  comment(@Param('postId') postId: string, @Body({ schema: commentSchema }) body: CommentDto, @CurrentUser() user: AuthUser) {
    return this.writing.comment(user.id, postId, body);
  }

  @Delete('comments/:commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a comment', description: 'My own, or any on my post.' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'COMMENT_NOT_FOUND' })
  async removeComment(@Param('commentId') commentId: string, @CurrentUser() user: AuthUser): Promise<void> {
    await this.writing.removeComment(user.id, commentId);
  }

  @Post('comments/:commentId/report')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Report a comment to CALFIT' })
  @ApiBody({ schema: REPORT_BODY })
  @ApiResponse({ status: 200, description: '{ received: true }' })
  @ApiResponse({ status: 404, description: 'COMMENT_NOT_FOUND' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_REPORTS' })
  reportComment(@Param('commentId') commentId: string, @Body({ schema: reportSchema }) body: ReportDto, @CurrentUser() user: AuthUser) {
    return this.writing.reportComment(user.id, commentId, body);
  }
}
