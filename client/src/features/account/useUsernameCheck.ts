import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { usernameAvailable } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import { username } from '@/lib/validate'

/** Asks the server shortly after the person stops typing. */
export function useUsernameCheck(value: string, own?: string | null): { hint?: string; error?: string } {
  const [settled, setSettled] = useState('')
  useEffect(() => { const t = setTimeout(() => setSettled(value.trim().toLowerCase()), 450); return () => clearTimeout(t) }, [value])
  const usable = !username(settled) && settled !== own
  const check = useQuery({ queryKey: ['username', settled], queryFn: ({ signal }) => usernameAvailable(settled, signal), enabled: usable })
  if (!usable || settled !== value.trim().toLowerCase()) return {}
  if (check.data) return check.data.available ? { hint: `${settled} is free.` } : { error: `${settled} is taken.` }
  if (hasCode(check.error, 'VALIDATION_FAILED')) return { error: errorText(check.error) }
  return {}
}
