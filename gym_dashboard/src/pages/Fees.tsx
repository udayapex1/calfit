import { useQuery } from '@tanstack/react-query'
import { Download, IndianRupee, Pencil, Plus, ReceiptText, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Fee, FeeDetail, FeePlan, FeeStatus, Member, PaymentMethod, PaymentResult } from '@shared/types.ts'
import { fieldErrors, gymPath, queryClient, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { addDays, formatDay, formatRange, fullDate, go, parseAmount, parseIntIn, plural, rupees, saveCsv, todayIST, useRoute } from '../lib'
import { MemberPicker } from '../pickers'
import { Avatar, Button, Card, Empty, ErrorBox, H2, Head, IconButton, Input, Loaded, LoadMore, Modal, ReasonModal, Select, Skeleton, Table, Tabs, Tag, Td, TextArea, Th, Tr, type Tone } from '../ui'

export const FEE_STATUS: Record<FeeStatus, [string, Tone]> = {
  PENDING: ['Due', 'sky'], PARTIAL: ['Part paid', 'lemon'], PAID: ['Paid', 'mint'], OVERDUE: ['Overdue', 'danger'], WAIVED: ['Waived', 'app'],
}
const METHODS: [PaymentMethod, string][] = [['CASH', 'Cash'], ['UPI', 'UPI'], ['CARD', 'Card'], ['BANK_TRANSFER', 'Bank transfer'], ['OTHER', 'Other']]
const methodName = (m: PaymentMethod) => METHODS.find(([k]) => k === m)?.[1] ?? m
const TABS = [['all', 'All'], ['overdue', 'Overdue'], ['pending', 'Due'], ['partial', 'Part paid'], ['paid', 'Paid'], ['waived', 'Waived'], ['plans', 'Fee plans']] as const
type Tab = (typeof TABS)[number][0]

const feesKey = (gymId: string) => [...gymKey(gymId), 'fees'] as const
const plansKey = (gymId: string) => [...gymKey(gymId), 'fee-plans'] as const
const changed = (gymId: string) => [feesKey(gymId), [...gymKey(gymId), 'dashboard']]

export const useFeePlans = (includeInactive = false) => {
  const gymId = useGymId()
  return useQuery({ queryKey: [...plansKey(gymId), includeInactive], queryFn: ({ signal }) => request<{ items: FeePlan[] }>(gymPath(gymId, '/plans'), { query: { includeInactive: String(includeInactive) }, signal }), select: (d) => d.items })
}

export default function Fees({ tab: rawTab, feeId }: { tab: string; feeId: string | null }) {
  const tab: Tab = TABS.some(([t]) => t === rawTab) ? (rawTab as Tab) : 'all'
  const { params } = useRoute()
  const { writable } = useWritable()
  const [assigning, setAssigning] = useState(params.get('new') === '1')
  return (
    <>
      <Head title="Fees" sub="Every fee, payment and receipt.">
        <Button icon={Plus} disabled={!writable} onClick={() => setAssigning(true)}>Add a fee</Button>
      </Head>
      <div className="mb-4"><Tabs label="Show" items={TABS} value={tab} onChange={(t) => go(`/fees/${t}`)} /></div>
      {tab === 'plans' ? <FeePlans /> : <FeeList status={tab === 'all' ? undefined : tab.toUpperCase()} />}
      {feeId && <FeeModal feeId={feeId} onClose={() => go(`/fees/${tab}`)} />}
      <AssignFee open={assigning} onClose={() => setAssigning(false)} onDone={(f) => go(`/fees/${tab}?fee=${f.feeId}`)} />
    </>
  )
}

function FeeList({ status }: { status?: string }) {
  const gymId = useGymId()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const filter = { status, dueFrom: from || undefined, dueTo: to || undefined }
  const list = usePages<Fee>([...feesKey(gymId), 'list'], gymPath(gymId, '/fees'), filter)
  const [exporting, setExporting] = useState(false)
  const tab = status?.toLowerCase() ?? 'all'

  async function exportCsv() {
    setExporting(true)
    try {
      const all: Fee[] = []
      let cursor: string | undefined
      do {
        const page = await request<{ items: Fee[]; nextCursor: string | null }>(gymPath(gymId, '/fees'), { query: { ...filter, limit: 100, cursor } })
        all.push(...page.items)
        cursor = page.nextCursor ?? undefined
      } while (cursor && all.length < 10000)
      saveCsv(`fees-${todayIST()}.csv`, ['Member', 'Phone', 'Plan', 'From', 'To', 'Due', 'Amount', 'Paid', 'Waived', 'Balance', 'Status'],
        all.map((f) => [f.member.name, f.member.phone ?? f.member.phoneMasked, f.plan?.name, f.periodStart, f.periodEnd, f.dueDate, f.amount, f.amountPaid, f.waivedAmount, f.balance, FEE_STATUS[f.status][0]]))
    } finally { setExporting(false) }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-sm font-bold">Due from<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="ml-2 min-h-10 rounded-full border border-line bg-white px-3" /></label>
        <label className="text-sm font-bold">to<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="ml-2 min-h-10 rounded-full border border-line bg-white px-3" /></label>
        {(from || to) && <Button variant="ghost" sm onClick={() => { setFrom(''); setTo('') }}>Clear dates</Button>}
        <span className="flex-1" />
        <Button variant="light" sm icon={Download} busy={exporting} onClick={() => void exportCsv()}>Export CSV</Button>
      </div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={6} height={56} /> : list.items.length === 0
        ? <Empty icon={ReceiptText} title={status === 'OVERDUE' ? 'Nothing overdue' : 'No fees here'} text="Give a member a fee with “Add a fee”. Fees renew from the plan you choose." />
        : <FeeTable fees={list.items} open={(f) => go(`/fees/${tab}?fee=${f.feeId}`)} />}
      <LoadMore list={list} />
    </>
  )
}

