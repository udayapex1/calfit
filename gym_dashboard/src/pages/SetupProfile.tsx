import { LogOut } from 'lucide-react'
import { useState } from 'react'
import type { Me, Profile } from '@shared/types.ts'
import { fieldErrors, queryClient, request, signOut, useWrite } from '../api'
import { todayIST } from '../lib'
import { Button, Card, Input, Logo } from '../ui'

/** New accounts that signed up here, not in the app, finish their profile before they can create a gym. */
export default function SetupProfile({ me }: { me: Me }) {
  const minor = me.profileNextStep === 'GUARDIAN_CONSENT' || me.profileNextStep === 'GUARDIAN_VERIFICATION'
  const [name, setName] = useState(me.name ?? '')
  const [username, setUsername] = useState(me.username ?? '')
  const [birth, setBirth] = useState(me.dateOfBirth ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useWrite<{ name: string; username: string; dateOfBirth: string }, Profile>({
    run: (body) => request('/users/me/profile', { method: 'PUT', body }),
    onDone: () => void queryClient.invalidateQueries({ queryKey: ['me'] }),
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const submit = () => {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = 'Enter your name.'
    if (!/^[a-z0-9_.]{3,30}$/i.test(username.trim())) e.username = '3 to 30 letters, numbers, dots or underscores.'
    if (!birth) e.dateOfBirth = 'Enter your date of birth.'
    setErrors(e)
    if (!Object.keys(e).length) save.mutate({ name: name.trim(), username: username.trim().toLowerCase(), dateOfBirth: birth })
  }
  return (
    <main className="grid min-h-screen place-items-center bg-page p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between"><Logo size={24} /><Button variant="light" sm icon={LogOut} onClick={() => void signOut()}>Sign out</Button></div>
        <Card className="p-6">
          {minor ? (
            <>
              <h1 className="mb-2 text-2xl font-extrabold">The owner dashboard is for adults</h1>
              <p className="text-mute">Your account needs a parent or guardian to approve it. Finish that in the CALFIT app.</p>
            </>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
              <div>
                <h1 className="text-2xl font-extrabold">Welcome to CALFIT</h1>
                <p className="text-mute">A few details about you first. Members see your name.</p>
              </div>
              <Input label="Your name" required autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
              <Input label="Username" required maxLength={30} value={username} onChange={(e) => setUsername(e.target.value)} error={errors.username} hint="Your name in the app, like @rahul.fit" />
              <Input label="Date of birth" required type="date" max={todayIST()} value={birth} onChange={(e) => setBirth(e.target.value)} error={errors.dateOfBirth} />
              <Button type="submit" className="w-full" busy={save.isPending}>Continue</Button>
            </form>
          )}
        </Card>
      </div>
    </main>
  )
}
