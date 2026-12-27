import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module.js';
import { GymsModule } from '../gyms/gyms.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { TrainersController } from './trainers.controller.js';
import { TrainerGroupsService } from './trainer-groups.service.js';
import { TrainersService } from './trainers.service.js';

// GymsModule exports GymAccessService.
@Module({
  imports: [GymsModule, NotificationsModule, EmailModule],
  controllers: [TrainersController],
  providers: [TrainersService, TrainerGroupsService],
})
export class TrainersModule {}
