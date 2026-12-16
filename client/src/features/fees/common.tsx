import { ReceiptIndianRupee, Undo2 } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { View } from 'react-native'

import type { FeeBase, FeeStatus, Payment, PaymentMethod } from '@/api/types'
import { Text } from '@/components/Text'
import { Row, RowIcon, Tag } from '@/components/ui'
import { dayOf, formatDay, formatRange } from '@/lib/dates'
import { rupees } from '@/lib/format'
import { color, type Tone } from '@/theme'

export const FEE_STATUS: Record<FeeStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Due', tone: 'lemon' },
  PARTIAL: { label: 'Part paid', tone: 'sun' },
  PAID: { label: 'Paid', tone: 'mint' },
  OVERDUE: { label: 'Overdue', tone: 'danger' },
  WAIVED: { label: 'Waived', tone: 'app' },
}
export const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' }, { value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'OTHER', label: 'Other' },
]
export const methodName = (m: PaymentMethod) => METHODS.find((x) => x.value === m)?.label ?? m
export const FeeTag = ({ status }: { status: FeeStatus }) => <Tag {...FEE_STATUS[status]} />

/** Amount, balance and progress of one fee. */
export function FeeSummary({ fee }: { fee: FeeBase }) {
  const settled = fee.amount > 0 ? Math.min(100, (fee.amountPaid / fee.amount) * 100) : 0
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text v="strong">{fee.plan?.name ?? 'Fee'}</Text>
          <Text v="small" c={color.mute}>{formatRange(fee.periodStart, fee.periodEnd)}</Text>
        </View>
        <FeeTag status={fee.status} />
      </View>
      <View>
        <Text v="display" num>{rupees(fee.balance > 0 ? fee.balance : fee.amount)}</Text>
        <Text v="small" c={color.mute}>
          {fee.status === 'WAIVED' ? `${rupees(fee.waivedAmount)} waived, ${rupees(fee.amountPaid)} paid` : fee.balance > 0 ? `to pay of ${rupees(fee.amount)}, due ${formatDay(fee.dueDate)}` : `paid in full${fee.paidAt ? ` on ${formatDay(dayOf(fee.paidAt))}` : ''}`}
        </Text>
      </View>
      {fee.status !== 'WAIVED' && <View importantForAccessibility="no" style={{ height: 10, borderRadius: 5, backgroundColor: color.inkWash, overflow: 'hidden' }}><View style={{ width: `${settled}%`, height: '100%', borderRadius: 5, backgroundColor: color.ink }} /></View>}
    </View>
  )
}

export function PaymentRow({ payment: p, action }: { payment: Payment; action?: ReactNode }) {
  const reversal = p.kind === 'REVERSAL'
  return (
    <Row
      left={<RowIcon icon={reversal ? Undo2 : ReceiptIndianRupee} tone={reversal || p.reversed ? 'app' : 'mint'} />}
      title={rupees(p.amount)}
      sub={[`${p.receiptNo} · ${methodName(p.method)} · ${formatDay(dayOf(p.paidAt))}`, reversal ? `Cancels ${p.reversesReceiptNo}` : p.reversed ? 'Cancelled later' : null, p.note].filter(Boolean).join('\n')}
      right={action}
    />
  )
}
