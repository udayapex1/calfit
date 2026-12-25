import { Module } from '@nestjs/common';
import { BuddiesService } from './buddies.service.js';
import { ChallengesService } from './challenges.service.js';
import { CirclesController } from './circles.controller.js';
import { CirclesService } from './circles.service.js';
import { TogetherJobsService } from './together-jobs.service.js';
import { TogetherController } from './together.controller.js';

// Streaks together, homie circles and friend challenges. CheckInsModule calls BuddiesService and CirclesService after each check-in.
@Module({
  controllers: [TogetherController, CirclesController],
  providers: [BuddiesService, ChallengesService, CirclesService, TogetherJobsService],
  exports: [BuddiesService, ChallengesService, CirclesService],
})
export class TogetherModule {}
