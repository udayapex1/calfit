import { Check } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'

import { Db, Seg, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Section } from '@/components/ui'
import { setAccent, useAccent } from '@/state/accent'
import { toast } from '@/state/toast'
import { color } from '@/theme'
import { ACCENT_IDS, ACCENTS, type AccentId } from '@/theme/accent'

const WEEK = [true, true, true, false, false, true, true]

/** Settings › Appearance: the accent colour of the whole app. Dark mode comes later. */
export default function Appearance() {
  const picked = useAccent((s) => s.id)
  return (
    <Screen back title="Appearance">
      <Preview />
      <Section title="Accent colour">
        <View accessibilityRole="radiogroup" style={s.grid}>
          {ACCENT_IDS.map((id) => <Swatch key={id} id={id} on={id === picked} />)}
        </View>
      </Section>
      <Section title="Theme">
        <Seg label="Theme" o={[['light', 'Light'], ['dark', 'Dark · coming soon']]} v="light" on={(v) => { if (v === 'dark') toast('Dark mode is coming soon') }} />
      </Section>
      <T s={14} c={color.mute}>Fees due, badges and story colours stay the same, so they always mean the same thing. Your colour is saved on this phone.</T>
    </Screen>
  )
}

/** A streak card in the chosen colour. The app redraws when the colour changes, so this reads `color` as it is. */
function Preview() {
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={s.preview}>
      <View style={s.row}>
        <T s={44} w={8} c={color.onInk} style={{ lineHeight: 46 }}>12</T>
        <Db s={28} dark />
        <View style={{ flex: 1 }}><T s={19} w={8} c={color.onInk}>day streak</T><T s={14} c={color.onInkMute}>Preview</T></View>
        <View style={[s.pill, { backgroundColor: color.soft }]}><T s={14} w={7}>Circle</T></View>
      </View>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        {WEEK.map((done, i) => (
          <View key={i} style={[s.day, { backgroundColor: done ? color.lav : color.onInkCard }]}>{done && <Check size={16} color={color.ink} strokeWidth={3} />}</View>
        ))}
      </View>
      <View style={s.row}>
        <View style={[s.wide, { backgroundColor: color.lav }]}><T s={15} w={8}>Log workout</T></View>
        <View style={[s.wide, { backgroundColor: color.pale }]}><T s={15} w={8}>Progress</T></View>
      </View>
    </View>
  )
}

function Swatch({ id, on }: { id: AccentId; on: boolean }) {
  const a = ACCENTS[id]
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a.name}
      onPress={() => setAccent(id)}
      style={({ pressed }) => [s.swatch, { borderColor: on ? color.ink : color.line }, pressed && { opacity: 0.8 }]}>
      <View style={[s.dot, { backgroundColor: a.pale }]}><View style={[s.dotIn, { backgroundColor: a.lav }]} /></View>
      <T s={14} w={7}>{a.name}</T>
      {on && <View style={s.tick}><Check size={13} color={color.white} strokeWidth={3.4} /></View>}
    </Pressable>
  )
}

const s = StyleSheet.create({
  preview: { backgroundColor: color.ink, borderRadius: 28, padding: 20, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  wide: { flex: 1, height: 44, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { flexGrow: 1, flexBasis: '30%', height: 92, borderRadius: 20, borderWidth: 2, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center', gap: 8 },
  dot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dotIn: { width: 26, height: 26, borderRadius: 13 },
  tick: { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
})
