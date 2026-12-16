import { Check } from 'lucide-react-native'
import { useCallback, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { fieldErrors } from '@/api/errors'
import type { Rule } from '@/lib/validate'
import { color, font, radius, space } from '@/theme'

import { Text } from './Text'

type Values = Record<string, string>
interface Focusable { focus: () => void }

/**
 * Text form state. A field shows its problem after the person leaves it or presses the button,
 * and server problems from VALIDATION_FAILED land on the same fields.
 */
export function useForm<V extends Values>(initial: V, rules: Partial<Record<keyof V, Rule>>) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof V, string>>>({})
  const inputs = useRef<Partial<Record<keyof V, Focusable | null>>>({})

  const set = useCallback((key: keyof V, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e))
  }, [])
  const setError = useCallback((key: keyof V, message: string | undefined) => setErrors((e) => ({ ...e, [key]: message })), [])

  function validate(): boolean {
    const found: Partial<Record<keyof V, string>> = {}
    for (const key of Object.keys(rules) as (keyof V)[]) found[key] = rules[key]?.(values[key] ?? '')
    setErrors(found)
    const first = (Object.keys(found) as (keyof V)[]).find((k) => found[k])
    if (first !== undefined) inputs.current[first]?.focus()
    return first === undefined
  }
  /** Puts server problems on their fields. True when all of them have a field here. */
  function takeServerErrors(error: unknown): boolean {
    const map = fieldErrors(error)
    const keys = Object.keys(map)
    if (!keys.length || keys.some((k) => !(k in values))) return false
    setErrors(map as Partial<Record<keyof V, string>>)
    return true
  }
  const bind = (key: keyof V) => ({
    value: values[key] ?? '',
    onChangeText: (t: string) => set(key, t),
    onBlur: () => { if (values[key]) setError(key, rules[key]?.(values[key] ?? '')) },
    error: errors[key],
    inputRef: (r: Focusable | null) => { inputs.current[key] = r },
  })
  return { values, errors, set, setError, setValues, validate, takeServerErrors, bind }
}

interface FieldProps extends TextInputProps {
  label: string
  error?: string
  hint?: string
  required?: boolean
  prefix?: string
  inputRef?: RefObject<Focusable | null> | ((r: Focusable | null) => void)
  right?: ReactNode
}
export function Field({ label, error, hint, required, prefix, inputRef, right, multiline, style, onFocus, onBlur, editable = true, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false)
  const note = error ?? hint
  return (
    <View style={{ gap: 6 }}>
      <Text v="label">{label}{required ? <Text v="label" c={color.danger}> *</Text> : null}</Text>
      <View style={[s.box, focused && s.focused, !!error && s.bad, !editable && s.locked]}>
        {!!prefix && <Text v="strong" c={color.mute}>{prefix}</Text>}
        <TextInput
          ref={inputRef as never}
          accessibilityLabel={required ? `${label}, required` : label}
          accessibilityHint={note}
          placeholderTextColor="#7A7A84"
          cursorColor={color.ink}
          selectionColor={color.lav}
          multiline={multiline}
          editable={editable}
          maxFontSizeMultiplier={1.6}
          {...rest}
          onFocus={(e) => { setFocused(true); onFocus?.(e) }}
          onBlur={(e) => { setFocused(false); onBlur?.(e) }}
          style={[s.input, multiline && s.multiline, style]}
        />
        {right}
      </View>
      {!!note && <Text v="small" c={error ? color.danger : color.mute} accessibilityLiveRegion={error ? 'polite' : 'none'}>{note}</Text>}
    </View>
  )
}

export interface Option<T> { value: T; label: string }
/** Choose one of a few. Scrolls sideways when they do not fit. */
export function Chips<T extends string | number>({ options, value, onChange, label, wrap }: { options: readonly Option<T>[]; value: T; onChange: (v: T) => void; label: string; wrap?: boolean }) {
  const chips = options.map((o) => {
    const on = o.value === value
    return (
      <Pressable key={String(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)} hitSlop={3} style={({ pressed }) => [s.chip, on && s.chipOn, pressed && { opacity: 0.8 }]}>
        <Text v="label" c={on ? color.white : color.mute}>{o.label}</Text>
      </Pressable>
    )
  })
  if (wrap) return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.wrap}>{chips}</View>
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityRole="radiogroup" accessibilityLabel={label} style={s.strip} contentContainerStyle={s.stripInner}>{chips}</ScrollView>
  )
}

export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={s.check}>
      <View style={[s.tick, checked && s.tickOn]}>{checked && <Check size={16} color={color.white} strokeWidth={3} />}</View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  )
}

const s = StyleSheet.create({
  box: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: space.l },
  focused: { borderColor: color.ink },
  bad: { borderColor: color.danger },
  locked: { backgroundColor: color.app },
  input: { flex: 1, minWidth: 0, minHeight: 50, paddingVertical: 10, fontFamily: font.medium, fontSize: 16, color: color.ink, outlineStyle: 'none' as never },
  multiline: { minHeight: 104, textAlignVertical: 'top', paddingTop: 14 },
  chip: { minHeight: 42, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: 16 },
  chipOn: { backgroundColor: color.ink, borderColor: color.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  strip: { flexGrow: 0, marginHorizontal: -space.l },
  stripInner: { gap: space.s, paddingHorizontal: space.l, paddingVertical: 2 },
  check: { flexDirection: 'row', gap: space.m, alignItems: 'flex-start', minHeight: 48, paddingVertical: 8 },
  tick: { width: 26, height: 26, borderRadius: 9, borderWidth: 2, borderColor: color.mute, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: color.ink, borderColor: color.ink },
})
