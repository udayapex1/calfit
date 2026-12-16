import { useState } from 'react'

import { useEditProfile, useMe, type ProfileChange } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import type { Me } from '@/api/types'
import { Chips, Field, useForm } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, Detail } from '@/components/ui'
import { formatDay } from '@/lib/dates'
import { formatPhone, oneLine } from '@/lib/format'
import { useUsernameCheck } from '@/features/account/useUsernameCheck'
import { maxLength, text, username } from '@/lib/validate'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function EditProfile() {
  const { data: me } = useMe()
  return me ? <Edit me={me} /> : null
}

function Edit({ me }: { me: Me }) {
  const form = useForm({ name: me.name ?? '', username: me.username ?? '', bio: me.bio ?? '' }, { name: text('your name', 2, 60), username, bio: maxLength(150) })
  const [privacy, setPrivacy] = useState(me.privacy)
  const check = useUsernameCheck(form.values.username, me.username)
  const save = useEditProfile({
    onDone: () => { toast('Profile saved'); goBack() },
    onFail: (e) => {
      if (hasCode(e, 'USERNAME_TAKEN', 'USERNAME_CHANGE_TOO_SOON')) { form.setError('username', errorText(e)); return true }
      return form.takeServerErrors(e)
    },
  })
  const submit = () => {
    if (!form.validate() || check.error) return
    const next = { name: oneLine(form.values.name), username: form.values.username.trim().toLowerCase(), bio: form.values.bio.trim(), privacy }
    const change: ProfileChange = {}
    if (next.name !== me.name) change.name = next.name
    if (next.username !== me.username) change.username = next.username
    if (next.bio !== (me.bio ?? '')) change.bio = next.bio
    if (next.privacy !== me.privacy) change.privacy = next.privacy
    if (Object.keys(change).length) save.mutate(change)
    else goBack()
  }
  const user = form.bind('username')
  return (
    <Screen back title="Edit profile" footer={<Button label="Save" busy={save.isPending} onPress={submit} />}>
      <Field label="Full name" required {...form.bind('name')} autoCapitalize="words" maxLength={60} />
      <Field label="Username" required {...user} error={user.error ?? check.error} hint={check.hint ?? 'You can change it once every 30 days.'} autoCapitalize="none" autoCorrect={false} maxLength={30} />
      <Field label="Bio" {...form.bind('bio')} multiline maxLength={150} hint={`${form.values.bio.length} of 150`} />
      <Card style={{ gap: 10 }}>
        <Text v="label">Privacy</Text>
        {me.ageGroup === 'MINOR'
          ? <Text v="small" c={color.mute}>Profiles of people under 18 stay private.</Text>
          : <Chips wrap label="Privacy" value={privacy} onChange={setPrivacy} options={[{ value: 'PRIVATE', label: 'Private' }, { value: 'PUBLIC', label: 'Public' }]} />}
      </Card>
      <Card>
        <Detail label="Mobile number" value={me.phone ? formatPhone(me.phone) : 'Not verified'} />
        {me.dateOfBirth && <Detail label="Date of birth" value={formatDay(me.dateOfBirth)} />}
        <Text v="small" c={color.mute}>These cannot be changed here.</Text>
      </Card>
    </Screen>
  )
}
