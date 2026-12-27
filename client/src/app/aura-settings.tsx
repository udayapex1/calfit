import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { useAuraSettings, useSetAuraSettings } from '@/api/aura'
import type { AuraSettings } from '@/api/types'
import { CheckRow, Field } from '@/components/Form'
import { Btn, Seg, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { toast } from '@/state/toast'
import { color } from '@/theme'

type Flag = 'cityBoard' | 'strengthBoard' | 'volumeBoard'
const FLAGS: [Flag, string, string][] = [
  ['cityBoard', 'City board', 'Ranked with every gym in your city. People at other gyms see your name, gym and rank, and can find you by name.'],
  ['strengthBoard', 'Strength board', 'Your verified lifts, adjusted for body weight. Your body weight is never shown.'],
  ['volumeBoard', 'Volume board', 'Your total weight lifted on check-in days. Your gym sees your total.'],
]

/** Which Aura boards you are on, and the body weight behind fair strength scores. */
export default function AuraSettingsScreen() {
  const query = useAuraSettings()
  const save = useSetAuraSettings()
  return (
    <Screen back title="Aura boards" sub="Streak and check-in boards are for everyone at your gym. These are your choice.">
      <Loaded query={query} rows={4}>
        {(now) => <>
          <Card style={{ gap: 6 }}>
            {FLAGS.map(([k, title, text]) => (
              <CheckRow key={k} checked={save.isPending ? (save.variables[k] ?? now[k]) : now[k]} onChange={(on) => { if (!save.isPending) save.mutate({ [k]: on }) }}>
                <Text v="strong">{title}</Text><Text v="small" c={color.mute}>{text}</Text>
              </CheckRow>
            ))}
          </Card>
          <Body now={now} />
        </>}
      </Loaded>
    </Screen>
  )
}

function Body({ now }: { now: AuraSettings }) {
  const [kg, setKg] = useState(now.bodyWeightKg ? String(now.bodyWeightKg) : '')
  const [formula, setFormula] = useState<'MEN' | 'WOMEN'>(now.strengthFormula ?? 'MEN')
  const save = useSetAuraSettings(() => toast('Saved'))
  useEffect(() => { setKg(now.bodyWeightKg ? String(now.bodyWeightKg) : '') }, [now.bodyWeightKg])
  const value = Number(kg.replace(',', '.'))
  const ok = kg.trim() === '' || (value >= 30 && value <= 250)
  const changed = (kg.trim() === '' ? null : Math.round(value * 10) / 10) !== now.bodyWeightKg || formula !== now.strengthFormula
  return (
    <Card style={{ gap: 14 }}>
      <Text v="heading">For the strength board</Text>
      <Field label="Body weight" hint={now.weightClass ? `Weight class: ${now.weightClass.toLowerCase()}` : 'In kg. Only used for your score.'} error={ok ? undefined : 'Between 30 and 250 kg'}
        value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder="78.5" right={<T c={color.mute}>kg</T>} />
      <View style={{ gap: 6 }}>
        <Text v="label">Scoring formula</Text>
        <Seg label="Scoring formula" v={formula} on={setFormula} o={[['MEN', "Men's"], ['WOMEN', "Women's"]]} />
        <Text v="small" c={color.mute}>DOTS uses a different curve for each. Never shown to others.</Text>
      </View>
      <Btn t={save.isPending ? 'Saving…' : 'Save'} disabled={!ok || !changed || save.isPending}
        on={() => save.mutate(kg.trim() === '' ? { bodyWeightKg: null, strengthFormula: null } : { bodyWeightKg: Math.round(value * 10) / 10, strengthFormula: formula })} />
    </Card>
  )
}
