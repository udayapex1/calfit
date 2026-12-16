import * as Linking from 'expo-linking'
import { useState } from 'react'
import { View } from 'react-native'

import { signInWithGoogle } from '@/api/auth'
import { errorText } from '@/api/errors'
import { useWrite } from '@/api/query'
import { Logo, Prop } from '@/components/Brand'
import { CheckRow, Field } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { getGoogleIdToken, GoogleCancelled, GoogleUnavailable, testGoogleToken, usesTestGoogle } from '@/lib/google'
import { useSession } from '@/state/session'
import { color } from '@/theme'

const TERMS = process.env.EXPO_PUBLIC_TERMS_URL
const PRIVACY = process.env.EXPO_PUBLIC_PRIVACY_URL
const DocLink = ({ url, children }: { url?: string; children: string }) =>
  url ? <Text v="small" accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={{ textDecorationLine: 'underline' }}>{children}</Text> : <Text v="small">{children}</Text>

/** Google is the only way in. A phone number is optional and can be added later from Account. */
export default function SignIn() {
  const notice = useSession((s) => s.notice)
  const [accepted, setAccepted] = useState(false)
  const [missing, setMissing] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [testAccount, setTestAccount] = useState('tester1')
  const google = useWrite({
    run: async () => signInWithGoogle(usesTestGoogle ? testGoogleToken(testAccount) : await getGoogleIdToken()),
    onFail: (e) => {
      if (e instanceof GoogleCancelled) return true
      setProblem(e instanceof GoogleUnavailable ? e.message : errorText(e))
      return true
    },
  })
  const submit = () => {
    setMissing(!accepted)
    setProblem(undefined)
    if (accepted) google.mutate()
  }
  return (
    <Screen background={color.page}>
      <Logo />
      <Card tone="lav" style={{ minHeight: 250, overflow: 'hidden', justifyContent: 'flex-end', borderRadius: 36, padding: 24 }}>
        <Prop kind="ring" paint="orange" size={118} rotate={14} style={{ right: 34, top: 14 }} />
        <Prop kind="dumbbell" paint="slate" size={120} rotate={-18} delay={500} style={{ left: 18, top: 2 }} />
        <Prop kind="ball" paint="pink" size={50} delay={900} style={{ right: 16, top: 104 }} />
        <Text v="hero">Show up.{'\n'}Stack days.</Text>
      </Card>
      {!!notice && <Card tone="sun"><Text v="label" accessibilityLiveRegion="polite">{notice}</Text></Card>}
      <View style={{ gap: 14 }}>
        {usesTestGoogle && (
          <Card tone="sky" style={{ gap: 10 }}>
            <Text v="small">Development: Google sign-in needs a real build, so this signs in with a test account instead. The same name gives the same account.</Text>
            <Field label="Test account" value={testAccount} onChangeText={setTestAccount} autoCapitalize="none" autoCorrect={false} maxLength={40} />
          </Card>
        )}
        <View>
          <CheckRow checked={accepted} onChange={(v) => { setAccepted(v); setMissing(false) }}>
            <Text v="small">I agree to the <DocLink url={TERMS}>Terms</DocLink> and the <DocLink url={PRIVACY}>Privacy Policy</DocLink>.</Text>
          </CheckRow>
          {missing && <Text v="small" c={color.danger} accessibilityLiveRegion="polite">Accept the Terms and Privacy Policy to continue.</Text>}
        </View>
        {!!problem && <Text v="small" c={color.danger} accessibilityLiveRegion="polite">{problem}</Text>}
        <Button label="Continue with Google" busy={google.isPending} onPress={submit} />
        <Text v="small" center c={color.inkSoft}>New here? This creates your account.</Text>
      </View>
    </Screen>
  )
}
