import { Building2, CalendarCheck, CheckCircle2, Flag, Inbox, UserPlus, Users } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { go, plural, rupees } from '../lib'
import { Button, Card, Empty, H2, Head, Loaded, Stat } from '../ui'
import { day, PLAN, PlanTag, useAdmin } from './shared'
import type { Overview as Data, PlanStatus } from './types'

const tip = { contentStyle: { borderRadius: 16, border: '1px solid #dddde3', fontWeight: 700 }, cursor: { fill: '#12121a0d' } }
const short = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function Overview() {
  const q = useAdmin<Data>(['overview'], '/admin/overview')
  return (
    <div>
      <Head title="CALFIT overview" sub="Everything on the platform, right now." />
      <Loaded query={q} rows={3} height={110}>
        {(d) => {
          const plans = Object.entries(d.gyms.plans) as [PlanStatus, number][]
          const planTotal = plans.reduce((a, [, n]) => a + n, 0) || 1
          return (
            <div className="space-y-5">
              <section aria-label="Platform numbers" className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat tone="lav" icon={Users} value={d.users.total} label="People" hint={`+${d.users.new7Days} this week, +${d.users.new30Days} in 30 days${d.users.suspended ? `, ${d.users.suspended} suspended` : ''}`} onClick={() => go('/admin/users')} />
                <Stat tone="sun" icon={Building2} value={d.gyms.total} label="Gyms" hint={d.gyms.suspended ? `${d.gyms.suspended} suspended` : undefined} onClick={() => go('/admin/gyms')} />
                <Stat tone="mint" icon={UserPlus} value={d.members.active} label="Active gym members" />
                <Stat tone="sky" icon={CalendarCheck} value={d.activity.checkInsToday} label="Check-ins today" hint={plural(d.activity.posts7Days, 'post') + ' this week'} />
              </section>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
                <div className="min-w-0 space-y-5">
                  <section aria-label="Revenue" className="grid gap-3 sm:grid-cols-3">
                    <Stat tone="ink" value={rupees(d.revenue.monthlyRecurring)} label="Monthly recurring" hint="Paid and grace gyms, at their monthly price" />
                    <Stat value={rupees(d.revenue.collectedThisMonth)} label="Collected this month" />
                    <Stat value={rupees(d.revenue.collectedAllTime)} label="Collected, all time" />
                  </section>

                  <Card>
                    <H2>Gyms by plan</H2>
                    <div className="flex h-5 overflow-hidden rounded-full bg-app" aria-hidden="true">
                      {plans.map(([s, n]) => n > 0 && <div key={s} className={`bg-${PLAN[s][1]}`} style={{ width: `${(n / planTotal) * 100}%` }} />)}
                    </div>
                    <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {plans.map(([s, n]) => (
                        <li key={s}><button type="button" onClick={() => go(`/admin/gyms?plan=${s}`)} className="flex w-full items-center justify-between gap-2 rounded-2xl border border-line/70 px-3 py-2 text-left hover:border-ink">
                          <PlanTag status={s} /><span className="text-lg font-extrabold tabular">{n}</span></button></li>
                      ))}
                    </ul>
                  </Card>

                  <Card>
                    <H2>Last 30 days</H2>
                    <div className="h-64" role="img" aria-label={`Check-ins and sign-ups per day for the last 30 days. Today: ${d.last30Days.at(-1)?.checkIns ?? 0} check-ins, ${d.last30Days.at(-1)?.signups ?? 0} sign-ups.`}>
                      <ResponsiveContainer>
                        <BarChart data={d.last30Days.map((x) => ({ d: short(x.date), 'Check-ins': x.checkIns, 'Sign-ups': x.signups }))}>
                          <CartesianGrid vertical={false} stroke="#eee" />
                          <XAxis dataKey="d" tickLine={false} axisLine={false} minTickGap={24} />
                          <YAxis allowDecimals={false} width={30} tickLine={false} axisLine={false} />
                          <Tooltip {...tip} /><Legend iconType="circle" />
                          <Bar dataKey="Check-ins" fill="#b7a0fb" radius={6} /><Bar dataKey="Sign-ups" fill="#ffbd59" radius={6} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                </div>

                <div className="space-y-5">
                  {d.activity.newDemoRequests > 0 && (
                    <Card tone="lemon" className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 font-extrabold"><Inbox size={18} />{plural(d.activity.newDemoRequests, 'new demo request')}</span>
                      <Button sm onClick={() => go('/admin/demos')}>Open</Button>
                    </Card>
                  )}
                  {d.activity.openReports > 0 && (
                    <Card tone="danger" className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 font-extrabold"><Flag size={18} />{plural(d.activity.openReports, 'open report')}</span>
                      <Button sm variant="danger" onClick={() => go('/admin/reports')}>Review</Button>
                    </Card>
                  )}
                  <Card>
                    <H2>Needs attention</H2>
                    {d.attention.length === 0
                      ? <Empty icon={CheckCircle2} tone="mint" title="All good" text="No trials or paid plans ending in the next two weeks." />
                      : (
                        <ul className="space-y-2">
                          {d.attention.map((g) => (
                            <li key={g.gymId}>
                              <a href={`#/admin/gyms/${g.gymId}`} className="flex items-center gap-3 rounded-2xl border border-line/70 p-3 hover:border-ink">
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-bold">{g.name}</span>
                                  <span className="block text-sm text-mute">
                                    {g.status === 'READ_ONLY' ? 'Locked until they pay' : g.until ? `${g.status === 'TRIAL' ? 'Trial ends' : g.status === 'GRACE' ? 'Locks' : 'Renews'} ${day(g.until)}${g.daysLeft !== null ? ` · ${plural(g.daysLeft, 'day')}` : ''}` : ''}
                                  </span>
                                </span>
                                <PlanTag status={g.status} />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                  </Card>
                </div>
              </div>
            </div>
          )
        }}
      </Loaded>
    </div>
  )
}
