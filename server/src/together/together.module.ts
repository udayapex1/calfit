import { Module } from '@nestjs/common';
import { BuddiesService } from './buddies.service.js';
import { ChallengesService } from './challenges.service.js';
import { TogetherJobsService } from './together-jobs.service.js';
import { TogetherController } from './together.controller.js';

// Streaks together and friend challenges. CheckInsModule calls BuddiesService after each check-in.
@Module({
  controllers: [TogetherController],
  providers: [BuddiesService, ChallengesService, TogetherJobsService],
  exports: [BuddiesService, ChallengesService],
})
export class TogetherModule {}
