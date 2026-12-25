import { useQuery, useQueryClient } from '@tanstack/react-query'

import { request } from './client'
import { useWrite } from './query'
import type { ChatMessage, ChatPage, Chats, ChatSummary } from './types'

export const chatsKey = ['me-chats']
export const chatsUnreadKey = ['me-chats-unread']
export const chatKey = (chatId: string) => ['me-chat', chatId]
const id = (s: string) => encodeURIComponent(s)

/** How often an open chat asks for new messages. Messages arrive by asking, not by a live connection. */
const OPEN_CHAT_MS = 4_000
const INBOX_MS = 15_000
const DOT_MS = 60_000

/** My chats: the Homies chats of the circles I am in, then the people I have talked to. */
export const useChats = (enabled = true, watching = false) =>
  useQuery({ queryKey: chatsKey, queryFn: ({ signal }) => request<Chats>('/users/me/chats', { signal }), enabled, refetchInterval: watching ? INBOX_MS : false })
/** For the dot on the messages button. */
export const useChatsUnread = (enabled = true) =>
  useQuery({ queryKey: chatsUnreadKey, queryFn: ({ signal }) => request<{ unread: number }>('/users/me/chats/unread', { signal }), enabled, refetchInterval: DOT_MS })

export const chatInfoKey = (chatId: string) => ['me-chat-info', chatId]
/** Who is in a chat, for its header. */
export const useChat = (chatId: string) =>
  useQuery({ queryKey: chatInfoKey(chatId), queryFn: ({ signal }) => request<ChatSummary>(`/users/me/chats/${id(chatId)}`, { signal }) })

/** The newest messages of a chat, asked for again every few seconds while the chat is on the screen. */
export const useChatMessages = (chatId: string, watching: boolean) =>
  useQuery({ queryKey: chatKey(chatId), queryFn: ({ signal }) => request<ChatPage>(`/users/me/chats/${id(chatId)}/messages`, { signal }), refetchInterval: watching ? OPEN_CHAT_MS : false, staleTime: 0 })
export const olderMessages = (chatId: string, before: string) => request<ChatPage>(`/users/me/chats/${id(chatId)}/messages`, { query: { before } })

/** The chat with one person, made the first time. */
export const useOpenDirect = (onDone: (chat: ChatSummary) => void) =>
  useWrite<string, ChatSummary>({ run: (userId) => request('/users/me/chats/direct', { method: 'POST', body: { userId } }), onDone })

export type Outgoing = { text?: string; photo?: { publicId: string; version: number; signature: string; width: number; height: number } }
/** Sends, then shows the message at once without waiting for the next ask. */
export function useSend(chatId: string, onDone?: () => void) {
  const client = useQueryClient()
  return useWrite<Outgoing, ChatMessage>({
    run: (body) => request(`/users/me/chats/${id(chatId)}/messages`, { method: 'POST', body }),
    refresh: [chatsKey],
    onDone: (m) => {
      client.setQueryData<ChatPage>(chatKey(chatId), (page) => (page ? { ...page, items: merge(page.items, [m]) } : page))
      onDone?.()
    },
  })
}

export async function markRead(chatId: string) {
  await request(`/users/me/chats/${id(chatId)}/read`, { method: 'POST' })
}

// A one-time photo answers once: two screens asking at the same time, or a screen drawn twice, share one answer.
const opening = new Map<string, Promise<{ url: string }>>()
export function viewPhoto(chatId: string, messageId: string) {
  let p = opening.get(messageId)
  if (!p) {
    p = request<{ url: string }>(`/users/me/chats/${id(chatId)}/messages/${id(messageId)}/view`, { method: 'POST' })
    opening.set(messageId, p)
    void p.catch(() => opening.delete(messageId))
  }
  return p
}

/** In time order, each message once. A newer copy wins, so an opened photo shows as opened. */
export function merge(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const all = new Map<string, ChatMessage>()
  for (const m of [...a, ...b]) all.set(m.messageId, m)
  return [...all.values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt) || x.messageId.localeCompare(y.messageId))
}
