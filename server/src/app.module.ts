import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { createValidationPipe } from './common/validation/validation-pipe.js';
import { AuthModule } from './auth/auth.module.js';
import { BroadcastsModule } from './broadcasts/broadcasts.module.js';
import { CheckInsModule } from './check-ins/check-ins.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { GymsModule } from './gyms/gyms.module.js';
import { FeeRemindersModule } from './fee-reminders/fee-reminders.module.js';
import { FeesModule } from './fees/fees.module.js';
import { MemberImportsModule } from './member-imports/member-imports.module.js';
import { PlansModule } from './plans/plans.module.js';
import { MediaModule } from './media/media.module.js';
import { SocialModule } from './social/social.module.js';
import { TogetherModule } from './together/together.module.js';
import { ChatsModule } from './chats/chats.module.js';
import { StoriesModule } from './stories/stories.module.js';
import { CommunityModule } from './community/community.module.js';
import { AuraModule } from './aura/aura.module.js';
import { WorkoutsModule } from './workouts/workouts.module.js';
import { MembersModule } from './members/members.module.js';
import { UsersModule } from './users/users.module.js';
import { envSchema } from './config/env.schema.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TrainersModule } from './trainers/trainers.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AdminModule } from './admin/admin.module.js';
import { DemoRequestsModule } from './demo-requests/demo-requests.module.js';
import { BillingModule } from './billing/billing.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    ScheduleModule.forRoot(), // runs @Cron jobs; the fee reminder job also checks FEE_REMINDERS_JOB_ENABLED
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    GymsModule,
    MembersModule,
    FeesModule,
    MemberImportsModule,
    CheckInsModule,
    TrainersModule,
    PlansModule,
    WorkoutsModule,
    MediaModule,
    SocialModule,
    TogetherModule,
    ChatsModule,
    StoriesModule,
    CommunityModule,
    AuraModule,
    DashboardModule,
    BroadcastsModule,
    FeeRemindersModule,
    NotificationsModule,
    AdminModule,
    DemoRequestsModule,
    BillingModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_PIPE, useValue: createValidationPipe() },
  ],
})
export class AppModule {}
