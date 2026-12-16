import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

import { errorText, hasCode } from '@/api/errors'
import { useWrite } from '@/api/query'
import type { OtpRequested } from '@/api/types'
import { color, radius } from '@/theme'

import { Text } from './Text'
import { Button } from './ui'

const LENGTH = 6

interface Props { verify: (code: string) => Promise<unknown>; resend: () => Promise<OtpRequested>; wait: number; action: string }
/** Six digits with autofill from the SMS, a countdown for a new code, and errors next to the digits. */
export function CodeEntry({ verify, resend, wait, action }: Props) {
  const input = useRef<{ focus: () => void }>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [left, setLeft] = useState(wait)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  const check = useWrite({
    run: verify,
    onFail: (e) => {
      setError(errorText(e))
      setCode('')
      if (hasCode(e, 'OTP_EXPIRED', 'OTP_ATTEMPTS_EXCEEDED')) setLeft(0)
      input.current?.focus()
      return true
    },
  })
  const again = useWrite({
    run: resend,
    onDone: (r) => { setLeft(r.resendAfterSeconds); setError(undefined); setCode('') },
    onFail: (e) => { if (hasCode(e, 'OTP_RESEND_TOO_SOON')) setLeft(30); setError(errorText(e)); return true },
  })
  const change = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, LENGTH)
    setCode(digits)
    setError(undefined)
    if (digits.length === LENGTH && !check.isPending) check.mutate(digits)
  }
  return (
    <View style={{ gap: 18 }}>
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={s.boxes}>
        {Array.from({ length: LENGTH }, (_, i) => (
          <View key={i} style={[s.box, i === code.length && s.next, !!error && s.bad]}><Text v="title" num allowFontScaling={false}>{code[i] ?? ''}</Text></View>
        ))}
        <TextInput
          ref={input as never} value={code} onChangeText={change} autoFocus editable={!check.isPending}
          keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={LENGTH + 6}
          accessibilityLabel="6-digit code" caretHidden style={s.hidden}
        />
      </Pressable>
      {!!error && <Text v="small" c={color.danger} accessibilityLiveRegion="polite">{error}</Text>}
      <Button label={action} busy={check.isPending} disabled={code.length < LENGTH} onPress={() => check.mutate(code)} />
      {left > 0
        ? <Text v="small" num center c={color.inkSoft}>New code in {left} s</Text>
        : <Button label="Send a new code" variant="light" busy={again.isPending} onPress={() => again.mutate()} />}
    </View>
  )
}

const s = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, height: 62, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  next: { borderColor: color.ink },
  bad: { borderColor: color.danger },
  // Covers the boxes, so a long press offers "Paste".
  hidden: { ...StyleSheet.absoluteFill, opacity: 0.02, color: 'transparent', fontSize: 16, outlineStyle: 'none' as never },
})
