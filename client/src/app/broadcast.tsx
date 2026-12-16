import { useState } from 'react'

import { hasCode, errorText } from '@/api/errors'
import { useSendBroadcast } from '@/api/notices'
import { CheckRow, Chips, Field, useForm } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { oneLine, plural } from '@/lib/format'
import { longText, text } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function NewBroadcast() {
  const form = useForm({ title: '', body: '' }, { title: text('a title', 3, 80), body: longText('the message', 1000) })
  const [pin, setPin] = useState(false)
  const [days, setDays] = useState(7)
  const [problem, setProblem] = useState<string>()
  const send = useSendBroadcast(useGymId(), {
    onDone: (b) => { toast(`Sent to ${plural(b.recipientsCount, 'person', 'people')}`); goBack() },
    onFail: (e) => {
      if (hasCode(e, 'BROADCAST_PIN_LIMIT_REACHED', 'BROADCAST_DAILY_LIMIT_REACHED')) { setProblem(errorText(e)); return true }
      return form.takeServerErrors(e)
    },
  })
  const submit = () => { setProblem(undefined); if (form.validate()) send.mutate({ title: oneLine(form.values.title), body: form.values.body.trim(), pin, ...(pin ? { pinDays: days } : {}) }) }
  return (
    <Screen back title="Write a notice" sub="Every active person in the gym gets it. It cannot be edited later." footer={<WriteButton label="Send to everyone" busy={send.isPending} onPress={submit} />}>
      <AccessBanner />
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <Field label="Title" required {...form.bind('title')} maxLength={80} placeholder="Gym closed on Sunday" />
      <Field label="Message" required {...form.bind('body')} multiline maxLength={1000} hint={`${form.values.body.length} of 1000`} style={{ minHeight: 150 }} />
      <Card>
        <CheckRow checked={pin} onChange={setPin}><Text v="strong">Pin to the top</Text><Text v="small" c={color.mute}>Up to 3 notices can be pinned at a time.</Text></CheckRow>
        {pin && <Chips wrap label="Pinned for" value={days} onChange={setDays} options={[1, 3, 7, 14, 30].map((value) => ({ value, label: plural(value, 'day') }))} />}
      </Card>
    </Screen>
  )
}
