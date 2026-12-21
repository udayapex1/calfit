import { Module } from '@nestjs/common';
import { EmailController } from './email.controller.js';
import { EmailService } from './email.service.js';
import { FollowerDigestService } from './follower-digest.service.js';

@Module({
  controllers: [EmailController],
  providers: [EmailService, FollowerDigestService],
  exports: [EmailService],
})
export class EmailModule {}
