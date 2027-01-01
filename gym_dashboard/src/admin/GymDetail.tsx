import { ArrowLeft, Ban, CalendarPlus, CheckCircle2, IndianRupee, Lock, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { request, usePages, useWrite } from '../api'
import { ago, plural, rupees } from '../lib'
import { Button, Card, Confirm, Empty, H2, Head, Input, Loaded, LoadMore, Modal, ReasonModal, Select, Tag, TextArea } from '../ui'
import { until } from './Gyms'
import { day, describe, METHOD, PlanTag, useAdmin } from './shared'
import type { AdminGymDetail, AuditEntry, Invoice, PayMethod } from './types'

const refresh = [['admin']]

function RecordPayment({ gym, open, onClose }: { gym: AdminGymDetail; open: boolean; onClose: () => void }) {
  const price = gym.subscription?.pricePerMonth ?? 499
  const [months, setMonths] = useState('1')
  const [amount, setAmount] = useState(String(price))
  const [method, setMethod] = useState<PayMethod>('UPI')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => { if (open) { setMonths('1'); setAmount(String(price)); setMethod('UPI'); setReference(''); setNote('') } }, [open, price])
  const save = useWrite({
    run: () => request(`/admin/gyms/${gym.gymId}/payments`, {
      method: 'POST',
      body: { months: Number(months), amount: Number(amount), method, ...(reference.trim() ? { reference: reference.trim() } : {}), ...(note.trim() ? { note: note.trim() } : {}) },
    }),
    refresh,
    done: `Payment recorded. ${gym.name} is on a paid plan.`,
    onDone: onClose,
  })
  const sub = gym.subscription
  const startsLater = sub?.status === 'TRIAL' || (sub?.status === 'ACTIVE' && sub.currentPeriodEnd)
  const valid = Number(months) >= 1 && amount.trim() !== '' && Number(amount) >= 0
  return (
    <Modal open={open} onClose={onClose} title="Record a payment">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate() }}>
        <p className="text-mute">For money the owner paid CALFIT directly, for example by UPI. The gym becomes a paid gym at once.</p>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Months" value={months} onChange={(e) => { setMonths(e.target.value); setAmount(String(price * Number(e.target.value))) }}>
            {[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{plural(m, 'month')}</option>)}
          </Select>
          <Input label="Amount (₹)" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
        <Select label="Paid by" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
          {(Object.keys(METHOD) as PayMethod[]).map((m) => <option key={m} value={m}>{METHOD[m]}</option>)}
        </Select>
        <Input label="UPI or bank reference" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} hint="Optional. The transaction id from the payment, to find it later." />
        <TextArea label="Note" rows={2} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        <p className="rounded-2xl bg-lav/40 p-3 text-sm font-bold">
          {startsLater ? `The paid time starts when the current ${sub?.status === 'TRIAL' ? 'trial' : 'paid period'} ends, so no days are lost.` : 'The paid time starts today.'} After it ends the gym gets 7 days of grace, then becomes read-only.
        </p>
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" icon={IndianRupee} busy={save.isPending} disabled={!valid}>Record {amount ? rupees(Number(amount)) : ''}</Button></div>
      </form>
    </Modal>
  )
}

function ExtendTrial({ gym, open, onClose }: { gym: AdminGymDetail; open: boolean; onClose: () => void }) {
  const todayIst = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)
  const [date, setDate] = useState('')
  useEffect(() => { if (open) setDate('') }, [open])
  const save = useWrite({
    run: () => request(`/admin/gyms/${gym.gymId}/subscription`, { method: 'PATCH', body: { trialEndsAt: new Date(`${date}T23:59:59+05:30`).toISOString() } }),
    refresh,
    done: `Trial extended to ${day(`${date}T12:00:00+05:30`)}.`,
    onDone: onClose,
  })
  return (
    <Modal open={open} onClose={onClose} title="Extend the free trial">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (date > todayIst) save.mutate() }}>
        <p className="text-mute">The trial lasts until the end of this day (IST). A read-only gym goes back on trial.</p>
        <Input label="Trial ends on" type="date" required min={todayIst} value={date} onChange={(e) => setDate(e.target.value)} hint={gym.subscription ? `Now: ${day(gym.subscription.trialEndsAt)}` : undefined} />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" icon={CalendarPlus} busy={save.isPending} disabled={!(date > todayIst)}>Extend trial</Button></div>
      </form>
    </Modal>
  )
}

