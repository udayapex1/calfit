import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { parseWith } from '../common/validation/parse-with.js';
import { directSchema, pageSchema, sendSchema } from './chats.schemas.js';
import { ChatsService } from './chats.service.js';

@ApiTags('Messages')
@ApiBearerAuth()
@Controller('users/me/chats')
export class ChatsController {
  constructor(private readonly chats: ChatsService) {}

  @Get()
  @ApiOperation({
    summary: 'My chats, newest first',
    description: 'DIRECT chats with at least one message, and the HOMIES chat of every circle I am in (mine when it has a homie). unread: chats with something new.',
  })
  @ApiResponse({ status: 200, description: '{ items: ChatSummary[], unread: number }' })
  list(@CurrentUser() user: AuthUser) {
    return this.chats.list(user.id);
  }

  @Get('unread')
  @ApiOperation({ summary: 'How many chats have something new' })
  @ApiResponse({ status: 200, description: '{ unread: number }' })
  unread(@CurrentUser() user: AuthUser) {
    return this.chats.unread(user.id);
  }

  @Post('direct')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'The chat with one person, made the first time', description: 'For friends (people who follow each other), homies and streak partners.' })
  @ApiBody({ schema: { type: 'object', required: ['userId'], properties: { userId: { type: 'string', format: 'uuid' } } } })
  @ApiResponse({ status: 200, description: 'ChatSummary' })
  @ApiResponse({ status: 403, description: 'CANNOT_MESSAGE or SOCIAL_ADULTS_ONLY' })
  direct(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.chats.direct(user.id, parseWith(directSchema, body).userId);
  }

  @Get(':chatId')
  @ApiOperation({ summary: 'One chat: who is in it, the last message and what is unread' })
  @ApiResponse({ status: 200, description: 'ChatSummary' })
  @ApiResponse({ status: 404, description: 'CHAT_NOT_FOUND' })
  one(@CurrentUser() user: AuthUser, @Param('chatId') chatId: string) {
    return this.chats.one(user.id, chatId);
  }

  @Get(':chatId/messages')
  @ApiOperation({
    summary: 'Messages, oldest first',
    description: 'Without a query: the newest page. after: only newer ones, for polling. before: the page before, for scrolling back. A one-time photo has no url for the person it was sent to: they open it with view.',
  })
  @ApiQuery({ name: 'after', required: false, type: String })
  @ApiQuery({ name: 'before', required: false, type: String })
  @ApiResponse({ status: 200, description: '{ items: Message[], hasMore: boolean }' })
  @ApiResponse({ status: 404, description: 'CHAT_NOT_FOUND' })
  messages(@CurrentUser() user: AuthUser, @Param('chatId') chatId: string, @Query('after') after?: string, @Query('before') before?: string) {
    return this.chats.messages(user.id, chatId, parseWith(pageSchema, { after, before }));
  }

  @Post(':chatId/messages')
  @ApiOperation({
    summary: 'Send a message: text, a photo uploaded with purpose CHAT, or a video uploaded with purpose CHAT_VIDEO',
    description: 'A photo or video lasts 24 hours. In a DIRECT chat a photo can be opened once. A video goes to Homies chats only (VIDEO_HOMIES_ONLY).',
  })
  @ApiBody({ schema: { type: 'object', properties: { text: { type: 'string', maxLength: 1000 }, photo: { type: 'object', description: "Cloudinary's answer to the upload" }, video: { type: 'object', description: "Cloudinary's answer to the upload" } } } })
  @ApiResponse({ status: 201, description: 'Message' })
  @ApiResponse({ status: 403, description: 'CANNOT_MESSAGE' })
  @ApiResponse({ status: 409, description: 'PHOTO_NOT_USABLE' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_MESSAGES' })
  send(@CurrentUser() user: AuthUser, @Param('chatId') chatId: string, @Body() body: unknown) {
    return this.chats.send(user.id, chatId, parseWith(sendSchema, body));
  }

  @Post(':chatId/messages/:messageId/view')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Open a photo', description: 'A one-time photo answers once.' })
  @ApiResponse({ status: 200, description: '{ url }' })
  @ApiResponse({ status: 410, description: 'PHOTO_GONE' })
  view(@CurrentUser() user: AuthUser, @Param('chatId') chatId: string, @Param('messageId') messageId: string) {
    return this.chats.view(user.id, chatId, messageId);
  }

  @Post(':chatId/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark the chat read up to now' })
  read(@CurrentUser() user: AuthUser, @Param('chatId') chatId: string) {
    return this.chats.read(user.id, chatId);
  }
}
