import { Module } from '@nestjs/common';
import { ChatsModule } from '../chats/chats.module.js';
import { MediaModule } from '../media/media.module.js';
import { StoriesController } from './stories.controller.js';
import { StoriesService } from './stories.service.js';

// 24-hour stories. A reply becomes a message, through ChatsModule.
@Module({ imports: [MediaModule, ChatsModule], controllers: [StoriesController], providers: [StoriesService] })
export class StoriesModule {}
