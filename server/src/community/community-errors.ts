import { ForbiddenException, NotFoundException } from '@nestjs/common';

export const notInGym = (): NotFoundException => new NotFoundException({ code: 'GYM_NOT_FOUND', message: 'You are not a member of this gym.' });
export const chatClosed = (): ForbiddenException =>
  new ForbiddenException({ code: 'COMMUNITY_CHAT_CLOSED', message: 'Only the owner and trainers can write here right now.' });
export const notAdmin = (): ForbiddenException => new ForbiddenException({ code: 'NOT_GYM_ADMIN', message: 'Only the owner of the gym can change this.' });
export const messageNotFound = (): NotFoundException => new NotFoundException({ code: 'MESSAGE_NOT_FOUND', message: 'This message is not there any more.' });
export const groupChallengeNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'CHALLENGE_NOT_FOUND', message: 'This challenge is not open to you.' });
