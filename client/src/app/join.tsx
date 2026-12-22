import { BadgeCheck, MapPin, Users } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { GymGallery } from '@/features/gym/GymPhotos'

import { refreshMe } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import { useGymPreview, useJoinGym } from '@/api/gyms'
import type { Joined } from '@/api/types'
import { Field } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, Tag } from '@/components/ui'
import { WhatsappConsent } from '@/features/account/GymList'
import { plural } from '@/lib/format'
import { gymCode, isGymCode } from '@/lib/validate'
import { openWorkspace } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function Join() {
  const [text, setText] = useState('')
  const [whatsapp, setWhatsapp] = useState(false)
  const [waiting, setWaiting] = useState<Joined | null>(null)
  const [problem, setProblem] = useState<string>()
  const code = gymCode(text)
  const ready = isGymCode(text)
  const preview = useGymPreview(code, ready)
  const gym = ready ? preview.data : undefined
  const join = useJoinGym({
    onDone: (r) => {
      if (r.status === 'PENDING') return setWaiting(r)
      toast(`Welcome to ${r.gymName}`)
      void refreshMe().finally(() => openWorkspace({ gymId: r.gymId, role: 'MEMBER' }))
    },
    onFail: (e) => { setProblem(errorText(e)); return true },
  })
  if (waiting) {
    return (
      <Screen footer={<Button label="Done" onPress={goBack} />}>
        <Card tone="sun" style={{ borderRadius: 36, padding: 26, gap: 8, marginTop: 40 }}><Text v="display">Request sent.</Text><Text>{waiting.gymName} has to approve you. You get a notification when they do.</Text></Card>
      </Screen>
    )
  }
  const member = gym?.myRoles.includes('MEMBER')
  const pending = gym?.myRequest?.status === 'PENDING'
  return (
    <Screen back title="Join a gym" sub="Ask the front desk for the 6-character code." footer={gym && <Button label={member ? 'You are already a member' : pending ? 'Waiting for approval' : 'Ask to join'} disabled={member || pending} busy={join.isPending} onPress={() => { setProblem(undefined); join.mutate({ code, whatsappConsent: whatsapp }) }} />}>
      <Field
        label="Gym code" value={text} onChangeText={(t) => { setText(t.toUpperCase()); setProblem(undefined) }} autoFocus autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={9} placeholder="ABC234"
        error={code.length >= 6 && !ready ? 'A code has 6 letters and numbers. It never has I, L, O, 0 or 1.' : ready && preview.error ? (hasCode(preview.error, 'GYM_NOT_FOUND') ? 'No gym has this code. Check it with the front desk.' : errorText(preview.error)) : undefined}
        style={{ fontSize: 24, letterSpacing: 4 }}
      />
      {ready && preview.isPending && <Loading rows={1} height={170} />}
      {gym && <>
        <Card tone="lav" style={{ gap: 8, borderRadius: 32 }}>
          <GymGallery photos={gym.photos ?? []} height={150} />
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><Tag icon={Users} label={plural(gym.memberCount, 'member')} />{gym.isVerified && <Tag icon={BadgeCheck} label="Verified" />}</View>
          <Text v="title">{gym.name}</Text>
          {(gym.address || gym.city) && <View style={{ flexDirection: 'row', gap: 6 }}><MapPin size={18} color={color.ink} /><Text v="small" style={{ flex: 1 }}>{[gym.address, gym.city, gym.state].filter(Boolean).join(', ')}</Text></View>}
          {!!gym.description && <Text>{gym.description}</Text>}
        </Card>
        {!member && !pending && <Card><WhatsappConsent value={whatsapp} onChange={setWhatsapp} /></Card>}
      </>}
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
    </Screen>
  )
}