export function FeeTable({ fees, open, showMember = true }: { fees: Fee[]; open: (f: Fee) => void; showMember?: boolean }) {
  return (
    <Table label="Fees">
      <thead><tr>{showMember && <Th>Member</Th>}<Th>Plan</Th><Th>Period</Th><Th>Due</Th><Th className="text-right">Amount</Th><Th className="text-right">Balance</Th><Th>Status</Th></tr></thead>
      <tbody>{fees.map((f) => (
        <Tr key={f.feeId} onClick={() => open(f)}>
          {showMember && <Td><span className="flex items-center gap-3 font-bold"><Avatar name={f.member.name} url={f.member.avatarUrl} size={32} />{f.member.name ?? 'Unnamed'}</span></Td>}
          <Td>{f.plan?.name ?? 'Custom'}</Td>
          <Td className="text-mute">{formatRange(f.periodStart, f.periodEnd)}</Td>
          <Td>{formatDay(f.dueDate)}</Td>
          <Td className="tabular text-right">{rupees(f.amount)}</Td>
          <Td className="tabular text-right font-bold">{rupees(f.balance)}</Td>
          <Td><Tag tone={FEE_STATUS[f.status][1]}>{FEE_STATUS[f.status][0]}</Tag></Td>
        </Tr>
      ))}</tbody>
    </Table>
  )
}

// ------------------------------------------------------------------ one fee

