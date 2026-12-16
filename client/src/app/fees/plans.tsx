import { Plus, Tags } from 'lucide-react-native'
import { useState } from 'react'

import { errorText, hasCode } from '@/api/errors'
import { useCreateFeePlan, useEditFeePlan, useFeePlans } from '@/api/fees'
import type { FeePlan } from '@/api/types'
import { Chips, Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Row, RowIcon, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { oneLine, parseAmount, parseIntIn, plural, rupees } from '@/lib/format'
import { amount, maxLength, text, whole } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function FeePlans() {
  const gymId = useGymId()
  const query = useFeePlans(gymId, true)
  const [editing, setEditing] = useState<FeePlan | 'new' | null>(null)
  return <>
    <Screen back title="Fee plans" sub="Price changes apply to new fees only." refreshing={query.isRefetching} onRefresh={() => void query.refetch()} footer={<WriteButton label="New plan" icon={Plus} onPress={() => setEditing('new')} />}>
      <AccessBanner />
      <Loaded query={query}>
        {(items) => items.length
          ? <>{items.map((p) => <Row key={p.planId} left={<RowIcon icon={Tags} tone={p.isActive ? 'lemon' : 'app'} />} title={p.name} sub={`${rupees(p.price)} · ${plural(p.durationDays, 'day')}${p.description ? `\n${p.description}` : ''}`} right={p.isActive ? undefined : <Tag tone="app" label="Off" />} onPress={() => setEditing(p)} />)}</>
          : <Empty icon={Tags} title="No plans yet" text="A plan has a name, a price and a number of days. You use it to add fees to members." />}
      </Loaded>
    </Screen>
    {editing && <PlanSheet key={editing === 'new' ? 'new' : editing.planId} plan={editing === 'new' ? null : editing} gymId={gymId} onClose={() => setEditing(null)} />}
  </>
}

function PlanSheet({ plan, gymId, onClose }: { plan: FeePlan | null; gymId: string; onClose: () => void }) {
  const form = useForm({ name: plan?.name ?? '', price: plan ? String(plan.price) : '', durationDays: plan ? String(plan.durationDays) : '30', description: plan?.description ?? '' }, { name: text('the plan name', 2, 60), price: amount, durationDays: whole(1, 365), description: maxLength(200) })
  const onFail = (e: unknown) => { if (hasCode(e, 'PLAN_NAME_TAKEN', 'PLAN_LIMIT_REACHED')) { form.setError('name', errorText(e)); return true } return form.takeServerErrors(e) }
  const done = (message: string) => ({ onDone: () => { toast(message); onClose() }, onFail })
  const create = useCreateFeePlan(gymId, done('Plan created'))
  const edit = useEditFeePlan(gymId, done('Plan saved'))
  const submit = () => {
    const price = parseAmount(form.values.price), durationDays = parseIntIn(form.values.durationDays, 1, 365)
    if (!form.validate() || price === null || durationDays === null) return
    const body = { name: oneLine(form.values.name), price, durationDays, description: oneLine(form.values.description) }
    if (plan) edit.mutate({ planId: plan.planId, change: body })
    else create.mutate(body)
  }
  return (
    <Sheet open onClose={onClose} title={plan ? 'Edit plan' : 'New plan'}>
      <AccessBanner />
      <Field label="Name" required {...form.bind('name')} maxLength={60} placeholder="Monthly" autoCapitalize="words" />
      <Field label="Price" required prefix="₹" {...form.bind('price')} keyboardType="decimal-pad" maxLength={10} />
      <Field label="Days covered" required {...form.bind('durationDays')} keyboardType="number-pad" maxLength={3} />
      <Chips label="Common lengths" value={form.values.durationDays} onChange={(v) => form.set('durationDays', v)} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '180', label: '180 days' }, { value: '365', label: '365 days' }]} />
      <Field label="Description" {...form.bind('description')} maxLength={200} />
      <WriteButton label="Save" busy={create.isPending || (edit.isPending && edit.variables.change.isActive === undefined)} onPress={submit} />
      {plan && <>
        <WriteButton label={plan.isActive ? 'Switch off' : 'Switch on'} variant="light" busy={edit.isPending && edit.variables.change.isActive !== undefined} onPress={() => edit.mutate({ planId: plan.planId, change: { isActive: !plan.isActive } })} />
        <Text v="small" center c={color.mute}>{plan.isActive ? 'Fees already given stay as they are.' : 'This plan is off, so it cannot be given to members.'}</Text>
      </>}
    </Sheet>
  )
}
