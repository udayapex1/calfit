import AsyncStorage from '@react-native-async-storage/async-storage'
import { isRunningInExpoGo } from 'expo'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { Platform } from 'react-native'

import { queryClient } from '@/api/query'
import { registerDevice, removeDevice } from '@/api/notices'
import type { Me, NotificationData } from '@/api/types'
import { createRegistrar } from '@/lib/push-registrar'
import { HOME } from '@/state/current'
import { useWorkspace } from '@/state/workspace'

const TOKEN_KEY = 'oneclub.push-token'
const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId
export type PushState = 'on' | 'off' | 'blocked' | 'unavailable'
// Expo Go has no push on Android and throws when asked, so push needs the dev build or a release build.
const supported = Platform.OS !== 'web' && Device.isDevice && !!projectId && !isRunningInExpoGo()
  // Android push needs google-services.json (Firebase) in the build; app.config.ts says whether it is there.
  && (Platform.OS !== 'android' || Constants.expoConfig?.extra?.androidPush === true)

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) })
}

export async function pushState(): Promise<PushState> {
  if (!supported) return 'unavailable'
  const p = await Notifications.getPermissionsAsync()
  return p.granted ? 'on' : p.canAskAgain ? 'off' : 'blocked'
}

/** Registers this phone. Asks for permission only when `ask` is set. */
export async function startPush(ask: boolean): Promise<PushState> {
  if (!supported) return 'unavailable'
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Gym updates', importance: Notifications.AndroidImportance.DEFAULT })
  let state = await pushState()
  if (state === 'off' && ask) { await Notifications.requestPermissionsAsync(); state = await pushState() }
  if (state !== 'on') return state
  await registrar.register()
  return 'on'
}
const registrar = createRegistrar<Notifications.DevicePushToken>(
  async (devicePushToken) => (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data,
  save,
)
async function save(token: string) {
  await registerDevice(token, Platform.OS as 'ios' | 'android')
  await AsyncStorage.setItem(TOKEN_KEY, token)
}

/** Must run before signing out, while the session still works. */
export async function stopPush() {
  registrar.reset()
  const token = await AsyncStorage.getItem(TOKEN_KEY)
  if (!token) return
  await removeDevice(token)
  await AsyncStorage.removeItem(TOKEN_KEY)
}

/** Opens the screen a notification is about, in the right gym. */
export function openNotification(type: string | undefined, data: NotificationData | null) {
  const me = queryClient.getQueryData<Me>(['me'])
  // Between people, so no gym comes into it.
  if (type === 'FOLLOW' || type === 'FOLLOW_REQUEST' || type === 'CHEER' || type === 'LIKE' || type === 'COMMENT') {
    if ((type === 'LIKE' || type === 'COMMENT') && data?.postId) return router.navigate({ pathname: '/posts/[id]', params: { id: data.postId } })
    const id = data?.userId
    return id ? router.navigate({ pathname: '/people/[id]', params: { id } }) : router.navigate('/notifications')
  }
  const roles = me?.gyms.filter((g) => g.gymId === data?.gymId && g.status === 'ACTIVE') ?? []
  // Plans and fees belong to the member role, also for someone who owns or trains at the same gym.
  const forMember = type !== 'BROADCAST'
  const current = useWorkspace.getState().selected
  const target = roles.find((g) => g.role === 'MEMBER' && forMember) ?? roles.find((g) => g.gymId === current?.gymId && g.role === current.role) ?? roles[0]
  if (!target) return router.navigate('/notifications')
  useWorkspace.getState().select({ gymId: target.gymId, role: target.role })
  if (type === 'FEE_REMINDER' && target.role === 'MEMBER') return router.navigate('/my-fees')
  if (type === 'NEW_PLAN' && target.role === 'MEMBER') return router.navigate('/plans')
  if (type === 'STREAK_REMINDER') return router.navigate('/streak')
  if (type === 'LIFT_REVIEWED' && data?.exercise) return router.navigate({ pathname: '/records/[exercise]', params: { exercise: data.exercise } })
  if (type === 'BROADCAST') return router.navigate('/notices')
  router.navigate(HOME[target.role])
}

/** Keeps the registration fresh and opens tapped notifications. */
export function usePush(ready: boolean) {
  useEffect(() => {
    if (!ready || !supported) return
    startPush(false).catch(() => undefined)
    const tokens = Notifications.addPushTokenListener((device) => { registrar.changed(device).catch(() => undefined) })
    const open = (r: Notifications.NotificationResponse) => {
      const data = r.notification.request.content.data as (NotificationData & { type?: string }) | undefined
      // The push text does not say its type everywhere, so the ids inside decide.
      const type = data?.type ?? (data?.broadcastId ? 'BROADCAST' : data?.feeId ? 'FEE_REMINDER' : undefined)
      openNotification(type, data ?? null)
      Notifications.clearLastNotificationResponse()
    }
    const last = Notifications.getLastNotificationResponse()
    if (last) open(last)
    const taps = Notifications.addNotificationResponseReceivedListener(open)
    const arrivals = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['me-notifications'] })
      void queryClient.invalidateQueries({ queryKey: ['me'] })
      void queryClient.invalidateQueries({ queryKey: ['people', 'requests'] })
    })
    return () => { registrar.reset(); tokens.remove(); taps.remove(); arrivals.remove() }
  }, [ready])
}
