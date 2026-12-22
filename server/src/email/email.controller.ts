import { Controller, Get, Header, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { stopPage } from './email-template.js';
import { EmailService } from './email.service.js';
import type { EmailSwitch } from './email.service.js';

const WHAT: Record<EmailSwitch, string> = { emailFees: 'fees and payments', emailGym: 'your gym', emailFriends: 'friends', emailStreaks: 'your streaks' };
const UNKNOWN = stopPage('This link does not work', 'You can stop emails in the CALFIT app, under Notifications.');

// The link at the end of every email. Opening it only asks, because mail programs open links on their own.
@ApiTags('Email')
@Public()
@Controller('email/stop')
export class EmailController {
  constructor(
    private readonly emails: EmailService,
    private readonly prisma: PrismaService,
  ) {}

  @Get(':token')
  @Header('content-type', 'text/html; charset=utf-8')
  @Header('referrer-policy', 'no-referrer')
  @ApiOperation({ summary: 'Page that asks before stopping a kind of email' })
  ask(@Param('token') token: string): string {
    const found = this.emails.readStop(token);
    return found ? stopPage('Stop these emails?', `You will get no more emails about ${WHAT[found.kind]}. Notifications in the app stay as they are.`, 'Stop emails') : UNKNOWN;
  }

  @Post(':token')
  @HttpCode(HttpStatus.OK)
  @Header('content-type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Stop a kind of email' })
  async stop(@Param('token') token: string): Promise<string> {
    const found = this.emails.readStop(token);
    if (!found) return UNKNOWN;
    const { userId, kind } = found;
    if ((await this.prisma.user.count({ where: { id: userId, status: { not: 'DELETED' } } })) === 1) {
      await this.prisma.notificationSettings.upsert({ where: { userId }, create: { userId, [kind]: false }, update: { [kind]: false } });
    }
    return stopPage('Done', `You will get no more emails about ${WHAT[kind]}. You can turn them on again in the app.`);
  }
}
