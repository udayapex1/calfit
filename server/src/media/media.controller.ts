import { Body, Controller, Delete, HttpCode, HttpStatus, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { uploadedPhotoSchema, uploadRequestSchema } from './media.schemas.js';
import type { UploadedPhoto, UploadRequestDto } from './media.schemas.js';
import { MediaService } from './media.service.js';
import { ProfilePhotoService } from './profile-photo.service.js';

export const PHOTO_BODY = {
  type: 'object' as const,
  required: ['publicId', 'version', 'signature', 'width', 'height'],
  properties: {
    publicId: { type: 'string' as const },
    version: { type: 'integer' as const },
    signature: { type: 'string' as const },
    width: { type: 'integer' as const },
    height: { type: 'integer' as const },
  },
};

@ApiTags('Photos')
@ApiBearerAuth()
@Controller('users/me')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly profilePhoto: ProfilePhotoService,
  ) {}

  @Post('uploads')
  @ApiOperation({
    summary: 'Get permission to upload a photo',
    description:
      'Send a multipart POST to uploadUrl with every field as given, plus the photo as "file" (jpg, png or webp, up to 10 MB). ' +
      'Then send public_id, version, signature, width and height of the answer along with the post, profile photo or gym photo, within 20 ' +
      'hours. The permission is valid for one hour and one photo. An unused photo is deleted after a day.',
  })
  @ApiBody({ schema: { type: 'object', required: ['purpose'], properties: { purpose: { type: 'string', enum: ['POST', 'AVATAR', 'GYM', 'CHAT', 'STORY', 'STORY_VIDEO', 'CHAT_VIDEO'] } } } })
  @ApiResponse({ status: 201, description: '{ uploadUrl, fields }' })
  @ApiResponse({ status: 429, description: 'TOO_MANY_PHOTOS' })
  @ApiResponse({ status: 503, description: 'PHOTOS_NOT_AVAILABLE' })
  sign(@Body({ schema: uploadRequestSchema }) body: UploadRequestDto, @CurrentUser() user: AuthUser) {
    return this.media.signUpload(user.id, body.purpose);
  }

  @Put('photo')
  @ApiOperation({ summary: 'Set my profile photo', description: 'The photo before it is deleted.' })
  @ApiBody({ schema: PHOTO_BODY })
  @ApiResponse({ status: 200, description: '{ avatarUrl }' })
  @ApiResponse({ status: 409, description: 'PHOTO_NOT_USABLE' })
  set(@Body({ schema: uploadedPhotoSchema }) body: UploadedPhoto, @CurrentUser() user: AuthUser) {
    return this.profilePhoto.set(user.id, body);
  }

  @Delete('photo')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove my profile photo' })
  @ApiResponse({ status: 200, description: '{ avatarUrl: null }' })
  remove(@CurrentUser() user: AuthUser) {
    return this.profilePhoto.set(user.id, null);
  }
}
