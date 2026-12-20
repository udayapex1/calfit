import AsyncStorage from '@react-native-async-storage/async-storage'
import type { InfiniteData } from '@tanstack/react-query'
import { createElement } from 'react'
import { Platform, TurboModuleRegistry } from 'react-native'
import type { WidgetInfo } from 'react-native-android-widget'

import { queryClient } from '@/api/query'
import type { MyCheckIn, Page, Streak } from '@/api/types'
import { snapshotOf, widgetView, type Snapshot } from '@/lib/widget'
import { useSession } from '@/state/session'

const KEY = 'calfit.widget'

// Expo Go, iOS and older builds do not have the native part, and loading the library without it crashes.
const here = Platform.OS === 'android' && TurboModuleRegistry.get('AndroidWidget') != null
const library = () => require('react-native-android-widget') as typeof import('react-native-android-widget')
const { VIEWS } = here ? (require('./views') as typeof import('./views')) : { VIEWS: null }
type Name = keyof NonNullable<typeof VIEWS>

const read = async (): Promise<Snapshot | null> => {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Snapshot | null } catch { return null }
}
const draw = (name: Name, saved: Snapshot | null, size: WidgetInfo) => createElement(VIEWS![name], { view: widgetView(saved), size })

async function redraw(saved: Snapshot | null) {
  for (const name of Object.keys(VIEWS!) as Name[]) {
    await library().requestWidgetUpdate({ widgetName: name, renderWidget: (size) => draw(name, saved, size) })
  }
}

/** One change at a time, so an older one never lands last. */
let queue = Promise.resolve()
const enqueue = (work: () => Promise<void>) => { queue = queue.then(work).catch(() => undefined) }

async function save() {
  const streak = queryClient.getQueryData<Streak>(['me-streak'])
  if (!streak || useSession.getState().status !== 'signedIn') return
  const history = queryClient.getQueriesData<InfiniteData<Page<MyCheckIn>>>({ queryKey: ['me-check-ins'] })[0]?.[1]
  const days = history ? history.pages.flatMap((p) => p.items).filter((c) => !c.voided).map((c) => c.date) : (await read())?.days
  const next = snapshotOf(streak, days ?? [])
  await AsyncStorage.setItem(KEY, JSON.stringify(next))
  await redraw(next)
}

async function clear() {
  if ((await AsyncStorage.getItem(KEY)) === null) return
  await AsyncStorage.removeItem(KEY)
  await redraw(null)
}

/** Call once, when the bundle loads: Android also runs the bundle without any screen to draw a widget. */
export function startWidgets() {
  if (!here) return
  library().registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED' || !(widgetInfo.widgetName in VIEWS!)) return
    renderWidget(draw(widgetInfo.widgetName as Name, await read(), widgetInfo))
  })
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    if (event.query.queryKey[0] === 'me-streak' || event.query.queryKey[0] === 'me-check-ins') enqueue(save)
  })
  // The next person on this phone must not see the streak of the last one.
  useSession.subscribe((now) => { if (now.status === 'signedOut') enqueue(clear) })
}
