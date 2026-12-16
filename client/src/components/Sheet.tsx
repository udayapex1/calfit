import { X } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color, MAX_WIDTH, radius, space } from '@/theme'

import { Field } from './Form'
import { Toasts } from './Overlays'
import { Text } from './Text'
import { Button, IconButton } from './ui'

export interface SheetProps { open: boolean; onClose: () => void; title: string; children: ReactNode; /** Off when the content scrolls by itself. */ scroll?: boolean }
export function Sheet({ open, onClose, title, children, scroll = true }: SheetProps) {
  const { bottom, top } = useSafeAreaInsets()
  const pad = { padding: space.xl, paddingTop: space.s, paddingBottom: bottom + space.xl, gap: space.l }
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" style={[StyleSheet.absoluteFill, s.scrim]} onPress={onClose} />
        <View accessibilityViewIsModal style={[s.sheet, { marginTop: top + 40 }]}>
          <View style={s.head}>
            <Text v="heading" style={{ flex: 1 }}>{title}</Text>
            <IconButton icon={X} label="Close" onPress={onClose} size={44} />
          </View>
          {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={pad}>{children}</ScrollView> : <View style={[pad, { flexShrink: 1 }]}>{children}</View>}
        </View>
      </KeyboardAvoidingView>
      {/* A modal covers the rest of the app, also its toasts. */}
      <Toasts />
    </Modal>
  )
}

interface ConfirmProps { open: boolean; onClose: () => void; title: string; text: string; action: string; danger?: boolean; busy?: boolean; onConfirm: () => void }
export function Confirm({ open, onClose, title, text, action, danger, busy, onConfirm }: ConfirmProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Text c={color.mute}>{text}</Text>
      <View style={{ gap: space.s }}>
        <Button label={action} variant={danger ? 'danger' : 'ink'} busy={busy} onPress={onConfirm} />
        <Button label="Cancel" variant="light" onPress={onClose} />
      </View>
    </Sheet>
  )
}

/** Confirmation for changes that the API only accepts with a reason of 3 to 200 characters. */
export function ReasonSheet({ open, onClose, title, text, action, busy, onConfirm }: Omit<ConfirmProps, 'danger' | 'onConfirm'> & { onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const clean = reason.trim().replace(/\s+/g, ' ')
  const ok = clean.length >= 3
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Text c={color.mute}>{text}</Text>
      <Field label="Reason" required value={reason} onChangeText={setReason} maxLength={200} error={tried && !ok ? 'Write at least 3 characters.' : undefined} />
      <Button label={action} variant="danger" busy={busy} onPress={() => { setTried(true); if (ok) onConfirm(clean) }} />
    </Sheet>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: color.scrim },
  sheet: { flexShrink: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: color.app, borderTopLeftRadius: radius.section, borderTopRightRadius: radius.section },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.xl, paddingTop: space.l, paddingBottom: space.s },
})
