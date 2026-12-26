import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { replySchema, storySchema } from './stories.schemas.js';
import { StoriesService } from './stories.service.js';

@ApiTags('Stories')
@ApiBearerAuth()
@Controller()
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Post('users/me/stories')
  @ApiOperation({ summary: 'Add to my story for 24 hours', description: 'One photo (upload purpose STORY) or one video of up to 15 seconds (upload purpose STORY_VIDEO), with an optional caption.' })
  @ApiBody({ schema: { type: 'object', properties: { photo: { type: 'object' }, video: { type: 'object' }, caption: { type: 'string', maxLength: 120 } } } })
  @ApiResponse({ status: 201, description: 'Story' })
  add(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.stories.add(user.id, parseWith(storySchema, body));
  }

  @Get('users/me/stories')
  @ApiOperation({ summary: 'The story rings for Home', description: 'Mine first, then people with stories I have not seen. People I follow and people in a circle with me.' })
  @ApiResponse({ status: 200, description: '{ items: StoryRing[] }' })
  rings(@CurrentUser() user: AuthUser) {
    return this.stories.rings(user.id);
  }

  @Get('people/:userId/stories')
  @ApiOperation({ summary: "One person's live stories, oldest first" })
  @ApiResponse({ status: 200, description: '{ person, items: Story[] }' })
  @ApiResponse({ status: 404, description: 'PERSON_NOT_FOUND' })
  of(@CurrentUser() user: AuthUser, @Param('userId') userId: string) {
    return this.stories.of(user.id, userId);
  }

  @Post('stories/:storyId/view')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark a story seen' })
  @ApiResponse({ status: 404, description: 'STORY_NOT_FOUND' })
  async seen(@CurrentUser() user: AuthUser, @Param('storyId') storyId: string) {
    await this.stories.seen(user.id, storyId);
  }

  @Delete('stories/:storyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete one of my stories' })
  @ApiResponse({ status: 404, description: 'STORY_NOT_FOUND' })
  async remove(@CurrentUser() user: AuthUser, @Param('storyId') storyId: string) {
    await this.stories.remove(user.id, storyId);
  }

  @Get('stories/:storyId/viewers')
  @ApiOperation({ summary: 'Who watched one of my stories' })
  @ApiResponse({ status: 200, description: '{ items: { person, viewedAt }[] }' })
  viewers(@CurrentUser() user: AuthUser, @Param('storyId') storyId: string) {
    return this.stories.viewers(user.id, storyId);
  }

  @Post('stories/:storyId/reply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reply to a story', description: 'The reply goes to the author as a message. Needs the same as a message: friends, homies or streak partners.' })
  @ApiBody({ schema: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 500 } } } })
  @ApiResponse({ status: 200, description: '{ chatId }' })
  @ApiResponse({ status: 403, description: 'CANNOT_MESSAGE' })
  reply(@CurrentUser() user: AuthUser, @Param('storyId') storyId: string, @Body() body: unknown) {
    return this.stories.reply(user.id, storyId, parseWith(replySchema, body).text);
  }
}
