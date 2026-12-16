import * as Location from 'expo-location'
import { LocateFixed } from 'lucide-react-native'
import { useState } from 'react'

import type { GymInput } from '@/api/gyms'
import type { Gym, Timings } from '@/api/types'
import { Chips, Field, useForm } from '@/components/Form'
import { Text } from '@/components/Text'
import { Button, Card, Section } from '@/components/ui'
import { oneLine } from '@/lib/format'
import { maxLength, optional, pincode, text, type Rule } from '@/lib/validate'
import { color } from '@/theme'

import { cleanTimings } from './timings'
import { TimingsEditor } from './TimingsEditor'

/** "22.7196, 75.8577", the way Google Maps copies a place. */
function parsePlace(v: string): { latitude: number; longitude: number } | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(v)
  if (!m) return null
  const latitude = Number(m[1]), longitude = Number(m[2])
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && (latitude !== 0 || longitude !== 0) ? { latitude, longitude } : null
}
const place: Rule = (v) => (parsePlace(v) ? undefined : 'Set the location of the gym. Check-ins are measured from this point.')

/** State of the create and edit screens. `input` is null while something is missing. */
export function useGymForm(gym?: Gym) {
  const form = useForm(
    { name: gym?.name ?? '', description: gym?.description ?? '', address: gym?.address ?? '', city: gym?.city ?? '', state: gym?.state ?? '', pincode: gym?.pincode ?? '', place: gym ? `${gym.latitude}, ${gym.longitude}` : '' },
    { name: text('the gym name', 2, 80), description: maxLength(500), address: maxLength(200), city: text('the city', 2, 60), state: maxLength(60), pincode: optional(pincode), place },
  )
  const [radius, setRadius] = useState(gym?.checkInRadiusM ?? 150)
  const [timings, setTimings] = useState<Timings>(gym?.timings ?? {})
  const input = (): GymInput | null => {
    const at = parsePlace(form.values.place)
    if (!form.validate() || !at) return null
    const v = form.values
    return { name: oneLine(v.name), description: v.description.trim(), address: oneLine(v.address), city: oneLine(v.city), state: oneLine(v.state), pincode: v.pincode.trim(), ...at, checkInRadiusM: radius, timings: cleanTimings(timings) }
  }
  return { form, radius, setRadius, timings, setTimings, input }
}

export function GymFields({ g }: { g: ReturnType<typeof useGymForm> }) {
  const { form } = g
  const [locating, setLocating] = useState(false)
  const [note, setNote] = useState<string>()
  const locate = async () => {
    setLocating(true)
    setNote(undefined)
    try {
      const p = await Location.requestForegroundPermissionsAsync()
      if (!p.granted) return setNote('Location is not allowed. Allow it in the phone settings, or paste the position from Google Maps.')
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest })
      form.set('place', `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`)
      const within = Math.round(coords.accuracy ?? 999)
      setNote(within > 40 ? `Only accurate to ${within} m. Step outside and try again for a better point.` : `Saved your position, accurate to ${within} m.`)
    } catch { setNote('Your position could not be found. Switch on location, or paste it from Google Maps.') } finally { setLocating(false) }
  }
  return <>
    <Section title="About">
      <Field label="Gym name" required {...form.bind('name')} autoCapitalize="words" maxLength={80} />
      <Field label="Description" {...form.bind('description')} multiline maxLength={500} />
    </Section>
    <Section title="Address">
      <Field label="Street address" {...form.bind('address')} maxLength={200} />
      <Field label="City" required {...form.bind('city')} autoCapitalize="words" maxLength={60} />
      <Field label="State" {...form.bind('state')} autoCapitalize="words" maxLength={60} />
      <Field label="Pincode" {...form.bind('pincode')} keyboardType="number-pad" maxLength={6} />
    </Section>
    <Section title="Check-in area">
      <Card style={{ gap: 14 }}>
        <Text v="small" c={color.mute}>Stand at the front desk and save your position. Members can only check in near this point.</Text>
        <Button label="Use my position" icon={LocateFixed} variant="lemon" busy={locating} onPress={() => void locate()} />
        {!!note && <Text v="small" accessibilityLiveRegion="polite">{note}</Text>}
        <Field label="Position" required {...form.bind('place')} placeholder="22.719568, 75.857727" hint="You can also paste it from Google Maps." autoCorrect={false} />
        <Text v="label">Distance allowed</Text>
        <Chips wrap label="Distance allowed" value={g.radius} onChange={g.setRadius} options={[...new Set([50, 100, 150, 200, 300, 500, g.radius])].sort((a, b) => a - b).map((value) => ({ value, label: `${value} m` }))} />
        <Text v="small" c={color.mute}>150 m suits most gyms. Use more when phones lose signal inside.</Text>
      </Card>
    </Section>
    <Section title="Opening hours"><TimingsEditor value={g.timings} onChange={g.setTimings} /></Section>
  </>
}
