import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { ChatsController } from './chats.controller.js';
import { ChatsService } from './chats.service.js';

// Direct chats and the chat of each circle. TogetherModule writes the circle's join and leave lines here.
@Module({ imports: [MediaModule], controllers: [ChatsController], providers: [ChatsService], exports: [ChatsService] })
export class ChatsModule {}
