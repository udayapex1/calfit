import * as Linking from 'expo-linking'

import { toastError } from '@/state/toast'

export const call = (phone: string) => Linking.openURL(`tel:${phone}`).catch(() => toastError('This phone cannot make calls.'))
/** Opens a WhatsApp chat with the text filled in. The person presses send, nothing goes out by itself. */
export const whatsapp = (phone: string, text: string) =>
  Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`).catch(() => toastError('WhatsApp could not be opened.'))
