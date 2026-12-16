import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { errorText, hasCode } from '@/api/errors'
import { useFeePlans, useGiveFee } from '@/api/fees'
import type { FeePlan } from '@/api/types'
import { DateField } from '@/components/DateField'
import { Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Card, Detail, Row, Section } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { addDays, formatRange, todayIST } from '@/lib/dates'
import { oneLine, parseAmount, plural, rupees } from '@/lib/format'
import { amount, text } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { Check, Tags } from 'lucide-react-native'
import { color } from '@/theme'

export default function GiveFee() {
  const { memberId = '', name, after } = useLocalSearchParams<{ memberId: string; name?: string; after?: string }>()
  const gymId = useGymId()
  const today = todayIST()
  const plans = useFeePlans(gymId)
  const [plan, setPlan] = useState<FeePlan | null>(null)
  // A renewal starts the day after the last period.
  const [start, setStart] = useState(after && after >= addDays(today, -90) ? addDays(after, 1) : today)
  const [due, setDue] = useState<string | null>(null)
  const [problem, setProblem] = useState<string>()
  const form = useForm({ amount: '', amountReason: '' }, { amount })
  const value = parseAmount(form.values.amount)
  const special = !!plan && value !== null && value !== plan.price
  const end = plan ? addDays(start, plan.durationDays - 1) : null
  const give = useGiveFee(gymId, memberId, {
    onDone: (f) => { toast('Fee added'); router.replace({ pathname: '/fees/[id]', params: { id: f.feeId } }) },
    onFail: (e) => {
      if (hasCode(e, 'FEE_PERIOD_OVERLAP', 'PLAN_INACTIVE', 'MEMBER_NOT_BILLABLE')) { setProblem(errorText(e)); return true }
      return form.takeServerErrors(e)
    },
  })
  const choose = (p: FeePlan) => { setPlan(p); form.setValues({ amount: String(p.price), amountReason: '' }); setProblem(undefined) }
  const submit = () => {
    if (!plan) return setProblem('Choose a plan.')
    if (!form.validate() || value === null) return
    if (special) {
      const bad = text('why the price is different', 3, 200)(form.values.amountReason)
      if (bad) return form.setError('amountReason', bad)
    }
    setProblem(undefined)
    give.mutate({ planId: plan.planId, startDate: start, ...(due ? { dueDate: due } : {}), ...(special ? { amount: value, amountReason: oneLine(form.values.amountReason) } : {}) })
  }
  return (
    <Screen back title="Add a fee" sub={name ? `For ${name}` : undefined} refreshing={plans.isRefetching} onRefresh={() => void plans.refetch()} footer={<WriteButton label="Add fee" busy={give.isPending} onPress={submit} />}>
      <AccessBanner />
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <Section title="Plan">
        <Loaded query={plans}>
          {(items) => items.length
            ? <>{items.map((p) => { const on = p.planId === plan?.planId; return <Row key={p.planId} tone={on ? 'ink' : 'white'} selected={on} chevron={false} title={p.name} sub={`${rupees(p.price)} · ${plural(p.durationDays, 'day')}`} right={on ? <Check size={20} color={color.lemon} strokeWidth={3} /> : undefined} onPress={() => choose(p)} /> })}</>
            : <Empty icon={Tags} title="No fee plans yet" text="Create one first, for example Monthly for 30 days." action={{ label: 'Create a plan', onPress: () => router.push('/fees/plans') }} />}
        </Loaded>
      </Section>
      {plan && <>
        <DateField label="Starts on" required value={start} min={addDays(today, -90)} max={addDays(today, 365)} onChange={(d) => { if (d) { setStart(d); setDue(null) } }} />
        <DateField label="Pay by" value={due} optional empty="The start date" min={addDays(start, -30)} max={end ?? undefined} onChange={setDue} />
        <Field label="Amount" required prefix="₹" {...form.bind('amount')} keyboardType="decimal-pad" maxLength={10} />
        {special && <Field label="Why is the price different?" required {...form.bind('amountReason')} maxLength={200} placeholder="Student discount" hint={`The plan costs ${rupees(plan.price)}.`} />}
        <Card tone="lemon"><View><Detail label="Covers" value={formatRange(start, end as string)} /><Text v="small" c={color.inkSoft}>Nothing renews by itself. Add the next fee when this one ends.</Text></View></Card>
      </>}
    </Screen>
  )
}
