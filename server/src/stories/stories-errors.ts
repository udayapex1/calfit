import { NotFoundException } from '@nestjs/common';

export const storyNotFound = (): NotFoundException => new NotFoundException({ code: 'STORY_NOT_FOUND', message: 'This story is not there any more.' });