export function FeeModal({ feeId, onClose }: { feeId: string; onClose: () => void }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const fee = useQuery({ queryKey: [...feesKey(gymId), feeId], queryFn: ({ signal }) => request<FeeDetail>(gymPath(gymId, `/fees/${feeId}`), { signal }) })
  const [paying, setPaying] = useState(false)
  const [waiving, setWaiving] = useState(false)
  const [reversing, setReversing] = useState<string | null>(null)
  const show = (f: FeeDetail) => queryClient.setQueryData([...feesKey(gymId), f.feeId], f)
  const waive = useWrite<string, FeeDetail>({ run: (reason) => request(gymPath(gymId, `/fees/${feeId}/waive`), { method: 'POST', body: { reason } }), refresh: changed(gymId), done: 'Balance waived', onDone: (f) => { show(f); setWaiving(false) } })
  const reverse = useWrite<{ paymentId: string; reason: string }, PaymentResult>({
    run: ({ paymentId, reason }) => request(gymPath(gymId, `/fees/${feeId}/payments/${paymentId}/reverse`), { method: 'POST', body: { reason } }),
    refresh: changed(gymId), done: 'Payment reversed', onDone: (r) => { show(r.fee); setReversing(null) },
  })
  const open = (f: FeeDetail) => f.status !== 'PAID' && f.status !== 'WAIVED' && f.balance > 0
  return (
    <Modal open onClose={onClose} title="Fee" wide>
      <Loaded query={fee}>{(f) => (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center gap-4">
            <Avatar name={f.member.name} url={f.member.avatarUrl} size={48} />
            <div className="min-w-0 flex-1">
              <a href={`#/members/${f.memberId}?tab=fees`} className="text-lg font-extrabold hover:underline">{f.member.name ?? 'Unnamed'}</a>
              <p className="text-sm text-mute">{f.plan?.name ?? 'Custom fee'} · {formatRange(f.periodStart, f.periodEnd)} · due {formatDay(f.dueDate)}</p>
            </div>
            <Tag tone={FEE_STATUS[f.status][1]}>{FEE_STATUS[f.status][0]}</Tag>
          </Card>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Amount', f.amount], ['Paid', f.amountPaid], ['Waived', f.waivedAmount], ['Balance', f.balance]].map(([l, v]) => (
              <Card key={l as string} tone={l === 'Balance' && f.balance > 0 ? 'lemon' : 'white'} className="!p-4"><p className="text-xs font-bold text-mute">{l}</p><p className="tabular text-xl font-extrabold">{rupees(v as number)}</p></Card>
            ))}
          </div>
          {open(f) && writable && (
            <div className="flex flex-wrap gap-2">
              <Button icon={IndianRupee} onClick={() => setPaying(true)}>Record payment</Button>
              <Button variant="light" onClick={() => setWaiving(true)}>Waive the balance</Button>
            </div>
          )}
          <div>
            <H2>Payments</H2>
            {f.payments.length === 0 ? <p className="text-mute">No payments yet.</p> : (
              <ul className="space-y-2">{f.payments.map((p) => (
                <li key={p.paymentId} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className={`tabular font-extrabold ${p.kind === 'REVERSAL' ? 'text-danger' : ''} ${p.reversed ? 'line-through' : ''}`}>{p.kind === 'REVERSAL' ? '−' : ''}{rupees(Math.abs(p.amount))}</span>
                    <span className="ml-2 text-sm text-mute">{methodName(p.method)} · {fullDate(p.paidAt)} · receipt {p.receiptNo}{p.reversesReceiptNo && ` · reverses ${p.reversesReceiptNo}`}</span>
                    {p.note && <span className="block text-sm">{p.note}</span>}
                  </span>
                  {p.reversed && <Tag>Reversed</Tag>}
                  {p.kind === 'PAYMENT' && !p.reversed && writable && <Button variant="ghost" sm icon={Undo2} onClick={() => setReversing(p.paymentId)}>Reverse</Button>}
                </li>
              ))}</ul>
            )}
          </div>
          <RecordPayment fee={f} open={paying} onClose={() => setPaying(false)} onDone={(r) => { show(r.fee); setPaying(false) }} />
        </div>
      )}</Loaded>
      <ReasonModal open={waiving} onClose={() => setWaiving(false)} title="Waive the balance?" text="The member will owe nothing more for this fee. Payments already made stay." action="Waive" busy={waive.isPending} onConfirm={(r) => waive.mutate(r)} />
      <ReasonModal open={!!reversing} onClose={() => setReversing(null)} title="Reverse this payment?" text="A reversal receipt is added and the balance goes back up. Use it for a payment entered by mistake or refunded." action="Reverse" busy={reverse.isPending} onConfirm={(reason) => reversing && reverse.mutate({ paymentId: reversing, reason })} />
    </Modal>
  )
}

