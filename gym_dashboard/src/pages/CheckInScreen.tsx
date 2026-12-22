import { useQuery } from '@tanstack/react-query'
import { Maximize, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import type { CheckInQr } from '@shared/types.ts'
import { errorText, gymPath, request } from '../api'
import { useGym, useGymId } from '../gym'
import { Logo, Spinner } from '../ui'

/** For a tablet or TV at the gym door. The code changes often, so a photo of it stops working. */
export default function CheckInScreen() {
  const gymId = useGymId()
  const gym = useGym()
  const qr = useQuery({
    queryKey: ['gym', gymId, 'qr'],
    queryFn: ({ signal }) => request<CheckInQr>(gymPath(gymId, '/check-in-qr'), { signal, timeoutMs: 10_000 }),
    refetchInterval: (q) => (q.state.status === 'error' ? 5000 : (q.state.data?.refreshAfterSeconds ?? 5) * 1000 + 300),
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
  })
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  // Keep the screen awake where the browser allows it.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const take = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { lock = l }, () => {}) }
    take()
    document.addEventListener('visibilitychange', take)
    return () => { document.removeEventListener('visibilitychange', take); void lock?.release() }
  }, [])
  const fresh = qr.data && !qr.isError
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ink p-6 text-white">
      <div className="fixed right-4 top-4 flex gap-2">
        <button type="button" aria-label="Full screen" onClick={() => void document.documentElement.requestFullscreen?.()} className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20"><Maximize size={18} /></button>
        <a href="#/attendance" aria-label="Close" className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={18} /></a>
      </div>
      <Logo size={28} color="#ffffff" dot="#ffe24a" />
      <h1 className="text-center text-3xl font-extrabold sm:text-5xl">{gym.data?.name ?? ' '}</h1>
      <div className="rounded-[36px] bg-white p-6 shadow-2xl">
        {qr.data ? <QRCodeSVG value={qr.data.qrPayload} size={Math.min(440, typeof window === 'undefined' ? 320 : window.innerWidth - 96)} level="M" className={fresh ? '' : 'opacity-30'} />
          : <div className="grid size-80 place-items-center text-ink"><Spinner label="Getting the code" /></div>}
      </div>
      <p className="text-center text-xl font-bold sm:text-2xl">Open CALFIT and scan to check in</p>
      {qr.isError && <p className="rounded-full bg-danger px-5 py-2 font-bold">{errorText(qr.error)} Trying again…</p>}
      <p className="tabular text-white/60">{now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })} · {now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </main>
  )
}
