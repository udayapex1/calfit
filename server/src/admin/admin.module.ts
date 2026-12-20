import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';
import { AdminGymsService } from './admin-gyms.service.js';
import { AdminReportsService } from './admin-reports.service.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

@Module({ imports: [MediaModule], controllers: [AdminController], providers: [AdminApiKeyGuard, AdminGymsService, AdminReportsService, AdminService] })
export class AdminModule {}
