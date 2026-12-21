import AsyncStorage from '@react-native-async-storage/async-storage'
import { BellRing } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { errorText } from '@/api/errors'
import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { toast, toastError } from '@/state/toast'
import { color } from '@/theme'

import { pushState, startPush } from '../account/push'

const KEY = 'oneclub.push-card-closed'

/** Explains notifications before the system asks. The system question can only be shown once or twice. */
export function PushCard() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    Promise.all([pushState(), AsyncStorage.getItem(KEY)]).then(([state, closed]) => setShow(state === 'off' && !closed)).catch(() => undefined)
  }, [])
  if (!show) return null
  const close = () => { setShow(false); void AsyncStorage.setItem(KEY, '1') }
  const turnOn = () => startPush(true).then((state) => { close(); if (state === 'on') toast('Notifications are on') }, (e: unknown) => toastError(errorText(e)))
  return (
    <Card tone="rose" style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}><BellRing size={24} color={color.ink} /><View style={{ flex: 1 }}><Text v="strong">Turn on notifications</Text><Text v="small">Know when friends follow, like or comment, and never miss a notice, a fee or your streak.</Text></View></View>
      <View style={{ flexDirection: 'row', gap: 8 }}><Button small label="Turn on" onPress={() => void turnOn()} /><Button small label="Not now" variant="soft" onPress={close} /></View>
    </Card>
  )
}
