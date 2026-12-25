import { ForbiddenException, NotFoundException } from '@nestjs/common';

export const inviteNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'INVITE_NOT_FOUND', message: 'This invite or code does not work any more. Codes last 24 hours.' });

export const buddyNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'BUDDY_NOT_FOUND', message: 'This streak together has ended.' });

export const challengeNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'CHALLENGE_NOT_FOUND', message: 'This challenge is no longer open.' });

export const friendsOnly = (): ForbiddenException =>
  new ForbiddenException({
    code: 'FRIENDS_ONLY',
    message: 'You can invite friends: people you follow who follow you back. Or share your code in person.',
  });

export const notInCircle = (): NotFoundException =>
  new NotFoundException({ code: 'NOT_IN_CIRCLE', message: 'This person is not in your circle.' });
