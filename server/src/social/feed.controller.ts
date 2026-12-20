import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { FeedService } from './feed.service.js';
import { REPORT_BODY } from './people.controller.js';
import { PeopleService } from './people.service.js';
import { reportSchema } from './social.schemas.js';
import type { ReportDto } from './social.schemas.js';

@ApiTags('Friends and feed')
@ApiBearerAuth()
@ApiResponse({ status: 404, description: 'POST_NOT_FOUND: gone, or not mine to see' })
@Controller('posts/:postId')
export class FeedController {
  constructor(
    private readonly posts: FeedService,
    private readonly people: PeopleService,
  ) {}

  @Put('like')
  @ApiOperation({ summary: 'Like a post' })
  @ApiResponse({ status: 200, description: '{ postId, likedByMe, likesCount }' })
  like(@Param('postId') postId: string, @CurrentUser() user: AuthUser) {
    return this.posts.like(user.id, postId, true);
  }

  @Delete('like')
  @ApiOperation({ summary: 'Take a like back' })
  @ApiResponse({ status: 200, description: '{ postId, likedByMe, likesCount }' })
  unlike(@Param('postId') postId: string, @CurrentUser() user: AuthUser) {
    return this.posts.like(user.id, postId, false);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my post', description: 'The workout, badge or check-in it was about stays.' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  async remove(@Param('postId') postId: string, @CurrentUser() user: AuthUser): Promise<void> {
    await this.posts.remove(user.id, postId);
  }

  @Post('report')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Report a post to CALFIT' })
  @ApiBody({ schema: REPORT_BODY })
  @ApiResponse({ status: 200, description: '{ received: true }' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_REPORTS' })
  report(@Param('postId') postId: string, @Body({ schema: reportSchema }) body: ReportDto, @CurrentUser() user: AuthUser) {
    return this.people.reportPost(user.id, postId, body);
  }
}
