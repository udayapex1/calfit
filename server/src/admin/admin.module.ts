import { Module } from '@nestjs/common';
import { DemoRequestsModule } from '../demo-requests/demo-requests.module.js';
import { MediaModule } from '../media/media.module.js';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';
import { AdminBillingService } from './admin-billing.service.js';
import { AdminGymsService } from './admin-gyms.service.js';
import { AdminOverviewService } from './admin-overview.service.js';
import { AdminPanelController } from './admin-panel.controller.js';
import { AdminReportsService } from './admin-reports.service.js';
import { AdminUsersService } from './admin-users.service.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';

@Module({
  imports: [MediaModule, DemoRequestsModule],
  controllers: [AdminController, AdminPanelController],
  providers: [
    AdminApiKeyGuard,
    PlatformAdminGuard,
    AdminBillingService,
    AdminGymsService,
    AdminOverviewService,
    AdminReportsService,
    AdminUsersService,
    AdminService,
  ],
})
export class AdminModule {}
