import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SOCIAL_MIN_AGE } from './social.constants.js';

// The same answer for someone who does not exist, is under 18 or has blocked the person asking.
export const personNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'PERSON_NOT_FOUND', message: 'This profile is not available.' });

export const postNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'POST_NOT_FOUND', message: 'This post is no longer available.' });

export const commentNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'COMMENT_NOT_FOUND', message: 'This comment is no longer there.' });

export const followRequestNotFound = (): NotFoundException =>
  new NotFoundException({ code: 'FOLLOW_REQUEST_NOT_FOUND', message: 'This request is no longer there.' });

export const adultsOnly = (): ForbiddenException =>
  new ForbiddenException({ code: 'SOCIAL_ADULTS_ONLY', message: `Following and cheering are for people aged ${SOCIAL_MIN_AGE} and over.` });

export const notFriends = (): ForbiddenException =>
  new ForbiddenException({ code: 'NOT_FRIENDS', message: 'You can cheer people who follow you back.' });
