import { create } from 'zustand'

interface Toast { id: number; text: string; tone: 'ink' | 'error' }
interface ToastState { current: Toast | null; show: (text: string, tone?: Toast['tone']) => void; hide: () => void }

let next = 1
export const useToast = create<ToastState>((set) => ({
  current: null,
  show: (text, tone = 'ink') => set({ current: { id: next++, text, tone } }),
  hide: () => set({ current: null }),
}))
export const toast = (text: string) => useToast.getState().show(text)
export const toastError = (text: string) => useToast.getState().show(text, 'error')
