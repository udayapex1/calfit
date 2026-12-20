import { useState } from 'react'
import { View } from 'react-native'

import { deleteAccount } from '@/api/auth'
import { errorText } from '@/api/errors'
import { useWrite } from '@/api/query'
import type { Me } from '@/api/types'
import { Field } from '@/components/Form'
import { Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const WORD = 'DELETE'

/** Google Play asks for this inside the app. The server signs out every phone and forgets this one's push token. */
export function DeleteAccountButton({ me }: { me: Me }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState<string>()
  const gyms = me.gyms.filter((g) => g.role === 'OWNER' && g.status === 'ACTIVE').map((g) => g.gymName)
  const run = useWrite({
    run: () => deleteAccount(gyms.length > 0),
    refresh: [['me']],
    onDone: () => toast('Your account is deleted'),
    onFail: (e) => { setProblem(errorText(e)); return true },
  })
  const ok = typed.trim().toUpperCase() === WORD
  const show = () => { setTyped(''); setTried(false); setProblem(undefined); setOpen(true) }
  const press = () => { setTried(true); setProblem(undefined); if (ok) run.mutate() }
  return <>
    <Button label="Delete account" variant="light" onPress={show} />
    <Sheet open={open} onClose={() => { if (!run.isPending) setOpen(false) }} title="Delete your account?">
      <Text c={color.mute}>This cannot be undone. Your profile, streak, badges and notifications are removed, and you leave your gyms.</Text>
      <Text c={color.mute}>Your gym keeps its fee, payment and attendance records, without your name or number.</Text>
      {gyms.length > 0 && (
        <Card tone="danger" style={{ gap: 4 }}>
          <Text v="strong">{gyms.join(', ')} will close</Text>
          <Text v="small">Nobody can check in there any more, and you can no longer see its members or fees.</Text>
        </Card>
      )}
      <Field label={`Type ${WORD} to confirm`} required value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} editable={!run.isPending} error={problem ?? (tried && !ok ? `Type ${WORD} to go on.` : undefined)} />
      <View style={{ gap: 8 }}>
        <Button label="Delete my account" variant="danger" busy={run.isPending} onPress={press} />
        <Button label="Keep my account" variant="light" disabled={run.isPending} onPress={() => setOpen(false)} />
      </View>
    </Sheet>
  </>
}
