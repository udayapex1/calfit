import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { isUuid } from '../common/uuid.js';
import { parseWith } from '../common/validation/parse-with.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ALERTS, ALERTS_SELECT, SETTINGS, SETTINGS_SELECT } from './notification-policy.js';
import type { AlertPrefs, Settings } from './notification-policy.js';
import { EXPO_PUSH_TOKEN, NotificationsService } from './notifications.service.js';

const deviceSchema = z.object({
  token: z.string().trim().min(20).max(512).regex(EXPO_PUSH_TOKEN, 'token must be an Expo push token'),
  platform: z.enum(['ios', 'android']),
  channels: z.boolean().default(false), // the app has the notification channels of notification-policy.ts
});
const settingsSchema = z
  .strictObject(Object.fromEntries(Object.keys(SETTINGS).map((key) => [key, z.boolean().optional()])) as Record<keyof Settings, z.ZodOptional<z.ZodBoolean>>)
  .refine((s) => Object.values(s).some((v) => v !== undefined), 'Nothing to change');
const choiceSchema = z.strictObject({ mode: z.enum(['EVERYONE', 'CHOSEN', 'NONE']), chosen: z.array(z.uuid()).max(500).default([]) });
const alertsSchema = z
  .strictObject({ people: choiceSchema.optional(), communities: choiceSchema.optional() })
  .refine((a) => a.people || a.communities, 'Nothing to change');
const alertsView = (p: AlertPrefs) => ({
  people: { mode: p.alertPeople, chosen: p.alertPeopleIds },
  communities: { mode: p.alertGyms, chosen: p.alertGymIds },
});
const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.uuid().optional(), // the id of the last item already shown
});

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('users/me')
export class NotificationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Post('notification-settings/test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a test notification to my phones',
    description:
      'Waits up to about 10 seconds for the answer from Expo and Google. result: SENT, NO_DEVICE (this account has no ' +
      'phone registered), NOT_CONFIGURED (push is not set up on the server) or FAILED with error, such as InvalidCredentials ' +
      '(the Firebase key is missing at Expo) or DeviceNotRegistered.',
  })
  test(@CurrentUser() user: AuthUser) {
    return this.notifications.test(user.id);
  }

  @Get('notifications')
  async list(@CurrentUser() user: AuthUser, @Query() query: unknown) {
    const { limit, cursor } = parseWith(listSchema, query);
    const rows = await this.prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1, // one more, to know whether there is a next page
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, type: true, title: true, body: true, data: true, gymId: true, readAt: true, createdAt: true },
    });
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
  }

  @Patch('notifications/:notificationId/read')
  async markRead(@CurrentUser() user: AuthUser, @Param('notificationId') notificationId: string) {
    if (!isUuid(notificationId)) return { updated: false };
    const result = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count === 1 };
  }

  @Get('notification-settings')
  @ApiOperation({ summary: 'What may buzz my phone or arrive by email' })
  async settings(@CurrentUser() user: AuthUser): Promise<Settings> {
    return (await this.prisma.notificationSettings.findUnique({ where: { userId: user.id }, select: SETTINGS_SELECT })) ?? SETTINGS;
  }

  @Patch('notification-settings')
  @ApiOperation({ summary: 'Change what may buzz my phone or arrive by email' })
  @ApiBody({ schema: { type: 'object', properties: Object.fromEntries(Object.keys(SETTINGS).map((key) => [key, { type: 'boolean' as const }])) } })
  setSettings(@CurrentUser() user: AuthUser, @Body() body: unknown): Promise<Settings> {
    const change = parseWith(settingsSchema, body);
    return this.prisma.notificationSettings.upsert({ where: { userId: user.id }, create: { userId: user.id, ...change }, update: change, select: SETTINGS_SELECT });
  }

  @Get('alerts')
  @ApiOperation({
    summary: 'Who may notify me',
    description: 'people: those I follow; communities: my gyms. mode EVERYONE, CHOSEN (only the ids in chosen) or NONE. Muted ones still appear in the app.',
  })
  async alerts(@CurrentUser() user: AuthUser) {
    return alertsView((await this.prisma.notificationSettings.findUnique({ where: { userId: user.id }, select: ALERTS_SELECT })) ?? ALERTS);
  }

  @Put('alerts')
  @ApiOperation({ summary: 'Choose who may notify me' })
  @ApiBody({ schema: { type: 'object', example: { people: { mode: 'CHOSEN', chosen: ['8b0c…'] }, communities: { mode: 'EVERYONE', chosen: [] } } } })
  async setAlerts(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const a = parseWith(alertsSchema, body);
    const change = {
      ...(a.people ? { alertPeople: a.people.mode, alertPeopleIds: [...new Set(a.people.chosen)] } : {}),
      ...(a.communities ? { alertGyms: a.communities.mode, alertGymIds: [...new Set(a.communities.chosen)] } : {}),
    };
    return alertsView(await this.prisma.notificationSettings.upsert({ where: { userId: user.id }, create: { userId: user.id, ...change }, update: change, select: ALERTS_SELECT }));
  }

  @Post('device-tokens')
  async registerDevice(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const input = parseWith(deviceSchema, body);
    await this.prisma.deviceToken.upsert({
      where: { token: input.token },
      create: { userId: user.id, token: input.token, platform: input.platform, channels: input.channels },
      update: { userId: user.id, platform: input.platform, channels: input.channels, lastUsedAt: new Date() },
    });
    return { registered: true };
  }

  @Delete('device-tokens')
  async unregisterDevice(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const input = parseWith(deviceSchema.pick({ token: true }), body);
    const result = await this.prisma.deviceToken.deleteMany({ where: { userId: user.id, token: input.token } });
    return { removed: result.count === 1 };
  }
}
