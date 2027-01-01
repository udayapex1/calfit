import { ArrowLeft, Ban, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { request, useMe, useWrite } from '../api'
import { ago, plural } from '../lib'
import { Avatar, Button, Card, H2, Loaded, ReasonModal, Stat, Tag } from '../ui'
import { day, useAdmin } from './shared'
import { ROLE } from './Users'
import type { AdminUserDetail } from './types'

const STATUS: Record<string, string> = { ACTIVE: 'Active', PENDING: 'Asked to join', INVITED: 'Invited' }

export default function UserDetail({ userId }: { userId: string }) {
  const { data: me } = useMe()
  const q = useAdmin<AdminUserDetail>(['user', userId], `/admin/users/${userId}`)
  const [dialog, setDialog] = useState<'' | 'suspend' | 'reactivate'>('')
  const close = () => setDialog('')
  const setStatus = useWrite({
    run: (v: { status: 'ACTIVE' | 'SUSPENDED'; reason: string }) => request(`/admin/users/${userId}/status`, { method: 'PATCH', body: v }),
    refresh: [['admin']],
    done: (_r, v) => (v.status === 'SUSPENDED' ? 'Account suspended. They cannot use CALFIT now.' : 'Account reactivated.'),
    onDone: close,
  })
  return (
    <div>
      <a href="#/admin/users" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-mute hover:text-ink"><ArrowLeft size={16} />All people</a>
      <Loaded query={q} rows={3} height={120}>
        {(u) => (
          <>
            <header className="mb-5 flex flex-wrap items-center gap-4">
              <Avatar name={u.name} url={u.avatarUrl} size={72} />
              <div className="min-w-0 flex-1">
                <h1 className="text-3xl font-extrabold tracking-tight">{u.name ?? 'No name yet'}</h1>
                <p className="flex flex-wrap items-center gap-2 text-mute">{u.username ? `@${u.username}` : 'No username'} · joined {day(u.createdAt)}
                  {u.platformRole === 'ADMIN' && <Tag tone="lav">CALFIT admin</Tag>}
                  {u.status === 'SUSPENDED' && <Tag tone="danger">Suspended</Tag>}
                  {u.status === 'DELETED' && <Tag tone="danger">Deleted {day(u.deletedAt)}</Tag>}</p>
              </div>
              {u.id !== me?.id && u.status === 'ACTIVE' && <Button variant="danger" icon={Ban} onClick={() => setDialog('suspend')}>Suspend</Button>}
              {u.status === 'SUSPENDED' && <Button icon={RotateCcw} onClick={() => setDialog('reactivate')}>Reactivate</Button>}
            </header>

            <section aria-label="Activity" className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat tone="sun" value={u.streak?.currentStreak ?? 0} label="Day streak" hint={`Best ${u.streak?.longestStreak ?? 0}`} />
              <Stat tone="lav" value={u.streak?.totalCheckIns ?? 0} label="Check-ins" hint={u.lastCheckIn ? `Last ${ago(u.lastCheckIn.at)} at ${u.lastCheckIn.gymName}` : 'None yet'} />
              <Stat tone="mint" value={u.postsCount} label="Posts" hint={`${u.followersCount} followers · ${u.followingCount} following`} />
              <Stat tone={u.reportsAgainst ? 'danger' : 'white'} value={u.reportsAgainst} label="Times reported" hint={`Reported others ${plural(u.reportsFiled, 'time')}`} />
            </section>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <H2>Account</H2>
                <dl className="space-y-3 text-sm">
                  <div><dt className="text-mute">Email</dt><dd className="font-bold">{u.email ?? '—'}</dd></div>
                  <div><dt className="text-mute">Phone</dt><dd className="font-bold">{u.phoneMasked ?? 'Not added'}{u.phoneMasked && !u.phoneVerified ? ' (not verified)' : ''}</dd></div>
                  <div><dt className="text-mute">Profile</dt><dd className="font-bold">{u.profileCompleted ? 'Complete' : 'Not finished'} · {u.privacy === 'PRIVATE' ? 'Private' : 'Public'}</dd></div>
                  <div><dt className="text-mute">Last sign-in</dt><dd className="font-bold">{u.lastSignIn ? `${ago(u.lastSignIn.at)}${u.lastSignIn.platform ? ` on ${u.lastSignIn.platform}` : ''}` : '—'} · {plural(u.activeSessions, 'device')} signed in</dd></div>
                  {u.bio && <div><dt className="text-mute">Bio</dt><dd>{u.bio}</dd></div>}
                </dl>
              </Card>
              <Card>
                <H2>Gyms</H2>
                {u.gyms.length === 0 ? <p className="text-mute">Not in any gym.</p> : (
                  <ul className="space-y-2">
                    {u.gyms.map((g) => (
                      <li key={`${g.gymId}-${g.role}`}>
                        <a href={`#/admin/gyms/${g.gymId}`} className="flex items-center justify-between gap-3 rounded-2xl border border-line/70 p-3 hover:border-ink">
                          <span className="font-bold">{g.gymName}</span>
                          <span className="flex gap-1"><Tag tone={g.role === 'OWNER' ? 'sun' : g.role === 'TRAINER' ? 'sky' : 'white'}>{ROLE[g.role]}</Tag>{g.status !== 'ACTIVE' && <Tag>{STATUS[g.status] ?? g.status}</Tag>}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <ReasonModal open={dialog === 'suspend'} onClose={close} title={`Suspend ${u.name ?? 'this person'}?`} action="Suspend" busy={setStatus.isPending}
              text="They can't use CALFIT until you reactivate them. Nothing of theirs is deleted." onConfirm={(reason) => setStatus.mutate({ status: 'SUSPENDED', reason })} />
            <ReasonModal open={dialog === 'reactivate'} onClose={close} title={`Reactivate ${u.name ?? 'this person'}?`} action="Reactivate" busy={setStatus.isPending}
              text="They can sign in and use CALFIT again." onConfirm={(reason) => setStatus.mutate({ status: 'ACTIVE', reason })} />
          </>
        )}
      </Loaded>
    </div>
  )
}
