import { Module } from '@nestjs/common';
import { GymsModule } from '../gyms/gyms.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { StaffAccessService } from '../plans/staff-access.js';
import { GymLiftsController } from './gym-lifts.controller.js';
import { GymLiftsService } from './gym-lifts.service.js';
import { MyWorkoutsController } from './my-workouts.controller.js';
import { WorkoutsService } from './workouts.service.js';

@Module({
  imports: [GymsModule, NotificationsModule],
  controllers: [MyWorkoutsController, GymLiftsController],
  providers: [StaffAccessService, WorkoutsService, GymLiftsService],
})
export class WorkoutsModule {}
