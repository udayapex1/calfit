import { BadRequestException, ForbiddenException, GoneException, NotFoundException } from '@nestjs/common';

export const chatNotFound = (): NotFoundException => new NotFoundException({ code: 'CHAT_NOT_FOUND', message: 'This chat is not open to you.' });

export const cannotMessage = (): ForbiddenException =>
  new ForbiddenException({ code: 'CANNOT_MESSAGE', message: 'You can message friends (people who follow each other), homies and streak partners.' });

export const messageNotFound = (): NotFoundException => new NotFoundException({ code: 'MESSAGE_NOT_FOUND', message: 'This message is not there any more.' });

export const photoGone = (): GoneException => new GoneException({ code: 'PHOTO_GONE', message: 'This photo was opened already, or its 24 hours are over.' });

export const videoHomiesOnly = (): BadRequestException =>
  new BadRequestException({ code: 'VIDEO_HOMIES_ONLY', message: 'A video can go to a story or a Homies chat, not to one person.' });
