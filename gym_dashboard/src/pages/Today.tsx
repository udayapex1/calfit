import { useQuery } from '@tanstack/react-query'
import { AlertCircle, CalendarCheck, Dumbbell, IndianRupee, QrCode, UserPlus, UserRoundCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Dashboard, LiftRequest, Page, QuietMembers, Trends } from '@shared/types.ts'
import { gymPath, request, useMe } from '../api'
import { gymKey, useGym, useGymId } from '../gym'
import { firstName, formatDay, go, monthName, rupees, rupeesShort, todayIST, weekdayShort } from '../lib'
import { Avatar, Button, Card, Empty, H2, Head, Loaded, Stat, Tabs, Tag } from '../ui'

const tip = { contentStyle: { borderRadius: 16, border: '1px solid #dddde3', fontWeight: 700 }, cursor: { fill: '#12121a0d' } }

export default function Today() {
  const gymId = useGymId()
  const { data: me } = useMe()
  const { data: gym } = useGym()
  const dash = useQuery({ queryKey: [...gymKey(gymId), 'dashboard'], queryFn: ({ signal }) => request<Dashboard>(gymPath(gymId, '/dashboard'), { signal }), refetchInterval: 60_000 })
  const trends = useQuery({ queryKey: [...gymKey(gymId), 'trends'], queryFn: ({ signal }) => request<Trends>(gymPath(gymId, '/dashboard/trends'), { signal }) })
  const lifts = useQuery({ queryKey: [...gymKey(gymId), 'lift-requests', 'count'], queryFn: ({ signal }) => request<Page<LiftRequest>>(gymPath(gymId, '/lift-requests'), { signal, query: { limit: 1 } }) })
  const [days, setDays] = useState<'7' | '14' | '30'>('14')
  const quiet = useQuery({ queryKey: [...gymKey(gymId), 'quiet', days], queryFn: ({ signal }) => request<QuietMembers>(gymPath(gymId, '/dashboard/quiet-members'), { signal, query: { days, limit: 8 } }) })

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-5">
        <Head title={`Hello, ${firstName(me?.name ?? null)}`} sub={`${formatDay(todayIST())} · ${gym?.name ?? ''}`}>
          <Button variant="light" icon={QrCode} onClick={() => go('/qr')}>Check-in screen</Button>
          <Button icon={UserPlus} onClick={() => go('/members?add=1')}>Add member</Button>
        </Head>
        <Loaded query={dash} rows={2} height={110}>
          {(d) => <>
            <section aria-label="Today's numbers" className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat tone="lav" icon={CalendarCheck} value={d.attendance.today} label="Checked in today" hint={`About ${Math.round(d.attendance.dailyAverage30)} a day this month`} onClick={() => go('/attendance')} />
              <Stat tone="mint" icon={Users} value={d.members.active} label="Active members" hint={`+${d.members.joinedThisMonth} joined, ${d.members.leftThisMonth} left this month`} onClick={() => go('/members')} />
              <Stat tone="sun" icon={IndianRupee} value={rupees(d.fees.collectedThisMonth)} label="Collected this month" onClick={() => go('/fees')} />
              <Stat tone={d.fees.overdue.count ? 'danger' : 'white'} icon={AlertCircle} value={rupees(d.fees.overdue.outstanding)} label={`Overdue, ${d.fees.overdue.count} ${d.fees.overdue.count === 1 ? 'fee' : 'fees'}`} hint={`${rupees(d.fees.dueNext7Days.amount)} due in the next 7 days`} onClick={() => go('/fees/overdue')} />
            </section>
            <div className="flex flex-wrap gap-2">
              {d.members.pendingRequests > 0 && <Button variant="lemon" icon={UserRoundCheck} onClick={() => go('/requests')}>{d.members.pendingRequests} join {d.members.pendingRequests === 1 ? 'request' : 'requests'}</Button>}
              {(lifts.data?.items.length ?? 0) > 0 && <Button variant="light" icon={Dumbbell} onClick={() => go('/lifts')}>Lifts to verify</Button>}
              {d.members.invited > 0 && <Tag tone="white">{d.members.invited} invited, not joined yet</Tag>}
              <Tag tone="white">{d.team.activeTrainers} trainers · {d.team.activePlans} active plans</Tag>
            </div>
            <Card>
              <H2>Check-ins, last 7 days</H2>
              <div className="h-56" role="img" aria-label={`Check-ins per day: ${d.attendance.last7Days.map((x) => `${formatDay(x.date)} ${x.count}`).join(', ')}`}>
                <ResponsiveContainer>
                  <BarChart data={d.attendance.last7Days.map((x) => ({ d: weekdayShort(x.date), n: x.count, date: x.date }))}>
                    <CartesianGrid vertical={false} stroke="#eee" /><XAxis dataKey="d" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} width={30} tickLine={false} axisLine={false} />
                    <Tooltip {...tip} formatter={(v) => [v, 'Check-ins']} />
                    <Bar dataKey="n" radius={10}>{d.attendance.last7Days.map((x, i) => <Cell key={x.date} fill={i === 6 ? '#ffbd59' : '#b7a0fb'} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </>}
        </Loaded>
        <Card>
          <H2>Last 6 months</H2>
          <Loaded query={trends} rows={1} height={220}>
            {(t) => (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="h-56" role="img" aria-label="Members joined and left per month">
                  <ResponsiveContainer>
                    <BarChart data={t.months.map((m) => ({ m: monthName(m.month), Joined: m.joined, Left: m.left }))}>
                      <CartesianGrid vertical={false} stroke="#eee" /><XAxis dataKey="m" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} width={30} tickLine={false} axisLine={false} />
                      <Tooltip {...tip} /><Legend iconType="circle" /><Bar dataKey="Joined" fill="#b5ebc3" radius={8} /><Bar dataKey="Left" fill="#ffa8f5" radius={8} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="h-56" role="img" aria-label="Fees collected per month">
                  <ResponsiveContainer>
                    <BarChart data={t.months.map((m) => ({ m: monthName(m.month), Collected: m.collected }))}>
                      <CartesianGrid vertical={false} stroke="#eee" /><XAxis dataKey="m" tickLine={false} axisLine={false} /><YAxis width={48} tickLine={false} axisLine={false} tickFormatter={(v: number) => rupeesShort(v)} />
                      <Tooltip {...tip} formatter={(v) => [rupees(Number(v)), 'Collected']} /><Bar dataKey="Collected" fill="#ffbd59" radius={8} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </Loaded>
        </Card>
      </div>

      <aside className="min-w-0 space-y-5">
        <Card tone="ink">
          <H2>Haven't come in</H2>
          <div className="mb-3 [&_button[aria-pressed=false]]:border-white/20 [&_button[aria-pressed=false]]:bg-white/10 [&_button[aria-pressed=false]]:text-white [&_button[aria-pressed=true]]:bg-white [&_button[aria-pressed=true]]:text-ink"><Tabs label="Not seen for" items={[['7', '7 days'], ['14', '14 days'], ['30', '30 days']] as const} value={days} onChange={setDays} /></div>
          <Loaded query={quiet} rows={3} height={44}>
            {(q) => q.items.length === 0
              ? <p className="text-white/75">Everyone came in during the last {q.days} days.</p>
              : <ul className="space-y-2">{q.items.map((m) => (
                  <li key={m.memberId}><a href={`#/members/${m.memberId}`} className="flex items-center gap-3 rounded-full bg-white/10 p-1.5 pr-4 hover:bg-white/15">
                    <Avatar name={m.name} url={m.avatarUrl} size={34} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-bold">{m.name ?? 'Member'}</span><span className="block text-xs text-white/65">{m.lastCheckInDate ? `Last in ${formatDay(m.lastCheckInDate)}` : 'Never checked in'}</span></span>
                    {m.daysSince !== null && <strong className="tabular">{m.daysSince}d</strong>}
                  </a></li>
                ))}</ul>}
          </Loaded>
          <p className="mt-3 text-xs text-white/60">Call them or send a notice. A nudge brings many back.</p>
        </Card>
        <Card tone="sky">
          <H2>Quick actions</H2>
          <div className="grid grid-cols-2 gap-2">
            {([['/fees?new=1', 'Record a fee'], ['/attendance', 'Mark present'], ['/notices?new=1', 'Send a notice'], ['/members/import', 'Import CSV'], ['/templates', 'Workout plans'], ['/gym', 'Gym photos']] as const).map(([path, label]) => (
              <a key={path} href={`#${path}`} className="rounded-2xl bg-white/70 p-3 text-sm font-bold hover:bg-white">{label}</a>
            ))}
          </div>
        </Card>
        {dash.data?.members.active === 0 && dash.data.members.invited === 0 && <Empty icon={Users} title="No members yet" text="Add members one by one, import a CSV, or share your join code." action={<Button onClick={() => go('/members?add=1')}>Add member</Button>} />}
      </aside>
    </div>
  )
}
