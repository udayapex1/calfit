import { create } from './store'

export interface Toast { id: number; text: string; tone: 'ok' | 'error' }
export const useToasts = create(() => ({ list: [] as Toast[] }))
let next = 1
export function toast(text: string, tone: Toast['tone'] = 'ok') {
  const id = next++
  useToasts.set((s) => ({ list: [...s.list.slice(-2), { id, text, tone }] }))
  setTimeout(() => useToasts.set((s) => ({ list: s.list.filter((t) => t.id !== id) })), tone === 'error' ? 6000 : 3500)
}
