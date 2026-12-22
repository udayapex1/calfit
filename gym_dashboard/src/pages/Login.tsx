import { useEffect, useRef, useState } from 'react'
import { errorText, hasCode, signInWithGoogle, useSignedIn } from '../api'
import { Card, Logo, Mark, Spinner } from '../ui'

declare global {
  interface Window {
    google?: { accounts: { id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: 'popup'; auto_select?: boolean; use_fedcm_for_prompt?: boolean }) => void
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
    } } }
  }
}

// Public: Google shows it to every visitor. The same web client the API accepts.
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '839826826286-oo1vtkul0vkj9jharh22rrkjjjqs6ici.apps.googleusercontent.com'

function loadGoogle(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true, defer: true })
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Google sign-in could not load. Check your connection or ad blocker.'))
    document.head.appendChild(s)
  })
}

export default function Login() {
  const button = useRef<HTMLDivElement>(null)
  const reason = useSignedIn((s) => s.reason)
  const [problem, setProblem] = useState<string | null>(reason)
  const [busy, setBusy] = useState(false)
  const [fake, setFake] = useState('')

  useEffect(() => {
    if (!CLIENT_ID) { setProblem('Google sign-in is not set up for this site (VITE_GOOGLE_CLIENT_ID).'); return }
    let gone = false
    loadGoogle().then(() => {
      if (gone || !button.current || !window.google) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID, ux_mode: 'popup', auto_select: false,
        callback: ({ credential }) => {
          setBusy(true); setProblem(null)
          signInWithGoogle(credential).catch((e: unknown) => {
            setProblem(hasCode(e, 'ACCOUNT_SUSPENDED', 'ACCOUNT_DELETED') ? errorText(e) : `Sign-in did not work. ${errorText(e)}`)
            setBusy(false)
          })
        },
      })
      window.google.accounts.id.renderButton(button.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 300 })
    }).catch((e: Error) => setProblem(e.message))
    return () => { gone = true }
  }, [])

  return (
    <main className="grid min-h-screen place-items-center bg-page p-4">
      <Card className="relative w-full max-w-md overflow-hidden !p-8 text-center">
        <div className="pointer-events-none absolute -right-16 -top-16 hidden opacity-10 sm:block"><Mark size={180} /></div>
        <div className="relative">
          <Logo size={28} />
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Gym owner dashboard</h1>
          <p className="mt-2 text-mute">Members, fees, attendance and your whole gym, on a big screen. Sign in with the Google account you use in the CALFIT app.</p>
          <div className="mt-6 flex min-h-12 justify-center">{busy ? <Spinner label="Signing in" /> : <div ref={button} />}</div>
          {problem && <p role="alert" className="mt-4 rounded-2xl bg-danger-wash p-3 text-sm font-bold text-danger">{problem}</p>}
          {import.meta.env.DEV && (
            <form className="mt-6 flex gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (fake) void signInWithGoogle(`fake-google:${fake}`).catch((x: unknown) => setProblem(errorText(x))) }}>
              <input value={fake} onChange={(e) => setFake(e.target.value)} placeholder="Dev only: fake Google id" aria-label="Fake Google id" className="min-h-10 flex-1 rounded-full border border-line px-4 text-sm" />
              <button className="rounded-full bg-ink px-4 text-sm font-bold text-white">Dev sign-in</button>
            </form>
          )}
          <p className="mt-6 text-xs text-mute">By continuing you accept the <a className="underline" href="https://calfit.callora.co.in/terms/" target="_blank" rel="noreferrer">Terms</a> and <a className="underline" href="https://calfit.callora.co.in/privacy/" target="_blank" rel="noreferrer">Privacy Policy</a>.</p>
        </div>
      </Card>
    </main>
  )
}
