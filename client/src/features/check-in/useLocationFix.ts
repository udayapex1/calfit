import * as Location from 'expo-location'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'

import { bestFix, MAX_ACCURACY_M, type Fix } from '@/lib/check-in'

export type LocationState = 'checking' | 'ask' | 'blocked' | 'approximate' | 'services-off' | 'ready'

/**
 * Follows the position while the check-in screen is open, so that a good reading is usually there before the code is scanned.
 */
export function useLocationFix() {
  const fixes = useRef<Fix[]>([])
  const [state, setState] = useState<LocationState>('checking')
  const [accuracyM, setAccuracy] = useState<number | null>(null)

  const read = useCallback(async (ask: boolean) => {
    const p = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync()
    if (!p.granted) return setState(p.canAskAgain ? 'ask' : 'blocked')
    if (p.android?.accuracy === 'coarse' || p.ios?.accuracy === 'reduced') return setState('approximate')
    if (!(await Location.hasServicesEnabledAsync())) return setState('services-off')
    setState('ready')
  }, [])
  useEffect(() => { void read(false).catch(() => setState('ask')) }, [read])

  useEffect(() => {
    if (state !== 'ready') return
    let stop: (() => void) | undefined
    let gone = false
    // Wi-Fi positioning is what works indoors. Android offers to switch it on; saying no is fine.
    if (Platform.OS === 'android') Location.enableNetworkProviderAsync().catch(() => undefined)
    Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, ({ coords, timestamp }) => {
      const now = Date.now()
      if (coords.accuracy === null) return
      const old = Math.abs(now - timestamp) > 30_000
      fixes.current = [...fixes.current.filter((f) => now - f.at < 30_000), { latitude: coords.latitude, longitude: coords.longitude, accuracyM: Math.max(coords.accuracy, 0.1), at: now, old }]
      setAccuracy(bestFix(fixes.current, now)?.accuracyM ?? null)
    }).then((w) => { if (gone) w.remove(); else stop = () => w.remove() }, () => { if (!gone) setState('services-off') })
    return () => { gone = true; stop?.() }
  }, [state])

  /** Waits for a reading the server accepts. Null when none came in time. */
  const waitForFix = useCallback(async (maxMs: number): Promise<Fix | null> => {
    const start = Date.now()
    for (;;) {
      const fix = bestFix(fixes.current, Date.now())
      const waited = Date.now() - start
      // A sharp reading goes at once; an acceptable one gets a moment to improve.
      if (fix && (fix.accuracyM <= 40 || (fix.accuracyM <= MAX_ACCURACY_M && waited > 2500))) return fix
      if (waited > maxMs) return fix && fix.accuracyM <= MAX_ACCURACY_M ? fix : null
      await new Promise((r) => setTimeout(r, 250))
    }
  }, [])

  return { state, accuracyM, request: () => read(true), recheck: () => read(false), waitForFix }
}
