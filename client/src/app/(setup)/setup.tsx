import { useState } from 'react'
import { View } from 'react-native'

import { useAskGuardian, useMe, useSaveProfile, useVerifyGuardian } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import type { Me } from '@/api/types'
import { CodeEntry } from '@/components/CodeEntry'
import { Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { SignOutButton } from '@/features/account/SignOutButton'
import { useUsernameCheck } from '@/features/account/useUsernameCheck'
import { ageOn, maskDayInput, parseDayInput } from '@/lib/dates'
import { formatPhone, oneLine, toIndianPhone } from '@/lib/format'
import { birthDate, maxLength, phone, text, username } from '@/lib/validate'
import { color } from '@/theme'

/** Profile setup. The server says which step is next, so the screen survives an app restart at any point. */
export default function Setup() {
  const { data: me } = useMe()
  const [editGuardian, setEditGuardian] = useState(false)
  if (!me) return null
  if (me.profileNextStep === 'PROFILE_DETAILS') return <Details me={me} />
  if (me.profileNextStep === 'GUARDIAN_VERIFICATION' && !editGuardian) return <GuardianCode me={me} onChange={() => setEditGuardian(true)} />
  return <GuardianAsk me={me} onSent={() => setEditGuardian(false)} />
}

function Details({ me }: { me: Me }) {
  const form = useForm({ name: me.name ?? '', username: me.username ?? '', dateOfBirth: '', bio: me.bio ?? '' }, { name: text('your name', 2, 60), username, dateOfBirth: birthDate, bio: maxLength(150) })
  const check = useUsernameCheck(form.values.username)
  const save = useSaveProfile({
    onFail: (e) => {
      if (hasCode(e, 'USERNAME_TAKEN')) { form.setError('username', errorText(e)); return true }
      if (hasCode(e, 'DATE_OF_BIRTH_INVALID', 'AGE_TOO_YOUNG', 'DATE_OF_BIRTH_LOCKED', 'MINORS_NOT_SUPPORTED')) { form.setError('dateOfBirth', errorText(e)); return true }
      return form.takeServerErrors(e)
    },
  })
  const birth = parseDayInput(form.values.dateOfBirth)
  const minor = birth !== null && !birthDate(form.values.dateOfBirth) && ageOn(birth) < 18
  const submit = () => {
    if (!form.validate() || check.error || !birth) return
    save.mutate({ name: oneLine(form.values.name), username: form.values.username.trim().toLowerCase(), dateOfBirth: birth, bio: form.values.bio.trim() })
  }
  const name = form.bind('username')
  return (
    <Screen title="Set up your profile" sub={me.phone ? formatPhone(me.phone) : undefined} background={color.page} footer={<Button label="Continue" busy={save.isPending} onPress={submit} />}>
      <View style={{ gap: 16 }}>
        <Field label="Full name" required {...form.bind('name')} autoComplete="name" textContentType="name" autoCapitalize="words" maxLength={60} />
        <Field label="Username" required {...name} error={name.error ?? check.error} hint={check.hint ?? 'Letters, numbers, dots and underscores.'} autoCapitalize="none" autoCorrect={false} autoComplete="off" maxLength={30} />
        <Field label="Date of birth" required {...form.bind('dateOfBirth')} onChangeText={(t) => form.set('dateOfBirth', maskDayInput(t))} placeholder="DD/MM/YYYY" keyboardType="number-pad" maxLength={10} hint="This cannot be changed later." />
        {minor && (me.smsAvailable
          ? <Card tone="sun"><Text v="label">You are under 18</Text><Text v="small">A parent or guardian confirms your account with a code in the next step. Your profile stays private.</Text></Card>
          : <Card tone="sun"><Text v="label">For now CALFIT is for people aged 18 and over</Text><Text v="small">Sign-up for under-18s needs a parent's consent by text message, which is coming soon.</Text></Card>)}
        <Field label="Bio" {...form.bind('bio')} multiline maxLength={150} hint="Optional" />
      </View>
      <SignOutButton />
    </Screen>
  )
}

function GuardianAsk({ me, onSent }: { me: Me; onSent: () => void }) {
  const form = useForm({ guardianName: '', guardianPhone: '' }, { guardianName: text("your guardian's name", 2, 60), guardianPhone: phone })
  const ask = useAskGuardian({
    onDone: onSent,
    onFail: (e) => {
      if (hasCode(e, 'GUARDIAN_PHONE_INVALID', 'OTP_RESEND_TOO_SOON', 'OTP_PHONE_LIMIT_REACHED')) { form.setError('guardianPhone', errorText(e)); return true }
      return form.takeServerErrors(e)
    },
  })
  const submit = () => {
    const number = toIndianPhone(form.values.guardianPhone)
    if (!form.validate() || !number) return
    if (number === me.phone) return form.setError('guardianPhone', "The guardian's number must be different from yours.")
    ask.mutate({ guardianName: oneLine(form.values.guardianName), guardianPhone: number })
  }
  return (
    <Screen title="Ask your parent or guardian" sub="You are under 18, so the law asks for their consent." background={color.page} footer={<Button label="Send them a code" busy={ask.isPending} onPress={submit} />}>
      <Card tone="sky" style={{ gap: 6 }}>
        <Text v="label">What they agree to</Text>
        <Text v="small">CALFIT keeps your name, date of birth, phone number, gym check-ins, plans and fees so your gym can run your membership.</Text>
        <Text v="small">Your location is only compared with the gym when you check in. It is not stored.</Text>
      </Card>
      <View style={{ gap: 16 }}>
        <Field label="Guardian's full name" required {...form.bind('guardianName')} autoCapitalize="words" maxLength={60} />
        <Field label="Guardian's mobile number" required prefix="+91" {...form.bind('guardianPhone')} keyboardType="phone-pad" maxLength={16} />
      </View>
      <SignOutButton />
    </Screen>
  )
}

function GuardianCode({ me, onChange }: { me: Me; onChange: () => void }) {
  const verify = useVerifyGuardian({ onFail: () => true })
  return (
    <Screen title="Enter the guardian code" sub={`We sent 6 digits to ${me.guardianConsent.guardianPhoneMasked ?? 'your guardian'}. Ask them for it. Sharing it gives their consent.`} background={color.page}>
      {/* A new code needs the full number again, and the app does not keep it. */}
      <CodeEntry verify={verify.mutateAsync} resend={async () => { onChange(); return { expiresInSeconds: 0, resendAfterSeconds: 0 } }} wait={0} action="Confirm consent" />
      <SignOutButton />
    </Screen>
  )
}
