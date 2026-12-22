import { Module } from '@nestjs/common';
import { GymsModule } from '../gyms/gyms.module.js';
import { PostWriterModule } from '../social/post-writer.module.js';
import { TogetherModule } from '../together/together.module.js';
import { CheckInsController } from './check-ins.controller.js';
import { CheckInsService } from './check-ins.service.js';
import { MyStreakController } from './my-streak.controller.js';
import { StreakReminderService } from './streak-reminder.service.js';
import { StreakConfigService } from './streak-config.js';
import { StreakService } from './streak.service.js';

// GymsModule exports GymAccessService. Holidays and memberships are only read here.
@Module({
  imports: [GymsModule, PostWriterModule, TogetherModule],
  controllers: [CheckInsController, MyStreakController],
  providers: [StreakConfigService, StreakService, CheckInsService, StreakReminderService],
  exports: [StreakService],
})
export class CheckInsModule {}
