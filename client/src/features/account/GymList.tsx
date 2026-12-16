import { router } from 'expo-router'
import { Building2, Check, Dumbbell, Hourglass, KeyRound, MailOpen, Plus, User } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { refreshMe, useMe } from '@/api/auth'
import { useAcceptMembership, useAcceptTrainer } from '@/api/gyms'
import { useWrite } from '@/api/query'
import type { Membership, Role } from '@/api/types'
import { CheckRow } from '@/components/Form'
import { Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon, Section } from '@/components/ui'
import { openWorkspace, ROLE_NAME, useCurrent } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const ICON = { OWNER: Building2, TRAINER: Dumbbell, MEMBER: User } as const satisfies Record<Role, unknown>
const keyOf = (g: Membership) => `${g.gymId}:${g.role}`

/** All gyms and roles of the person, open invitations and waiting requests. */
export function GymList() {
  const { data: me } = useMe()
  const current = useCurrent()
  const [accepting, setAccepting] = useState<Membership | null>(null)
  const [whatsapp, setWhatsapp] = useState(false)
  const opened = (role: Role) => (r: { gymId: string; gymName: string }) => {
    setAccepting(null)
    toast(`Welcome to ${r.gymName}`)
    // The membership has to be in /auth/me before its screens open.
    void refreshMe().finally(() => openWorkspace({ gymId: r.gymId, role }))
  }
  const asMember = useAcceptMembership(opened('MEMBER'))
  const asTrainer = useAcceptTrainer(opened('TRAINER'))
  const look = useWrite({ run: refreshMe, onDone: () => toast('Up to date') })

  const gyms = me?.gyms ?? []
  const active = gyms.filter((g) => g.status === 'ACTIVE')
  const invited = gyms.filter((g) => g.status === 'INVITED')
  const pending = gyms.filter((g) => g.status === 'PENDING')
  const owned = active.filter((g) => g.role === 'OWNER').length
  return <>
    {invited.length > 0 && (
      <Section title="Invitations">
        {invited.map((g) => (
          <Card key={keyOf(g)} tone="lemon" style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}><MailOpen size={24} color={color.ink} /><View style={{ flex: 1 }}><Text v="heading">{g.gymName}</Text><Text v="small">invites you as {g.role === 'TRAINER' ? 'a trainer' : 'a member'}</Text></View></View>
            <Button small label="Accept" busy={asTrainer.isPending && asTrainer.variables === g.gymId} onPress={() => (g.role === 'TRAINER' ? asTrainer.mutate(g.gymId) : setAccepting(g))} />
          </Card>
        ))}
      </Section>
    )}
    {active.length > 0 && (
      <Section title="Your gyms">
        {active.map((g) => {
          const on = g.gymId === current?.gymId && g.role === current.role
          return <Row key={keyOf(g)} tone={on ? 'ink' : 'white'} selected={on} chevron={!on} left={<RowIcon icon={ICON[g.role]} tone={on ? 'white' : 'app'} />} title={g.gymName} sub={ROLE_NAME[g.role]} right={on ? <Check size={20} color={color.lemon} strokeWidth={3} /> : undefined} onPress={() => openWorkspace(g)} />
        })}
      </Section>
    )}
    {pending.length > 0 && (
      <Section title="Waiting for approval">
        {pending.map((g) => <Row key={keyOf(g)} left={<RowIcon icon={Hourglass} tone="sun" />} title={g.gymName} sub="The owner has to approve your request." />)}
      </Section>
    )}
    <Section title={active.length ? 'Add another' : undefined}>
      <Row tone="lav" left={<RowIcon icon={KeyRound} tone="white" />} title="Join a gym" sub="With the 6-character code from your gym" onPress={() => router.push('/join')} />
      {me?.ageGroup === 'ADULT' && owned < 3 && <Row tone="sky" left={<RowIcon icon={Plus} tone="white" />} title="Create a gym" sub="For owners. Free trial for 2 months" onPress={() => router.push('/create-gym')} />}
    </Section>
    <View style={{ gap: 4 }}>
      <Button label="Check for invitations" variant="light" busy={look.isPending} onPress={() => look.mutate()} />
      {me?.phone || !me?.smsAvailable
        ? <Text v="small" center c={color.mute}>Your gym may have added {me?.phone ? 'your number' : 'you'} already.</Text>
        : <Button label="Add your mobile number" variant="light" hint="Gyms that added you by number can then find you" onPress={() => router.push('/verify-phone')} />}
    </View>
    <Sheet open={!!accepting} onClose={() => setAccepting(null)} title={`Join ${accepting?.gymName ?? ''}`}>
      <WhatsappConsent value={whatsapp} onChange={setWhatsapp} />
      <Button label="Accept invitation" busy={asMember.isPending} onPress={() => accepting && asMember.mutate({ gymId: accepting.gymId, whatsappConsent: whatsapp })} />
    </Sheet>
  </>
}

export const WhatsappConsent = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
  <CheckRow checked={value} onChange={onChange}>
    <Text v="strong">Fee reminders on WhatsApp</Text>
    <Text v="small" c={color.mute}>This gym may message you about your fees. Optional, and you can change it later.</Text>
  </CheckRow>
)