function RecordPayment({ fee, open, onClose, onDone }: { fee: FeeDetail; open: boolean; onClose: () => void; onDone: (r: PaymentResult) => void }) {
  const gymId = useGymId()
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [paidOn, setPaidOn] = useState(todayIST())
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setAmount(String(fee.balance)); setMethod('CASH'); setPaidOn(todayIST()); setNote(''); setErrors({}) } }, [open, fee.balance])
  const pay = useWrite<{ amount: number; method: PaymentMethod; paidAt?: string; note?: string }, PaymentResult>({
    run: (body) => request(gymPath(gymId, `/fees/${fee.feeId}/payments`), { method: 'POST', body }),
    refresh: changed(gymId), done: (r) => `Payment recorded. Receipt ${r.payment.receiptNo}`, onDone,
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const submit = () => {
    const a = parseAmount(amount)
    if (!a || a <= 0) return setErrors({ amount: 'Enter the amount paid.' })
    if (a > fee.balance) return setErrors({ amount: `The balance is ${rupees(fee.balance)}.` })
    pay.mutate({ amount: a, method, paidAt: paidOn === todayIST() ? undefined : `${paidOn}T12:00:00+05:30`, note: note.trim() || undefined })
  }
  return (
    <Modal open={open} onClose={onClose} title="Record a payment">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Input label="Amount (₹)" required inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} hint={`Balance ${rupees(fee.balance)}`} />
        <Select label="Paid by" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{METHODS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Select>
        <Input label="Paid on" type="date" value={paidOn} max={todayIST()} onChange={(e) => setPaidOn(e.target.value || todayIST())} error={errors.paidAt} />
        <TextArea label="Note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} error={errors.note} hint="Optional, such as a UPI reference." />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={pay.isPending}>Save payment</Button></div>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ give a fee

export function AssignFee({ open, onClose, member: fixed, onDone }: { open: boolean; onClose: () => void; member?: { memberId: string; name: string | null }; onDone?: (f: FeeDetail) => void }) {
  const gymId = useGymId()
  const plans = useFeePlans()
  const [member, setMember] = useState<Member | null>(null)
  const [planId, setPlanId] = useState('')
  const [start, setStart] = useState(todayIST())
  const [due, setDue] = useState('')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const plan = plans.data?.find((p) => p.planId === planId)
  useEffect(() => { if (open) { setMember(null); setStart(todayIST()); setDue(''); setReason(''); setErrors({}) } }, [open])
  useEffect(() => { if (open && !planId && plans.data?.[0]) setPlanId(plans.data[0].planId) }, [open, planId, plans.data])
  useEffect(() => { if (plan) setAmount(String(plan.price)) }, [plan])
  const memberId = fixed?.memberId ?? member?.memberId
  const give = useWrite<{ planId: string; startDate: string; dueDate?: string; amount?: number; amountReason?: string }, FeeDetail>({
    run: (body) => request(gymPath(gymId, `/members/${memberId}/fees`), { method: 'POST', body }),
    refresh: changed(gymId), done: 'Fee added', onDone: (f) => { onClose(); onDone?.(f) },
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const a = parseAmount(amount)
  const custom = plan && a !== null && a !== plan.price
  const submit = () => {
    const e: Record<string, string> = {}
    if (!memberId) e.member = 'Choose a member.'
    if (!plan) e.planId = 'Choose a fee plan.'
    if (a === null || a < 0) e.amount = 'Enter the amount.'
    if (custom && reason.trim().length < 3) e.amountReason = 'Say why the amount is different.'
    setErrors(e)
    if (Object.keys(e).length || !plan || a === null) return
    give.mutate({ planId: plan.planId, startDate: start, dueDate: due || undefined, amount: custom ? a : undefined, amountReason: custom ? reason.trim() : undefined })
  }
  return (
    <Modal open={open} onClose={onClose} title={fixed ? `Add a fee for ${fixed.name ?? 'this member'}` : 'Add a fee'}>
      {plans.data?.length === 0 ? (
        <Empty icon={ReceiptText} title="Make a fee plan first" text="A plan is a price for a length of time, like ₹1,500 for 30 days." action={<Button onClick={() => { onClose(); go('/fees/plans') }}>Go to fee plans</Button>} />
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
          {!fixed && <><MemberPicker value={member} onPick={setMember} />{errors.member && <p className="text-sm font-bold text-danger">{errors.member}</p>}</>}
          <Select label="Fee plan" required value={planId} onChange={(e) => setPlanId(e.target.value)} error={errors.planId}>
            {plans.data?.map((p) => <option key={p.planId} value={p.planId}>{p.name} · {rupees(p.price)} for {plural(p.durationDays, 'day')}</option>)}
          </Select>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Starts on" type="date" required value={start} onChange={(e) => setStart(e.target.value || todayIST())} error={errors.startDate} hint={plan ? `Ends ${formatDay(addDays(start, plan.durationDays - 1))}` : undefined} />
            <Input label="Due on" type="date" value={due} min={start} onChange={(e) => setDue(e.target.value)} error={errors.dueDate} hint="Empty: the start date." />
          </div>
          <Input label="Amount (₹)" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
          {custom && <Input label="Why a different amount?" required value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} error={errors.amountReason} placeholder="Festival offer" />}
          <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={give.isPending}>Add fee</Button></div>
        </form>
      )}
    </Modal>
  )
}

// ------------------------------------------------------------------ fee plans

function FeePlans() {
  const plans = useFeePlans(true)
  const { writable } = useWritable()
  const [editing, setEditing] = useState<FeePlan | 'new' | null>(null)
  return (
    <>
      <div className="mb-4 flex justify-end"><Button variant="light" icon={Plus} disabled={!writable} onClick={() => setEditing('new')}>New fee plan</Button></div>
      <Loaded query={plans}>{(items) => items.length === 0
        ? <Empty icon={ReceiptText} title="No fee plans yet" text="Make plans like “Monthly” (30 days) or “Quarterly” (90 days). You choose one when you give a member a fee." action={<Button disabled={!writable} onClick={() => setEditing('new')}>New fee plan</Button>} />
        : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map((p) => (
            <Card key={p.planId} tone={p.isActive ? 'white' : 'app'} className="flex flex-col gap-2">
              <div className="flex items-start gap-2"><h3 className="flex-1 text-lg font-extrabold">{p.name}</h3>{!p.isActive && <Tag>Turned off</Tag>}{writable && <IconButton icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEditing(p)} />}</div>
              <p className="tabular text-2xl font-extrabold">{rupees(p.price)}<span className="text-base font-bold text-mute"> / {plural(p.durationDays, 'day')}</span></p>
              {p.description && <p className="text-sm text-mute">{p.description}</p>}
            </Card>
          ))}</div>}
      </Loaded>
      <PlanForm plan={editing} onClose={() => setEditing(null)} />
    </>
  )
}

function PlanForm({ plan, onClose }: { plan: FeePlan | 'new' | null; onClose: () => void }) {
  const gymId = useGymId()
  const old = plan === 'new' ? null : plan
  const [name, setName] = useState('')
  const [days, setDays] = useState('30')
  const [price, setPrice] = useState('')
  const [description, setDescription] = useState('')
  const [active, setActive] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!plan) return
    setName(old?.name ?? ''); setDays(String(old?.durationDays ?? 30)); setPrice(old ? String(old.price) : ''); setDescription(old?.description ?? ''); setActive(old?.isActive ?? true); setErrors({})
  }, [plan, old])
  const save = useWrite<Record<string, unknown>, FeePlan>({
    run: (body) => request(gymPath(gymId, old ? `/plans/${old.planId}` : '/plans'), { method: old ? 'PATCH' : 'POST', body }),
    refresh: [plansKey(gymId), feesKey(gymId)], done: old ? 'Plan saved' : 'Plan added', onDone: onClose,
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const submit = () => {
    const d = parseIntIn(days, 1, 3650)
    const p = parseAmount(price)
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = 'Enter a name.'
    if (!d) e.durationDays = 'Enter the number of days.'
    if (p === null || p < 0) e.price = 'Enter the price.'
    setErrors(e)
    if (Object.keys(e).length || !d || p === null) return
    const body = { name: name.trim(), durationDays: d, price: p, description: description.trim() || (old?.description ? null : undefined) }
    save.mutate(old ? { ...body, isActive: active } : body)
  }
  return (
    <Modal open={!!plan} onClose={onClose} title={old ? 'Edit fee plan' : 'New fee plan'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Input label="Name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} error={errors.name} placeholder="Monthly" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Length in days" required inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} error={errors.durationDays} />
          <Input label="Price (₹)" required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.price} />
        </div>
        <TextArea label="Description" rows={2} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
        {old && <label className="flex items-center gap-3 font-bold"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5 accent-ink" />Can be given to members</label>}
        {old && <p className="text-sm text-mute">A new price or length applies to fees given from now on. Fees already given stay as they are.</p>}
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  )
}
