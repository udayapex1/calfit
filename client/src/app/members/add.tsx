import { router } from 'expo-router'

import { errorText, hasCode } from '@/api/errors'
import { useAddMember } from '@/api/members'
import { Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { oneLine, toIndianPhone } from '@/lib/format'
import { phone, text } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'

export default function AddMember() {
  const form = useForm({ name: '', phone: '' }, { name: text('the name', 2, 60), phone })
  const add = useAddMember(useGymId(), {
    onDone: (m) => { toast(`${m.name ?? 'Member'} added`); router.replace({ pathname: '/members/[id]', params: { id: m.memberId } }) },
    onFail: (e) => { if (hasCode(e, 'MEMBER_EXISTS')) { form.setError('phone', errorText(e)); return true } return form.takeServerErrors(e) },
  })
  const submit = () => { const number = toIndianPhone(form.values.phone); if (form.validate() && number) add.mutate({ name: oneLine(form.values.name), phone: number }) }
  return (
    <Screen back title="Add a member" footer={<WriteButton label="Add member" busy={add.isPending} onPress={submit} />}>
      <AccessBanner />
      <Field label="Full name" required {...form.bind('name')} autoCapitalize="words" maxLength={60} />
      <Field label="Mobile number" required prefix="+91" {...form.bind('phone')} keyboardType="phone-pad" maxLength={16} />
      <Card tone="sky"><Text v="label">What happens next</Text><Text v="small">They are invited until they sign in to CALFIT with this number. Then they become active by themselves. No SMS is sent, so tell them to install the app.</Text></Card>
    </Screen>
  )
}
