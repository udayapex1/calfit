import { createHmac } from 'node:crypto';
import { HttpException, HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readSecret } from '../auth/auth-config.js';
import { maskPhone } from '../auth/validation.js';
import { isUuid } from '../common/uuid.js';
import type { Env } from '../config/env.schema.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DemoRequestDto, ListDemoRequestsQuery, UpdateDemoRequestDto } from './demo-requests.schemas.js';

const HOUR = 3_600_000;
export const PER_IP_PER_HOUR = 5;
export const PER_DAY = 200; // every request emails the admins: this keeps a flood from using up the email quota
const ADMIN_URL = 'https://dashboard.calfit.co.in/#/admin/demos';

const tooMany = () =>
  new HttpException({ code: 'DEMO_REQUESTS_LIMIT', message: 'Too many requests. Please try again later.' }, HttpStatus.TOO_MANY_REQUESTS);
const notFound = () => new NotFoundException({ code: 'DEMO_REQUEST_NOT_FOUND', message: 'Demo request not found.' });

// "Book a demo" on the website: anyone can ask, CALFIT admins get an email and follow up from the admin panel.
@Injectable()
export class DemoRequestsService {
  private readonly logger = new Logger(DemoRequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // Always answers the same way when the request is dropped (bot trap, same phone again), so bots learn nothing.
  async create(dto: DemoRequestDto, ip: string | undefined): Promise<{ ok: true }> {
    if (dto.website) return { ok: true };
    const now = new Date();
    const ipHash = ip ? createHmac('sha256', readSecret(this.config, 'OTP_PEPPER')).update(`demo:${ip}`).digest('hex') : null;

    const [fromIp, today, samePhone] = await Promise.all([
      ipHash ? this.prisma.demoRequest.count({ where: { ipHash, createdAt: { gte: new Date(now.getTime() - HOUR) } } }) : 0,
      this.prisma.demoRequest.count({ where: { createdAt: { gte: new Date(now.getTime() - 24 * HOUR) } } }),
      this.prisma.demoRequest.count({ where: { phone: dto.phone, createdAt: { gte: new Date(now.getTime() - 24 * HOUR) } } }),
    ]);
    if (fromIp >= PER_IP_PER_HOUR || today >= PER_DAY) throw tooMany();
    if (samePhone > 0) return { ok: true }; // asked already today: no second row, no second email

    const saved = await this.prisma.demoRequest.create({
      data: {
        name: dto.name,
        gymName: dto.gymName,
        phone: dto.phone,
        email: dto.email ?? null,
        city: dto.city ?? null,
        members: dto.members ?? null,
        message: dto.message ?? null,
        source: dto.source ?? null,
        ipHash,
      },
    });
    this.logger.log(`Demo request ${saved.id} from ${maskPhone(saved.phone)}`);
    void this.notifyAdmins(saved).catch(() => undefined);
    return { ok: true };
  }

  private async notifyAdmins(r: { name: string; gymName: string; phone: string; email: string | null; city: string | null; members: string | null; message: string | null; source: string | null }) {
    const admins = await this.prisma.user.findMany({
      where: { platformRole: 'ADMIN', status: 'ACTIVE', email: { not: null } },
      select: { id: true, email: true },
    });
    const rows: [string, string][] = [['Phone', r.phone]];
    if (r.email) rows.push(['Email', r.email]);
    if (r.city) rows.push(['City', r.city]);
    if (r.members) rows.push(['Members', r.members]);
    if (r.source) rows.push(['From', r.source]);
    await this.email.send(
      admins.map((a) => ({
        userId: null, // a team alert, not a setting someone can switch off
        to: a.email!,
        subject: `Demo request: ${r.gymName} (${r.name})`,
        switch: 'emailGym' as const,
        letter: {
          look: 'welcome' as const,
          from: 'CALFIT · Demo request',
          title: `${r.name} from ${r.gymName} wants a demo`,
          ...(r.message ? { text: r.message } : {}),
          rows,
          button: { label: 'Open demo requests', url: ADMIN_URL },
          why: 'You get this because you are a CALFIT admin.',
        },
      })),
    );
  }

  // Newest first.
  async list({ status, limit, cursor }: ListDemoRequestsQuery) {
    const found = await this.prisma.demoRequest.findMany({
      where: status ? { status } : {},
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      omit: { ipHash: true },
    });
    const rows = found.slice(0, limit);
    return { items: rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  async update(id: string, { status, note }: UpdateDemoRequestDto, actorId: string) {
    const current = isUuid(id) ? await this.prisma.demoRequest.findUnique({ where: { id }, select: { status: true, contactedAt: true } }) : null;
    if (!current) throw notFound();
    const saved = await this.prisma.demoRequest.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(note !== undefined ? { adminNote: note || null } : {}),
        ...(status === 'CONTACTED' && !current.contactedAt ? { contactedAt: new Date() } : {}),
      },
      omit: { ipHash: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'demo_request.updated',
        entityType: 'demo_request',
        entityId: id,
        metadata: { fromStatus: current.status, toStatus: saved.status, gymName: saved.gymName },
      },
    });
    return saved;
  }
}
