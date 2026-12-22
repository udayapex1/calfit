import { Module } from '@nestjs/common';
import { CheckInsModule } from '../check-ins/check-ins.module.js';
import { MediaModule } from '../media/media.module.js';
import { TogetherModule } from '../together/together.module.js';
import { FeedController } from './feed.controller.js';
import { FeedService } from './feed.service.js';
import { MySocialController } from './my-social.controller.js';
import { PeopleController } from './people.controller.js';
import { PeopleService } from './people.service.js';
import { WritingService } from './writing.service.js';

// CheckInsModule exports StreakService, for the streak on a profile.
@Module({
  imports: [CheckInsModule, MediaModule, TogetherModule],
  controllers: [MySocialController, PeopleController, FeedController],
  providers: [PeopleService, FeedService, WritingService],
})
export class SocialModule {}
