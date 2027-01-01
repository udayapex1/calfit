import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, CreditCard, ShieldCheck, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorText, fieldErrors, gymPath, queryClient, request, useWrite } from '../api'
import { gymKey, useGymId } from '../gym'
import { chooseGym, rupees, toIndianPhone } from '../lib'
import { Button, Card, Empty, H2, Head, Input, Loaded, Modal, Spinner, Table, Tag, Td, Th, Tr } from '../ui'

type PlanId = 'MONTHLY' | 'YEARLY'
interface BillingPlan { id: PlanId; months: number; amount: number }
interface Billing {
  online: boolean
  mode: 'sandbox' | 'production'
  plans: BillingPlan[]
  subscription: { status: 'TRIAL' | 'ACTIVE' | 'GRACE' | 'READ_ONLY'; trialEndsAt: string; currentPeriodEnd: string | null; graceEndsAt: string | null; pricePerMonth: number } | null
  invoices: { id: string; amount: number; periodStart: string; periodEnd: string; method: string | null; paidAt: string | null; online: boolean }[]
}
interface Checkout { orderId: string; paymentSessionId: string; mode: 'sandbox' | 'production' }
interface OrderCheck { orderId: string; status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED'; amount: number; months: number; failureReason: string | null; paidUntil: string | null }

const PHONE_KEY = 'calfit.billing.phone'
const STATUS: Record<string, [string, 'sky' | 'mint' | 'lemon' | 'danger']> = { TRIAL: ['Free trial', 'sky'], ACTIVE: ['Active', 'mint'], GRACE: ['Payment due', 'lemon'], READ_ONLY: ['Read-only', 'danger'] }
const METHOD: Record<string, string> = { UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Net banking / bank', CASH: 'Cash', OTHER: 'Other' }
const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const planName = (months: number) => (months === 12 ? '1 year' : months === 1 ? '1 month' : `${months} months`)
const billingKey = (gymId: string) => [...gymKey(gymId), 'billing'] as const

// When paid time would start: after a running trial or paid period, else today.
function startsOn(s: Billing['subscription']): string | null {
  if (!s) return null
  const now = Date.now()
  const from = s.status === 'TRIAL' ? s.trialEndsAt : s.status === 'ACTIVE' || s.status === 'GRACE' ? s.currentPeriodEnd : null
  return from && new Date(from).getTime() > now ? from : null
}

// Cashfree's checkout script, loaded only when someone pays.
let sdk: Promise<void> | null = null
function loadCashfree(): Promise<void> {
  sdk ??= new Promise<void>((resolve, reject) => {
    const s = Object.assign(document.createElement('script'), { src: 'https://sdk.cashfree.com/js/v3/cashfree.js', async: true })
    s.onload = () => resolve()
    s.onerror = () => { sdk = null; reject(new Error('Could not load the payment page. Check your internet and try again.')) }
    document.head.appendChild(s)
  })
  return sdk
}
type CashfreeFactory = (o: { mode: 'sandbox' | 'production' }) => { checkout: (o: { paymentSessionId: string; redirectTarget: '_self' }) => Promise<{ error?: { message?: string } }> }

export default function BillingPage() {
  const gymId = useGymId()
  const billing = useQuery({ queryKey: billingKey(gymId), queryFn: ({ signal }) => request<Billing>(gymPath(gymId, '/billing'), { signal }), enabled: !!gymId })
  const [paying, setPaying] = useState<BillingPlan | null>(null)
  return (
    <>
      <Head title="Plan & billing" sub="Your CALFIT plan for this gym. Members never pay this." />
      <ReturnFromCashfree />
      <Loaded query={billing} rows={3}>{(b) => (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {b.mode === 'sandbox' && b.online && <p className="rounded-2xl bg-lav p-3 text-sm font-bold">Test mode: use Cashfree test cards or UPI. No real money moves.</p>}
            {b.online ? (
              <div className="grid gap-4 md:grid-cols-2">
                {b.plans.map((p) => {
                  const full = b.subscription ? b.subscription.pricePerMonth * p.months : p.amount
                  const saved = full - p.amount
                  return (
                    <Card key={p.id} tone={p.id === 'YEARLY' ? 'lemon' : 'white'} className="flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-extrabold">{p.id === 'YEARLY' ? 'Yearly' : 'Monthly'}</h2>
                        {saved > 0 && <Tag tone="white">Save {rupees(saved)}</Tag>}
                      </div>
                      <p className="mt-3 text-4xl font-extrabold tracking-tight">{rupees(p.amount)}</p>
                      <p className="text-sm text-mute">{p.id === 'YEARLY' ? `for 12 months (${rupees(Math.round(p.amount / 12))} a month)` : 'for 1 month'}</p>
                      <ul className="mt-4 flex-1 space-y-1 text-sm">
                        <li>Every feature, no member limit</li>
                        <li>Pay by UPI, card or net banking</li>
                      </ul>
                      <Button className="mt-5 w-full" variant={p.id === 'YEARLY' ? 'ink' : 'light'} icon={CreditCard} onClick={() => setPaying(p)}>Pay {rupees(p.amount)}</Button>
                    </Card>
                  )
                })}
              </div>
            ) : (
              <Card tone="sky"><H2>Online payment is not on yet</H2><p className="text-sm">To pay for your plan now, contact CALFIT support. We will mark your payment here.</p></Card>
            )}
            <History b={b} />
          </div>
          <div className="order-first xl:order-none"><StatusCard b={b} /></div>
        </div>
      )}</Loaded>
      {paying && billing.data && <PayModal plan={paying} b={billing.data} onClose={() => setPaying(null)} />}
    </>
  )
}

function StatusCard({ b }: { b: Billing }) {
  const s = b.subscription
  if (!s) return null
  const [label, tone] = STATUS[s.status] ?? [s.status, 'sky']
  const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-3"><dt>{k}</dt><dd className="text-right font-bold">{v}</dd></div>
  return (
    <Card tone={tone} className="h-fit">
      <H2 action={<Tag tone="white">{label}</Tag>}>Your plan</H2>
      <dl className="space-y-2 text-sm">
        {s.status === 'TRIAL' && <Row k="Free trial ends" v={date(s.trialEndsAt)} />}
        {s.currentPeriodEnd && s.status !== 'TRIAL' && <Row k="Paid until" v={date(s.currentPeriodEnd)} />}
        {s.status === 'GRACE' && s.graceEndsAt && <Row k="Pay by" v={date(s.graceEndsAt)} />}
        <Row k="Price" v={`${rupees(s.pricePerMonth)} a month`} />
      </dl>
      {s.status === 'TRIAL' && <p className="mt-3 text-sm">Paying now does not cut your trial short: paid time starts when the trial ends.</p>}
      {s.status === 'GRACE' && <p className="mt-3 text-sm font-bold">Your plan has ended. Pay before {s.graceEndsAt ? date(s.graceEndsAt) : 'the grace days end'} to keep making changes.</p>}
      {s.status === 'READ_ONLY' && <p className="mt-3 text-sm font-bold">Changes are off until the plan is paid. Members can still check in. Paying turns everything back on at once.</p>}
      <p className="mt-4 flex items-center gap-2 text-xs"><ShieldCheck size={14} />Payments are handled by Cashfree. CALFIT never sees your card or UPI PIN.</p>
    </Card>
  )
}

function PayModal({ plan, b, onClose }: { plan: BillingPlan; b: Billing; onClose: () => void }) {
  const gymId = useGymId()
  const [phone, setPhone] = useState(() => localStorage.getItem(PHONE_KEY) ?? '')
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const start = startsOn(b.subscription)
  const pay = useWrite<string, Checkout>({
    run: (p) => request(gymPath(gymId, '/billing/checkout'), { method: 'POST', body: { plan: plan.id, phone: p } }),
    onFail: (e) => { setError(fieldErrors(e).phone ?? errorText(e)); return true },
    onDone: async (r, p) => {
      localStorage.setItem(PHONE_KEY, p)
      setOpening(true)
      try {
        await loadCashfree()
        const Cashfree = (window as unknown as { Cashfree: CashfreeFactory }).Cashfree
        const result = await Cashfree({ mode: r.mode }).checkout({ paymentSessionId: r.paymentSessionId, redirectTarget: '_self' })
        if (result?.error) throw new Error(result.error.message ?? 'The payment page could not open.')
      } catch (e) {
        setOpening(false)
        setError(e instanceof Error ? e.message : 'The payment page could not open.')
      }
    },
  })
  const submit = () => {
    const p = toIndianPhone(phone)
    if (!p) { setError('Enter a valid 10-digit mobile number'); return }
    setError(null)
    pay.mutate(p)
  }
  return (
    <Modal open onClose={onClose} title={`Pay ${rupees(plan.amount)}`}>
      <form onSubmit={(e) => { e.preventDefault(); submit() }} className="space-y-4">
        <dl className="space-y-2 rounded-2xl bg-app p-4 text-sm">
          <div className="flex justify-between"><dt>Plan</dt><dd className="font-bold">{planName(plan.months)}</dd></div>
          <div className="flex justify-between"><dt>Starts</dt><dd className="font-bold">{start ? date(start) : 'Today'}</dd></div>
          <div className="flex justify-between"><dt>Amount</dt><dd className="font-bold">{rupees(plan.amount)}</dd></div>
        </dl>
        <Input label="Your mobile number" hint="Cashfree sends the payment receipt here." inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={error ?? undefined} required />
        <Button type="submit" className="w-full" icon={CreditCard} busy={pay.isPending || opening}>{opening ? 'Opening Cashfree…' : `Continue to pay ${rupees(plan.amount)}`}</Button>
        <p className="text-center text-xs text-mute">You will go to Cashfree to pay, then come back here.</p>
      </form>
    </Modal>
  )
}

// Cashfree sends the owner back to /?billing_order=...&gym=...#/billing. The server asks Cashfree what happened.
function ReturnFromCashfree() {
  const [order] = useState(() => {
    const q = new URLSearchParams(window.location.search)
    return q.get('billing_order') ? { orderId: q.get('billing_order')!, gymId: q.get('gym') ?? '' } : null
  })
  const current = useGymId()
  useEffect(() => {
    if (!order) return
    if (order.gymId && order.gymId !== current) chooseGym(order.gymId)
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
  }, [order, current])
  const gymId = order?.gymId || current
  const check = useQuery({
    queryKey: ['billing-order', order?.orderId],
    queryFn: () => request<OrderCheck>(gymPath(gymId, `/billing/orders/${encodeURIComponent(order!.orderId)}/check`), { method: 'POST' }),
    enabled: !!order && !!gymId,
    retry: 1,
    // A payment can take a few seconds to settle at the bank: ask again for about a minute.
    refetchInterval: (q) => (q.state.data?.status === 'PENDING' && q.state.dataUpdateCount < 12 ? 5000 : false),
  })
  const status = check.data?.status
  useEffect(() => {
    if (status === 'PAID') for (const key of [billingKey(gymId), gymKey(gymId), ['me']]) void queryClient.invalidateQueries({ queryKey: key })
  }, [status, gymId])
  if (!order) return null
  if (check.error) return <Card tone="danger" className="mb-4"><p className="font-bold">We could not check your payment: {errorText(check.error)}</p><Button sm className="mt-2" onClick={() => void check.refetch()}>Check again</Button></Card>
  if (!check.data) return <Card className="mb-4"><Spinner label="Checking your payment with Cashfree…" /></Card>
  const d = check.data
  if (d.status === 'PAID') return (
    <Card tone="mint" className="mb-4 flex items-start gap-3"><CheckCircle2 className="shrink-0" />
      <div><p className="text-lg font-extrabold">Payment received: {rupees(d.amount)}</p><p className="text-sm">Thank you! {d.paidUntil ? `Your plan is paid until ${date(d.paidUntil)}.` : ''} A receipt is on its way to your email.</p></div>
    </Card>
  )
  if (d.status === 'PENDING') return (
    <Card tone="lemon" className="mb-4 flex items-start gap-3"><Clock className="shrink-0" />
      <div><p className="font-extrabold">{d.failureReason ? `Payment not completed: ${d.failureReason}` : 'Waiting for the bank to confirm your payment…'}</p>
        <p className="text-sm">{d.failureReason ? 'No money was taken for this try. You can pay again below.' : 'This usually takes a few seconds. If money left your account, it will show here; you do not need to pay again.'}</p>
        <Button sm variant="light" className="mt-2" busy={check.isFetching} onClick={() => void check.refetch()}>Check again</Button></div>
    </Card>
  )
  return (
    <Card tone="danger" className="mb-4 flex items-start gap-3"><XCircle className="shrink-0" />
      <div><p className="font-extrabold">This payment was not completed.</p><p className="text-sm">{d.failureReason ?? 'The payment page expired.'} You can try again below.</p></div>
    </Card>
  )
}

function History({ b }: { b: Billing }) {
  return (
    <Card className="p-0">
      <div className="p-5 pb-2"><H2>Payment history</H2></div>
      {b.invoices.length === 0 ? <div className="p-5 pt-0"><Empty title="No payments yet" text="Your payments to CALFIT will show here." /></div> : (
        <Table label="Payment history">
          <thead><tr><Th>Paid on</Th><Th>For</Th><Th>Method</Th><Th className="text-right">Amount</Th></tr></thead>
          <tbody>
            {b.invoices.map((i) => (
              <Tr key={i.id}>
                <Td>{i.paidAt ? date(i.paidAt) : '—'}</Td>
                <Td>{date(i.periodStart)} – {date(i.periodEnd)}</Td>
                <Td>{i.method ? METHOD[i.method] ?? i.method : '—'}<span className="block text-xs text-mute">{i.online ? 'Online' : 'Recorded by CALFIT'}</span></Td>
                <Td className="text-right font-bold">{rupees(i.amount)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  )
}
