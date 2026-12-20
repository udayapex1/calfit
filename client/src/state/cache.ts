import AsyncStorage from '@react-native-async-storage/async-storage'
import { dehydrate, hydrate, type DehydratedState } from '@tanstack/react-query'

import { queryClient } from '@/api/query'
import { firstPage, keepOf } from '@/lib/cache'
import { todayIST } from '@/lib/dates'

import { useSession } from './session'

const KEY = 'oneclub.cache'
/** Raise this when a kept response changes shape, so a new app never reads an old answer. */
const VERSION = 1
const MAX_AGE_MS = 7 * 86_400_000
const SAVE_AFTER_MS = 1500

interface Saved { version: number; day: string; at: number; state: DehydratedState }

/** Puts the last answers back. They count as old, so every screen still loads fresh ones behind them. */
export async function restoreCache(): Promise<void> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Saved | null
    if (!saved || saved.version !== VERSION || Date.now() - saved.at > MAX_AGE_MS) return
    const sameDay = saved.day === todayIST()
    hydrate(queryClient, { ...saved.state, queries: saved.state.queries.filter((q) => { const keep = keepOf(q.queryKey); return keep === 'always' || (keep === 'today' && sameDay) }) })
  } catch { /* a damaged copy only means a slower start */ }
}

function save() {
  if (useSession.getState().status !== 'signedIn') return
  const today = todayIST()
  const state = dehydrate(queryClient, {
    shouldDehydrateMutation: () => false,
    shouldDehydrateQuery: (q) => {
      const keep = q.state.status === 'success' ? keepOf(q.queryKey) : null
      // The app can stay open past midnight with an answer from yesterday.
      return keep === 'always' || (keep === 'today' && todayIST(q.state.dataUpdatedAt) === today)
    },
  })
  const queries = state.queries.map((q) => ({ ...q, state: { ...q.state, data: firstPage(q.state.data) } }))
  const saved: Saved = { version: VERSION, day: today, at: Date.now(), state: { ...state, queries } }
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => undefined)
}

/** Keeps the copy up to date, and removes it whenever the session ends, for any reason. Returns the stop function. */
export function keepCache(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => { clearTimeout(timer); timer = undefined }
  const offQueries = queryClient.getQueryCache().subscribe((e) => {
    if (e.type === 'updated' && e.action.type === 'success' && keepOf(e.query.queryKey)) timer ??= setTimeout(() => { timer = undefined; save() }, SAVE_AFTER_MS)
  })
  const offSession = useSession.subscribe((s) => {
    if (s.status === 'signedOut') { stop(); AsyncStorage.removeItem(KEY).catch(() => undefined) }
  })
  return () => { stop(); offQueries(); offSession() }
}
