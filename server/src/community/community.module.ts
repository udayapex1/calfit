import { Module } from '@nestjs/common';
import { CommunityController } from './community.controller.js';
import { CommunityService } from './community.service.js';
import { GroupChallengesService } from './group-challenges.service.js';

// A gym's community page and chat, and challenges for many people.
@Module({ controllers: [CommunityController], providers: [CommunityService, GroupChallengesService] })
export class CommunityModule {}
