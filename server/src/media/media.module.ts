import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { ProfilePhotoService } from './profile-photo.service.js';

@Module({ controllers: [MediaController], providers: [MediaService, ProfilePhotoService], exports: [MediaService] })
export class MediaModule {}