export default function GymDetail({ gymId }: { gymId: string }) {
  const q = useAdmin<AdminGymDetail>(['gym', gymId], `/admin/gyms/${gymId}`)
  const invoices = useAdmin<{ items: Invoice[] }>(['gym', gymId, 'invoices'], `/admin/gyms/${gymId}/invoices`)
  const log = usePages<AuditEntry>(['admin', 'gym', gymId, 'log'], `/admin/gyms/${gymId}/audit-log`, { limit: 20 })
  const [dialog, setDialog] = useState<'' | 'pay' | 'trial' | 'lock' | 'suspend' | 'reactivate'>('')
  const close = () => setDialog('')

  const setStatus = useWrite({
    run: (v: { status: 'ACTIVE' | 'SUSPENDED'; reason: string }) => request(`/admin/gyms/${gymId}/status`, { method: 'PATCH', body: v }),
    refresh,
    done: (_r, v) => (v.status === 'SUSPENDED' ? 'Gym suspended.' : 'Gym reactivated.'),
    onDone: close,
  })
  const lock = useWrite({
    run: () => request(`/admin/gyms/${gymId}/subscription`, { method: 'PATCH', body: { status: 'READ_ONLY' } }),
    refresh,
    done: 'The gym is read-only now.',
    onDone: close,
  })

  return (
    <div>
      <a href="#/admin/gyms" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-mute hover:text-ink"><ArrowLeft size={16} />All gyms</a>
      <Loaded query={q} rows={3} height={120}>
        {(g) => (
          <>
            <Head title={g.name} sub={<span className="flex flex-wrap items-center gap-2">{[g.city, `Code ${g.code}`].filter(Boolean).join(' · ')}<PlanTag status={g.subscription?.status} />{g.status === 'SUSPENDED' && <Tag tone="danger">Suspended</Tag>}</span>}>
              <Button icon={IndianRupee} onClick={() => setDialog('pay')}>Record payment</Button>
              <Button variant="light" icon={CalendarPlus} onClick={() => setDialog('trial')}>Extend trial</Button>
            </Head>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0 space-y-5">
                <Card tone="lav">
                  <H2>CALFIT plan</H2>
                  {g.subscription ? (
                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div><dt className="text-sm opacity-70">Status</dt><dd className="text-lg font-extrabold">{until(g)}</dd></div>
                      <div><dt className="text-sm opacity-70">Price</dt><dd className="text-lg font-extrabold">{rupees(g.subscription.pricePerMonth)} / month</dd></div>
                      <div><dt className="text-sm opacity-70">Trial ended / ends</dt><dd className="text-lg font-extrabold">{day(g.subscription.trialEndsAt)}</dd></div>
                      <div><dt className="text-sm opacity-70">Grace ends</dt><dd className="text-lg font-extrabold">{day(g.subscription.graceEndsAt)}</dd></div>
                    </dl>
                  ) : <p>This gym has no plan row.</p>}
                </Card>

                <Card>
                  <H2>Payments to CALFIT</H2>
                  <Loaded query={invoices} rows={2} height={48}>
                    {({ items }) => items.length === 0 ? <p className="text-mute">No payments yet.</p> : (
                      <ul className="divide-y divide-line/60">
                        {items.map((i) => (
                          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                            <span><span className="block font-bold">{rupees(i.amount)} · {i.method ? METHOD[i.method] : 'Online'}</span>
                              <span className="block text-sm text-mute">{day(i.periodStart)} to {day(i.periodEnd)}{i.reference ? ` · Ref ${i.reference}` : ''}{i.note ? ` · ${i.note}` : ''}{i.providerPaymentId ? ` · Cashfree ${i.providerPaymentId}` : ''}</span></span>
                            <span className="text-sm text-mute">{i.paidAt ? `Paid ${day(i.paidAt)}` : i.status}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Loaded>
                </Card>

                <Card>
                  <H2>History</H2>
                  {log.isPending ? <p className="text-mute">Loading…</p> : log.items.length === 0 ? <p className="text-mute">Nothing recorded yet.</p> : (
                    <ul className="divide-y divide-line/60">
                      {log.items.map((e) => (
                        <li key={e.id} className="py-3 text-sm"><span className="block font-bold">{describe(e)}</span><span className="text-mute">{ago(e.createdAt)}{e.actorId ? '' : ' · admin key'}</span></li>
                      ))}
                    </ul>
                  )}
                  <LoadMore list={log} />
                </Card>
              </div>

              <div className="space-y-5">
                <Card>
                  <H2>Gym</H2>
                  <dl className="space-y-3 text-sm">
                    <div><dt className="text-mute">Owner</dt><dd className="font-bold">{g.owners.length ? g.owners.map((o) => <a key={o.userId} href={`#/admin/users/${o.userId}`} className="block hover:underline">{o.name ?? 'Owner'}{o.phoneMasked ? ` · ${o.phoneMasked}` : ''}</a>) : '—'}</dd></div>
                    <div><dt className="text-mute">Members</dt><dd className="font-bold">{g.members.active} active · {g.members.invited} invited · {g.members.pending} waiting</dd></div>
                    <div><dt className="text-mute">Trainers</dt><dd className="font-bold">{g.activeTrainers}</dd></div>
                    <div><dt className="text-mute">Last check-in</dt><dd className="font-bold">{g.lastCheckInAt ? ago(g.lastCheckInAt) : 'None yet'}</dd></div>
                    <div><dt className="text-mute">Address</dt><dd className="font-bold">{[g.address, g.city, g.state, g.pincode].filter(Boolean).join(', ') || '—'}</dd></div>
                    <div><dt className="text-mute">On CALFIT since</dt><dd className="font-bold">{day(g.createdAt)}</dd></div>
                  </dl>
                </Card>
                <Card>
                  <H2>Controls</H2>
                  <div className="flex flex-col gap-2">
                    {g.subscription?.status !== 'READ_ONLY' && <Button variant="light" icon={Lock} onClick={() => setDialog('lock')}>Make read-only now</Button>}
                    {g.status === 'ACTIVE'
                      ? <Button variant="danger" icon={Ban} onClick={() => setDialog('suspend')}>Suspend gym</Button>
                      : <Button icon={RotateCcw} onClick={() => setDialog('reactivate')}>Reactivate gym</Button>}
                  </div>
                  <p className="mt-3 text-sm text-mute">Read-only: the owner can look but not change anything. Suspended: the gym is hidden, members can't check in and reminders stop. Nothing is deleted.</p>
                </Card>
              </div>
            </div>

            <RecordPayment gym={g} open={dialog === 'pay'} onClose={close} />
            <ExtendTrial gym={g} open={dialog === 'trial'} onClose={close} />
            <Confirm open={dialog === 'lock'} onClose={close} title="Make this gym read-only?" action="Make read-only" danger busy={lock.isPending} onConfirm={() => lock.mutate()}
              text="The owner and trainers can still see everything but can't change anything until a payment is recorded or the trial is extended." />
            <ReasonModal open={dialog === 'suspend'} onClose={close} title={`Suspend ${g.name}?`} action="Suspend gym" busy={setStatus.isPending}
              text="Members can't check in, the gym is hidden from search and reminders stop. You can reactivate it later." onConfirm={(reason) => setStatus.mutate({ status: 'SUSPENDED', reason })} />
            <ReasonModal open={dialog === 'reactivate'} onClose={close} title={`Reactivate ${g.name}?`} action="Reactivate" busy={setStatus.isPending}
              text="The gym works normally again." onConfirm={(reason) => setStatus.mutate({ status: 'ACTIVE', reason })} />
          </>
        )}
      </Loaded>
      {q.data === undefined && !q.isPending && !q.error && <Empty icon={CheckCircle2} title="Gym not found" />}
    </div>
  )
}
