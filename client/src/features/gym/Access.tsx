import { Clock, Lock, ShieldAlert } from 'lucide-react-native'
import type { ComponentProps } from 'react'
import { StyleSheet, View } from 'react-native'

import { useGym } from '@/api/gyms'
import { Text } from '@/components/Text'
import { Button } from '@/components/ui'
import { dayOf, formatDay } from '@/lib/dates'
import { plural } from '@/lib/format'
import { useAccess, useCurrent } from '@/state/current'
import { toast } from '@/state/toast'
import { color, radius, space } from '@/theme'

/** Says what the subscription state means for the person reading it. Nothing while everything works. */
export function AccessBanner() {
  const current = useCurrent()
  const access = useAccess()
  const { data: gym } = useGym(current?.gymId ?? '')
  const owner = current?.role === 'OWNER'
  if (access.state === 'OK' || !current) return null
  const sub = gym?.subscription
  const look = {
    SUSPENDED: { icon: ShieldAlert, bg: color.dangerWash, title: 'Gym suspended', text: owner ? 'Check-ins and changes are off. You can still read everything. Contact support to reactivate.' : 'Check-ins and changes are off until the gym is active again.' },
    READ_ONLY: { icon: Lock, bg: color.sun, title: 'Read-only', text: owner ? 'Your subscription is not active. Members can still check in and you can read everything, but changes are off. Contact support to continue.' : 'The gym subscription is not active. You can read everything, but changes are off.' },
    GRACE: { icon: Clock, bg: color.lemon, title: 'Payment due', text: `Your subscription has ended. Everything works${sub?.graceEndsAt ? ` until ${formatDay(dayOf(sub.graceEndsAt))}` : ' for a few more days'}, then the gym becomes read-only.` },
    TRIAL_ENDING: { icon: Clock, bg: color.lemon, title: access.daysLeft === 0 ? 'Trial ends today' : `${plural(access.daysLeft ?? 0, 'day')} left in your trial`, text: 'After that the gym is read-only. Members can still check in.' },
  }[access.state]
  const Icon = look.icon
  return (
    <View accessibilityRole="alert" style={[s.banner, { backgroundColor: look.bg }]}>
      <Icon size={22} color={color.ink} strokeWidth={2.3} />
      <View style={{ flex: 1 }}><Text v="strong">{look.title}</Text><Text v="small">{look.text}</Text></View>
    </View>
  )
}

/** A button for a change in the current gym. While changes are off it stays visible and says why. */
export function WriteButton(props: ComponentProps<typeof Button>) {
  const { canWrite, reason } = useAccess()
  if (canWrite) return <Button {...props} />
  return <Button {...props} variant="soft" icon={Lock} busy={false} disabled={false} hint={reason} onPress={() => toast(reason)} style={[props.style, { opacity: 0.7 }]} />
}

const s = StyleSheet.create({ banner: { flexDirection: 'row', gap: space.m, borderRadius: radius.card, padding: space.l } })
