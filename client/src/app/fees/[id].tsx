import { router, useLocalSearchParams } from 'expo-router'
import { MessageCircle, Undo2, User } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { errorText, hasCode } from '@/api/errors'
import { useFee, useRecordPayment, useReversePayment, useWaiveFee } from '@/api/fees'
import { useGym } from '@/api/gyms'
import type { FeeDetail, Payment, PaymentMethod } from '@/api/types'
import { DateField } from '@/components/DateField'
import { Chips, Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { ReasonSheet, Sheet } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Section } from '@/components/ui'
import { FeeSummary, METHODS, methodName, PaymentRow } from '@/features/fees/common'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { whatsapp } from '@/lib/contact'
import { addDays, formatDay, todayIST } from '@/lib/dates'
import { firstName, oneLine, parseAmount, rupees } from '@/lib/format'
import { amount, maxLength } from '@/lib/validate'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function FeeScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const gymId = useGymId()
  const { canWrite } = useAccess()
  const { data: gym } = useGym(gymId)
  const query = useFee(gymId, id)
  const fee = query.data
  const [paying, setPaying] = useState(false)
  const [waiving, setWaiving] = useState(false)
  const [reversing, setReversing] = useState<Payment | null>(null)
  const reverse = useReversePayment(gymId, id, () => { setReversing(null); toast('Payment reversed') })
  const waive = useWaiveFee(gymId, id, () => { setWaiving(false); toast('Balance waived') })
  const remind = (f: FeeDetail) => whatsapp(f.member.phone as string, `Hi ${firstName(f.member.name)}, your ${f.plan?.name ?? 'gym'} fee of ${rupees(f.balance)} at ${gym?.name ?? 'the gym'} ${f.status === 'OVERDUE' ? 'was' : 'is'} due on ${formatDay(f.dueDate)}. You can pay at the front desk by cash or UPI. Thank you!`)
  const open = !!fee && fee.balance > 0 && fee.status !== 'WAIVED'
  return <>
    <Screen back title="Fee" refreshing={query.isRefetching} onRefresh={() => void query.refetch()} footer={open && <WriteButton label="Record a payment" onPress={() => setPaying(true)} />}>
      <AccessBanner />
      <Loaded query={query} rows={2} height={180}>
        {(f) => <>
          <Card><FeeSummary fee={f} /></Card>
          <Row left={<RowIcon icon={User} />} title={f.member.name ?? 'Member'} sub={f.member.phone ?? f.member.phoneMasked} onPress={() => router.push({ pathname: '/members/[id]', params: { id: f.memberId } })} />
          {open && !!f.member.phone && <Button label="Remind on WhatsApp" variant="light" icon={MessageCircle} hint="Opens WhatsApp with a message you can change" onPress={() => void remind(f)} />}
          <Section title="Payments">
            {f.payments.length === 0 && <Text c={color.mute}>Nothing paid yet.</Text>}
            {f.payments.map((p) => <PaymentRow key={p.paymentId} payment={p} action={p.kind === 'PAYMENT' && !p.reversed && f.status !== 'WAIVED' ? <IconButton icon={Undo2} size={42} tone="soft" label={`Reverse ${p.receiptNo}`} disabled={!canWrite} onPress={() => setReversing(p)} /> : undefined} />)}
          </Section>
          {open && <WriteButton label="Waive the balance" variant="danger" onPress={() => setWaiving(true)} />}
        </>}
      </Loaded>
    </Screen>
    {fee && <PaySheet key={`${paying}`} open={paying} onClose={() => setPaying(false)} fee={fee} gymId={gymId} />}
    <ReasonSheet key={`r${reversing?.paymentId}`} open={!!reversing} onClose={() => setReversing(null)} title={`Reverse ${reversing?.receiptNo ?? ''}?`} text={`${rupees(reversing?.amount ?? 0)} by ${methodName(reversing?.method ?? 'CASH')} is cancelled with an entry of its own. Receipts are never deleted.`} action="Reverse payment" busy={reverse.isPending} onConfirm={(reason) => reversing && reverse.mutate({ paymentId: reversing.paymentId, reason })} />
    <ReasonSheet key={`w${waiving}`} open={waiving} onClose={() => setWaiving(false)} title="Waive the balance?" text={`${rupees(fee?.balance ?? 0)} is forgiven. This is final: the fee takes no more payments.`} action="Waive balance" busy={waive.isPending} onConfirm={(reason) => waive.mutate(reason)} />
  </>
}

function PaySheet({ open, onClose, fee, gymId }: { open: boolean; onClose: () => void; fee: FeeDetail; gymId: string }) {
  const today = todayIST()
  const form = useForm({ amount: String(fee.balance), note: '' }, { amount: (v) => amount(v) ?? ((parseAmount(v) ?? 0) > fee.balance ? `The balance is ${rupees(fee.balance)}.` : undefined), note: maxLength(200) })
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [day, setDay] = useState<string | null>(today)
  const pay = useRecordPayment(gymId, fee.feeId, {
    onDone: (r) => { onClose(); toast(`${r.payment.receiptNo} saved, ${rupees(r.payment.amount)}`) },
    onFail: (e) => { if (hasCode(e, 'PAYMENT_EXCEEDS_BALANCE')) { form.setError('amount', errorText(e)); return true } return form.takeServerErrors(e) },
  })
  const submit = () => {
    const value = parseAmount(form.values.amount)
    if (!form.validate() || value === null) return
    const note = oneLine(form.values.note)
    // Without a date the server uses this moment.
    pay.mutate({ amount: value, method, ...(day && day !== today ? { paidAt: day } : {}), ...(note ? { note } : {}) })
  }
  return (
    <Sheet open={open} onClose={onClose} title="Record a payment">
      <Field label="Amount received" required prefix="₹" {...form.bind('amount')} keyboardType="decimal-pad" maxLength={10} hint={`Balance ${rupees(fee.balance)}. Part payments are fine.`} selectTextOnFocus />
      <View style={{ gap: 8 }}><Text v="label">Paid by</Text><Chips wrap label="Paid by" value={method} onChange={setMethod} options={METHODS} /></View>
      <DateField label="Paid on" value={day} min={addDays(today, -30)} max={today} onChange={(d) => setDay(d ?? today)} />
      <Field label="Note" {...form.bind('note')} maxLength={200} placeholder="UPI reference" />
      <Button label="Save payment" busy={pay.isPending} onPress={submit} />
      <Text v="small" center c={color.mute}>This records money your gym received. CALFIT does not collect it.</Text>
    </Sheet>
  )
}
