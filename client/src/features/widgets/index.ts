import AsyncStorage from '@react-native-async-storage/async-storage'
import type { InfiniteData } from '@tanstack/react-query'
import { createElement } from 'react'
import { Platform, TurboModuleRegistry } from 'react-native'
import type { WidgetInfo } from 'react-native-android-widget'

import { queryClient } from '@/api/query'
import type { Dashboard, Me, MyCheckIn, Page, Streak } from '@/api/types'
import { gymSnapshotOf, gymView, snapshotOf, widgetView, type GymSnapshot, type Snapshot } from '@/lib/widget'
import { useSession } from '@/state/session'

const KEY = 'calfit.widget'
const GYM_KEY = 'calfit.widget.gym'

// Expo Go, iOS and older builds do not have the native part, and loading the library without it crashes.
const here = Platform.OS === 'android' && TurboModuleRegistry.get('AndroidWidget') != null
const library = () => require('react-native-android-widget') as typeof import('react-native-android-widget')
const views = () => require('./views') as typeof import('./views')

const read = async <T>(key: string): Promise<T | null> => {
  try { return JSON.parse((await AsyncStorage.getItem(key)) ?? 'null') as T | null } catch { return null }
}

/** Names as in app.config.ts. Each reads what it needs, so one can be drawn without the app. */
const DRAW = {
  Streak: async (size: WidgetInfo) => createElement(views().StreakWidget, { view: widgetView(await read<Snapshot>(KEY)), size }),
  CheckIn: async (size: WidgetInfo) => createElement(views().CheckInWidget, { view: widgetView(await read<Snapshot>(KEY)), size }),
  Badge: async (size: WidgetInfo) => createElement(views().BadgeWidget, { view: widgetView(await read<Snapshot>(KEY)), size }),
  GymToday: async (size: WidgetInfo) => createElement(views().GymTodayWidget, { view: gymView(await read<GymSnapshot>(GYM_KEY)), size }),
}
type Name = keyof typeof DRAW
const MEMBER: Name[] = ['Streak', 'CheckIn', 'Badge']
const GYM: Name[] = ['GymToday']

async function redraw(names: Name[]) {
  for (const name of names) await library().requestWidgetUpdate({ widgetName: name, renderWidget: DRAW[name] })
}

/** One change at a time, so an older one never lands last. */
let queue = Promise.resolve()
const enqueue = (work: () => Promise<void>) => { queue = queue.then(work).catch(() => undefined) }

async function save() {
  const streak = queryClient.getQueryData<Streak>(['me-streak'])
  if (!streak || useSession.getState().status !== 'signedIn') return
  const history = queryClient.getQueriesData<InfiniteData<Page<MyCheckIn>>>({ queryKey: ['me-check-ins'] })[0]?.[1]
  const days = history ? history.pages.flatMap((p) => p.items).filter((c) => !c.voided).map((c) => c.date) : (await read<Snapshot>(KEY))?.days
  const next = snapshotOf(streak, days ?? [])
  await AsyncStorage.setItem(KEY, JSON.stringify(next))
  await redraw(MEMBER)
}

/** The gym the owner looked at last. */
async function saveGym(gymId: string) {
  const dashboard = queryClient.getQueryData<Dashboard>(['gym', gymId, 'dashboard', 'today'])
  const me = queryClient.getQueryData<Me>(['me'])
  if (!dashboard || !me || useSession.getState().status !== 'signedIn') return
  const owned = me.gyms.filter((g) => g.role === 'OWNER' && g.status === 'ACTIVE')
  const gym = owned.find((g) => g.gymId === gymId)
  if (!gym) return
  await AsyncStorage.setItem(GYM_KEY, JSON.stringify(gymSnapshotOf(dashboard, owned.length > 1 ? gym.gymName : null)))
  await redraw(GYM)
}

/** Someone who no longer owns the gym must not keep its numbers on the home screen. */
async function checkGym() {
  const saved = await read<GymSnapshot>(GYM_KEY)
  const me = queryClient.getQueryData<Me>(['me'])
  if (saved && me && !me.gyms.some((g) => g.gymId === saved.gymId && g.role === 'OWNER' && g.status === 'ACTIVE')) await clear(GYM_KEY, GYM)
}

async function clear(key: string, names: Name[]) {
  if ((await AsyncStorage.getItem(key)) === null) return
  await AsyncStorage.removeItem(key)
  await redraw(names)
}

/** Call once, when the bundle loads: Android also runs the bundle without any screen to draw a widget. */
export function startWidgets() {
  if (!here) return
  library().registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED' || !(widgetInfo.widgetName in DRAW)) return
    renderWidget(await DRAW[widgetInfo.widgetName as Name](widgetInfo))
  })
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    const [first, id, part, range] = event.query.queryKey
    if (first === 'me-streak' || first === 'me-check-ins') enqueue(save)
    if (first === 'me') enqueue(checkGym)
    if (first === 'gym' && part === 'dashboard' && range === 'today') enqueue(() => saveGym(id as string))
  })
  // The next person on this phone must not see anything of the last one.
  useSession.subscribe((now) => { if (now.status === 'signedOut') enqueue(async () => { await clear(KEY, MEMBER); await clear(GYM_KEY, GYM) }) })
}
