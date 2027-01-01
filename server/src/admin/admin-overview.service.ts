import { Injectable } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { istDayStart, istMonthWindow, monthOf } from '../common/ist-boundaries.js';
import { effectiveSubscriptionStatus, trialDaysLeft } from '../gyms/trial.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { z } from 'zod';
import type { activitySchema } from './admin.schemas.js';

const DAY = 86_400_000;
const ADMIN_ACTIONS = [
  'gym.admin_suspended', 'gym.admin_reactivated', 'subscription.admin_updated', 'subscription.payment_recorded', 'subscription.paid_online',
  'user.admin_suspended', 'user.admin_reactivated', 'demo_request.updated',
];
const SERIES_DAYS = 30;
const istToday = (now: Date) => new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

// The whole of CALFIT on one page, for the admin panel. Counts only: no personal details.
@Injectable()
export class AdminOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const now = new Date();
    const today = istToday(now);
    const first = addDays(today, -(SERIES_DAYS - 1));
    const since = istDayStart(first);
    const month = istMonthWindow(monthOf(today));
    const live = { status: { not: 'DELETED' as const } };

    const [users, users7, users30, suspended, gyms, gymsSuspended, members, checkInsToday, posts7, openReports,
      subscriptions, checkInDays, signupDays, paidMonth, paidAll, newDemos] = await Promise.all([
      this.prisma.user.count({ where: live }),
      this.prisma.user.count({ where: { ...live, createdAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
      this.prisma.user.count({ where: { ...live, createdAt: { gte: new Date(now.getTime() - 30 * DAY) } } }),
      this.prisma.user.count({ where: { status: 'SUSPENDED' } }),
      this.prisma.gym.count(),
      this.prisma.gym.count({ where: { status: 'SUSPENDED' } }),
      this.prisma.gymMember.count({ where: { role: 'MEMBER', status: 'ACTIVE' } }),
      this.prisma.checkIn.count({ where: { checkInDate: new Date(`${today}T00:00:00Z`), voidedAt: null } }),
      this.prisma.post.count({ where: { status: 'ACTIVE', deletedAt: null, createdAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
      this.prisma.report.count({ where: { status: { in: ['OPEN', 'REVIEWING'] } } }),
      this.prisma.gymSubscription.findMany({
        select: {
          status: true, trialEndsAt: true, currentPeriodEnd: true, graceEndsAt: true, pricePerMonth: true,
          gym: { select: { id: true, name: true, city: true, status: true } },
        },
      }),
      this.prisma.checkIn.groupBy({
        by: ['checkInDate'],
        where: { checkInDate: { gte: new Date(`${first}T00:00:00Z`) }, voidedAt: null },
        _count: { _all: true },
      }),
      this.prisma.$queryRaw<{ day: string; n: number }[]>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, count(*)::int AS n
        FROM users WHERE "createdAt" >= ${since} AND status <> 'DELETED' GROUP BY 1`,
      this.prisma.gymInvoice.aggregate({ where: { status: 'PAID', paidAt: { gte: month.start, lt: month.end } }, _sum: { amount: true } }),
      this.prisma.gymInvoice.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } }),
      this.prisma.demoRequest.count({ where: { status: 'NEW' } }),
    ]);

    const plans = { TRIAL: 0, ACTIVE: 0, GRACE: 0, READ_ONLY: 0 } as Record<string, number>;
    let monthlyRecurring = 0;
    const attention: Array<{ gymId: string; name: string; city: string | null; status: string; daysLeft: number | null; until: Date | null }> = [];
    for (const s of subscriptions) {
      const status = effectiveSubscriptionStatus(s, now) ?? s.status;
      plans[status] = (plans[status] ?? 0) + 1;
      if (s.gym.status === 'SUSPENDED') continue;
      if (status === 'ACTIVE' || status === 'GRACE') monthlyRecurring += Number(s.pricePerMonth);
      const base = { gymId: s.gym.id, name: s.gym.name, city: s.gym.city, status };
      if (status === 'TRIAL' && s.trialEndsAt.getTime() - now.getTime() <= 14 * DAY) {
        attention.push({ ...base, daysLeft: trialDaysLeft(s.trialEndsAt, now), until: s.trialEndsAt });
      } else if (status === 'ACTIVE' && s.currentPeriodEnd && s.currentPeriodEnd.getTime() - now.getTime() <= 7 * DAY) {
        attention.push({ ...base, daysLeft: trialDaysLeft(s.currentPeriodEnd, now), until: s.currentPeriodEnd });
      } else if (status === 'GRACE' || status === 'READ_ONLY') {
        const until = status === 'GRACE' ? s.graceEndsAt : null;
        attention.push({ ...base, daysLeft: until ? trialDaysLeft(until, now) : null, until });
      }
    }
    attention.sort((a, b) => (a.until?.getTime() ?? 0) - (b.until?.getTime() ?? 0));

    const byDay = new Map(checkInDays.map((r) => [r.checkInDate.toISOString().slice(0, 10), r._count._all]));
    const signups = new Map(signupDays.map((r) => [r.day, Number(r.n)]));
    const days = Array.from({ length: SERIES_DAYS }, (_, i) => addDays(first, i));

    return {
      users: { total: users, new7Days: users7, new30Days: users30, suspended },
      gyms: { total: gyms, suspended: gymsSuspended, plans },
      members: { active: members },
      activity: { checkInsToday, posts7Days: posts7, openReports, newDemoRequests: newDemos },
      revenue: {
        monthlyRecurring,
        collectedThisMonth: Number(paidMonth._sum.amount ?? 0),
        collectedAllTime: Number(paidAll._sum.amount ?? 0),
      },
      attention: attention.slice(0, 20),
      last30Days: days.map((date) => ({ date, checkIns: byDay.get(date) ?? 0, signups: signups.get(date) ?? 0 })),
    };
  }

  // What admins did (with the panel or the admin key), newest first, with the admin's name and the gym's name.
  async activity({ limit, cursor }: z.infer<typeof activitySchema>) {
    const found = await this.prisma.auditLog.findMany({
      where: { OR: [{ action: { in: ADMIN_ACTIONS } }, { action: { startsWith: 'report.' } }] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, actorId: true, gymId: true, action: true, entityType: true, entityId: true, metadata: true, createdAt: true },
    });
    const rows = found.slice(0, limit);
    const ids = (pick: (r: (typeof rows)[number]) => string | null) => [...new Set(rows.map(pick).filter((x): x is string => x !== null))];
    const [actors, gyms] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: ids((r) => r.actorId) } }, select: { id: true, name: true } }),
      this.prisma.gym.findMany({ where: { id: { in: ids((r) => r.gymId) } }, select: { id: true, name: true } }),
    ]);
    const actorName = new Map(actors.map((a) => [a.id, a.name]));
    const gymName = new Map(gyms.map((g) => [g.id, g.name]));
    return {
      items: rows.map((r) => ({
        ...r,
        actorName: r.actorId ? (actorName.get(r.actorId) ?? null) : null,
        gymName: r.gymId ? (gymName.get(r.gymId) ?? null) : null,
      })),
      nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null,
    };
  }
}
