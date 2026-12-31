import { errorText, hasCode } from '@/api/errors'
import { useInviteTrainer } from '@/api/training'
import { Field, useForm } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { oneLine, toIndianPhone } from '@/lib/format'
import { optional, phone, text, type Rule } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'

const email: Rule = (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? undefined : 'Enter a valid email address.')

export default function InviteTrainer() {
  const form = useForm({ name: '', email: '', phone: '' }, { name: text('the name', 2, 60), email: optional(email), phone: optional(phone) })
  const invite = useInviteTrainer(useGymId(), {
    onDone: (t) => { toast(t.email && !t.registered ? `Invitation emailed to ${t.email}` : `${t.name ?? 'Trainer'} is invited`); goBack() },
    onFail: (e) => {
      if (hasCode(e, 'TRAINER_EXISTS', 'TRAINER_IS_OWNER')) { form.setError(form.values.email.trim() ? 'email' : 'phone', errorText(e)); return true }
      return form.takeServerErrors(e)
    },
  })
  const submit = () => {
    if (!form.validate()) return
    const mail = form.values.email.trim().toLowerCase()
    const number = form.values.phone.trim() ? toIndianPhone(form.values.phone) : null
    if (!mail && !number) { form.setError('email', 'Enter an email address or a mobile number.'); return }
    invite.mutate({ name: oneLine(form.values.name), ...(mail ? { email: mail } : {}), ...(number ? { phone: number } : {}) })
  }
  return (
    <Screen back title="Invite a trainer" footer={<WriteButton label="Send invitation" busy={invite.isPending} onPress={submit} />}>
      <AccessBanner />
      <Field label="Full name" required {...form.bind('name')} autoCapitalize="words" maxLength={60} />
      <Field label="Email" {...form.bind('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="off" maxLength={120}
        hint="We email them the invitation. They sign in to CALFIT with Google using this address and accept." />
      <Field label="Mobile number (optional)" prefix="+91" {...form.bind('phone')} keyboardType="phone-pad" maxLength={16}
        hint="Or instead: they accept after adding this number in the app." />
      <Card tone="sky"><Text v="label">What happens next</Text><Text v="small">With an email, they get the invitation in their inbox. With only a number, no SMS is sent: ask them to sign in to CALFIT with that number, open Gyms and roles, and accept.</Text></Card>
    </Screen>
  )
}
