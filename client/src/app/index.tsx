import { router } from 'expo-router'
import { useEffect } from 'react'

import { HOME, useCurrent } from '@/state/current'

/**
 * Forwards to the right home. <Redirect> waits for a focus event, and that event never comes
 * when this screen replaces the profile setup, so this runs on mount instead.
 */
export default function Index() {
  const current = useCurrent()
  const home = current ? HOME[current.role] : '/start'
  useEffect(() => { router.replace(home) }, [home])
  return null
}
