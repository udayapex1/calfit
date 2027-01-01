import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ClientInfo } from '../auth/client-info.decorator.js';
import type { ClientDetails } from '../auth/client-info.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '../auth/auth.types.js';
import { parseWith } from '../common/validation/parse-with.js';
import { isUuid } from '../common/uuid.js';
import { listDemoRequestsSchema, updateDemoRequestSchema } from '../demo-requests/demo-requests.schemas.js';
import { DemoRequestsService } from '../demo-requests/demo-requests.service.js';
import { AdminBillingService } from './admin-billing.service.js';
import { AdminGymsService } from './admin-gyms.service.js';
import { AdminOverviewService } from './admin-overview.service.js';
import { AdminReportsService } from './admin-reports.service.js';
import { AdminUsersService } from './admin-users.service.js';
import {
  activitySchema,
  auditLogSchema,
  gymStatusSchema,
  listGymsSchema,
  listReportsSchema,
  listUsersSchema,
  recordPaymentSchema,
  resolveReportSchema,
  subscriptionSchema,
  userStatusSchema,
} from './admin.schemas.js';
import { AdminService } from './admin.service.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';

const ADMIN_ONLY = 'ADMIN_ONLY: the signed-in person is not a CALFIT admin';

// The CALFIT admin panel (in the web dashboard at #/admin). Signed in with Google like everyone else; every route
// needs platformRole ADMIN, and every change is kept in the audit log with the admin's id.
@ApiTags('Admin panel')
@ApiBearerAuth()
@ApiResponse({ status: 403, description: ADMIN_ONLY })
@Controller('admin')
@UseGuards(PlatformAdminGuard)
export class AdminPanelController {
  constructor(
    private readonly admin: AdminService,
    private readonly gyms: AdminGymsService,
    private readonly reports: AdminReportsService,
    private readonly users: AdminUsersService,
    private readonly overviewService: AdminOverviewService,
    private readonly billing: AdminBillingService,
    private readonly demos: DemoRequestsService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Counts for the whole platform, gyms that need attention and the last 30 days' })
  overview() {
    return this.overviewService.overview();
  }

  @Get('activity')
  @ApiOperation({ summary: 'What admins did, newest first' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  activity(@Query() query: unknown) {
    return this.overviewService.activity(parseWith(activitySchema, query));
  }

  @Get('gyms')
  @ApiOperation({ summary: 'List and search gyms, newest first' })
  @ApiQuery({ name: 'q', required: false, description: 'Part of the name or city, or the exact join code' })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'SUSPENDED'] })
  @ApiQuery({ name: 'subscriptionStatus', required: false, enum: ['TRIAL', 'ACTIVE', 'GRACE', 'READ_ONLY'] })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  listGyms(@Query() query: unknown) {
    return this.gyms.list(parseWith(listGymsSchema, query));
  }

  @Get('gyms/:gymId')
  @ApiOperation({ summary: 'One gym, with member counts and its last check-in' })
  getGym(@Param('gymId') gymId: string) {
    return this.gyms.get(gymId);
  }

