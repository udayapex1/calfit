import { LogOut } from 'lucide-react-native'
import { useState } from 'react'

import { signOut } from '@/api/auth'
import { useWrite } from '@/api/query'
import { Confirm } from '@/components/Sheet'
import { Button } from '@/components/ui'

import { stopPush } from './push'

export function SignOutButton({ everywhere = false }: { everywhere?: boolean }) {
  const [open, setOpen] = useState(false)
  const out = useWrite({ run: () => signOut(everywhere, stopPush) })
  const label = everywhere ? 'Sign out of all devices' : 'Sign out'
  return <>
    <Button label={label} variant="light" icon={everywhere ? undefined : LogOut} onPress={() => setOpen(true)} />
    <Confirm open={open} onClose={() => setOpen(false)} title={`${label}?`} text={everywhere ? 'Every phone signed in to your account, including this one, has to sign in again.' : 'You can sign in again with a code to your number.'} action={label} busy={out.isPending} onConfirm={() => out.mutate()} />
  </>
}