  @Get('gyms/:gymId/audit-log')
  @ApiOperation({ summary: 'What was done in a gym, newest first' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  auditLog(@Param('gymId') gymId: string, @Query() query: unknown) {
    return this.gyms.auditLog(gymId, parseWith(auditLogSchema, query));
  }

  @Get('gyms/:gymId/invoices')
  @ApiOperation({ summary: "The gym's CALFIT subscription payments, newest first" })
  invoices(@Param('gymId') gymId: string) {
    return this.billing.invoices(gymId);
  }

  @Post('gyms/:gymId/payments')
  @ApiOperation({
    summary: 'Record a payment made to CALFIT by UPI or bank transfer',
    description: 'Makes the gym ACTIVE. The paid period starts when the current period or trial ends, then grace days follow.',
  })
  recordPayment(@Param('gymId') gymId: string, @Body() body: unknown, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    return this.billing.recordPayment(gymId, parseWith(recordPaymentSchema, body), user.id, client.ip);
  }

  @Patch('gyms/:gymId/status')
  @ApiOperation({ summary: 'Suspend or reactivate a gym' })
  setGymStatus(@Param('gymId') gymId: string, @Body() body: unknown, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    return this.gyms.setStatus(gymId, parseWith(gymStatusSchema, body), client.ip, user.id);
  }

  @Patch('gyms/:gymId/subscription')
  @ApiOperation({ summary: 'Extend a trial or set a subscription status' })
  @ApiResponse({ status: 400, description: 'VALIDATION_FAILED or TRIAL_END_IN_PAST' })
  async updateSubscription(@Param('gymId') gymId: string, @Body() body: unknown, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    if (!isUuid(gymId)) throw this.admin.subscriptionNotFound();
    const input = parseWith(subscriptionSchema, body);
    return this.admin.updateSubscription(
      gymId,
      { ...(input.status ? { status: input.status } : {}), ...(input.trialEndsAt ? { trialEndsAt: new Date(input.trialEndsAt) } : {}) },
      client.ip,
      user.id,
    );
  }

  @Get('users')
  @ApiOperation({ summary: 'List and search people, newest first', description: 'Phones are not part of the list.' })
  @ApiQuery({ name: 'q', required: false, description: 'Part of the name, username or email' })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'SUSPENDED', 'DELETED'] })
  @ApiQuery({ name: 'role', required: false, enum: ['NONE', 'MODERATOR', 'ADMIN'] })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  listUsers(@Query() query: unknown) {
    return this.users.list(parseWith(listUsersSchema, query));
  }

  @Get('users/:userId')
  @ApiOperation({ summary: 'One person: gyms, activity and reports. The phone is masked.' })
  getUser(@Param('userId') userId: string) {
    return this.users.get(userId);
  }

  @Patch('users/:userId/status')
  @ApiOperation({ summary: 'Suspend or reactivate a person' })
  @ApiResponse({ status: 409, description: 'CANNOT_CHANGE_SELF' })
  setUserStatus(@Param('userId') userId: string, @Body() body: unknown, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    return this.reports.setUserStatus(userId, parseWith(userStatusSchema, body), client.ip, user.id);
  }

  @Get('demo-requests')
  @ApiOperation({ summary: 'Demo requests from the website form, newest first' })
  @ApiQuery({ name: 'status', required: false, enum: ['NEW', 'CONTACTED', 'CLOSED'] })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  listDemoRequests(@Query() query: unknown) {
    return this.demos.list(parseWith(listDemoRequestsSchema, query));
  }

  @Patch('demo-requests/:id')
  @ApiOperation({ summary: 'Mark a demo request contacted or closed, or keep a note on it' })
  @ApiResponse({ status: 404, description: 'DEMO_REQUEST_NOT_FOUND' })
  updateDemoRequest(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.demos.update(id, parseWith(updateDemoRequestSchema, body), user.id);
  }

  @Get('reports')
  @ApiOperation({ summary: 'What people reported in the app, oldest first' })
  @ApiQuery({ name: 'status', required: false, enum: ['OPEN', 'REVIEWING', 'ACTIONED', 'DISMISSED'] })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  listReports(@Query() query: unknown) {
    return this.reports.list(parseWith(listReportsSchema, query));
  }

  @Patch('reports/:reportId')
  @ApiOperation({ summary: 'Answer a report' })
  @ApiResponse({ status: 409, description: 'REPORT_ALREADY_RESOLVED or REPORT_ACTION_DOES_NOT_FIT' })
  resolveReport(@Param('reportId') reportId: string, @Body() body: unknown, @CurrentUser() user: AuthUser, @ClientInfo() client: ClientDetails) {
    return this.reports.resolve(reportId, parseWith(resolveReportSchema, body), client.ip, user.id);
  }
}
