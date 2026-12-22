import { toPng } from 'html-to-image'
import { Download, Flame, MapPin, Trophy } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Avatar, Cluster, Shape } from '../components/art'
import { AppIcon, Emblem, Logo, Mark, Wordmark } from '../components/logo'
import { Phone, type ScreenName } from '../components/phone'
import { Button, Head, Tabs } from '../components/ui'
import { useStore } from '../store'

interface Asset { name: string; w: number; h: number; art: ReactNode }

// sandboxed preview frames block downloads, so the button is only offered in a normal tab
const framed = window.self !== window.top

/** Renders artwork at its real pixel size, previews it scaled and exports it as PNG. */
function Frame({ name, w, h, art }: Asset) {
  const box = useRef<HTMLDivElement>(null)
  const node = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.2)
  const [busy, setBusy] = useState(false)
  const { toast } = useStore()
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setScale(e.contentRect.width / w))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [w])
  const save = async () => {
    setBusy(true)
    try {
      const a = document.createElement('a')
      a.href = await toPng(node.current!, { width: w, height: h, pixelRatio: 1 })
      a.download = `oneclub-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${w}x${h}.png`
      a.click()
    } catch { toast('Export failed in this viewer. Open the demo file in your browser.') }
    setBusy(false)
  }
  return (
    <figure className="mb-5 break-inside-avoid">
      <div ref={box} className="relative w-full overflow-hidden rounded-3xl border border-line" style={{ aspectRatio: `${w} / ${h}` }}>
        <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `scale(${scale})` }}>
          <div ref={node} className="relative overflow-hidden text-ink" style={{ width: w, height: h }}>{art}</div>
        </div>
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-2"><span className="text-sm font-bold">{name}<span className="block text-xs font-medium text-mute">{w} × {h}</span></span>{!framed && <Button sm variant="light" disabled={busy} onClick={save} aria-label={`Download ${name} as PNG`}><Download size={15} />PNG</Button>}</figcaption>
    </figure>
  )
}

const Fill = ({ bg, children, className = '' }: { bg: string; children: ReactNode; className?: string }) => <div className={`relative flex h-full w-full flex-col overflow-hidden ${className}`} style={{ background: bg }}>{children}</div>
const At = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => <div className="absolute" style={{ left: x, top: y }}>{children}</div>
const Title = ({ children, size = 150, color }: { children: ReactNode; size?: number; color?: string }) => <p className="relative font-extrabold" style={{ fontSize: size, lineHeight: 0.93, letterSpacing: '-0.045em', color }}>{children}</p>
const Sub = ({ children, size = 40, color }: { children: ReactNode; size?: number; color?: string }) => <p className="relative font-semibold" style={{ fontSize: size, lineHeight: 1.25, color }}>{children}</p>
const Pill = ({ children, bg = '#fff', color = '#12121a' }: { children: ReactNode; bg?: string; color?: string }) => <span className="inline-flex items-center gap-3 self-start rounded-full px-8 py-4 text-[30px] font-bold" style={{ background: bg, color }}>{children}</span>
const Sign = ({ color = '#12121a', dot }: { color?: string; dot?: string }) => <div className="relative mt-auto"><Logo size={52} color={color} dot={dot} /></div>

const POSTERS: Asset[] = [
  { name: 'Brand launch', w: 1080, h: 1350, art: <Fill bg="#b7a0fb" className="p-20"><Pill>Now open</Pill><div className="mt-12"><Title size={170}>WELCOME<br />TO ONE<br />CLUB</Title></div><At x={505} y={640}><Cluster scale={2.9} /></At><div className="mt-auto max-w-[480px]"><Sub>One community.<br />One goal.<br />One stronger version of yourself.</Sub></div><div className="mt-10"><Logo size={52} dot="#ffffff" /></div></Fill> },
  { name: 'Fitness community', w: 1080, h: 1350, art: <Fill bg="#ffbd59" className="p-20"><Title>YOUR<br />FITNESS.<br />YOUR<br />PEOPLE.</Title><At x={700} y={90}><Shape kind="bell" color="slate" size={300} rotate={14} /></At><div className="relative mt-16 grid w-[760px] grid-cols-4 gap-6">{['maya', 'priya', 'marcus', 'jo', 'nina', 'sam', 'lina', 'diego'].map((i) => <Avatar key={i} id={i} size={170} ring />)}</div><Sign /></Fill> },
  { name: 'Workout streak', w: 1080, h: 1350, art: <Fill bg="#ffe24a" className="p-20"><Title size={180}>SHOW UP.<br />STACK<br />DAYS.</Title><div className="relative mt-16 grid w-full grid-cols-7 gap-4">{Array.from({ length: 21 }, (_, i) => <span key={i} className="grid h-[112px] place-items-center rounded-full" style={{ background: i < 12 ? '#12121a' : '#ffffff99', color: '#ffe24a' }}>{i < 12 && <Flame size={52} />}</span>)}</div><p className="mt-12 text-[56px] font-extrabold">Day 12. Keep it going.</p><Sign dot="#12121a" /></Fill> },
  { name: 'Gym community', w: 1080, h: 1350, art: <Fill bg="#12121a" className="p-20"><Title size={185} color="#fff">STRONGER<br />TOGETHER.</Title><At x={90} y={560}><Shape kind="dumbbell" color="violet" size={640} rotate={-18} /></At><At x={690} y={520}><Shape kind="ring" color="orange" size={300} rotate={16} /></At><At x={640} y={860}><Shape kind="ball" color="pink" size={190} /></At><div className="mt-auto mb-10"><Sub color="#fff">Train with your gym, not beside it.</Sub></div><Logo size={52} color="#fff" dot="#ffe24a" /></Fill> },
  { name: 'App promotion', w: 1080, h: 1350, art: <Fill bg="#a9caff" className="items-center p-20 text-center"><Title size={136}>MORE THAN<br />A WORKOUT.</Title><div className="mt-8"><Sub>Train. Share. Compete.</Sub></div><At x={150} y={620}><div style={{ transform: 'rotate(-8deg) scale(1.3)', transformOrigin: 'top left' }}><Phone screen="dashboard" /></div></At><At x={590} y={520}><div style={{ transform: 'rotate(8deg) scale(1.3)', transformOrigin: 'top left' }}><Phone screen="feed" /></div></At><div className="absolute bottom-10 left-1/2 -translate-x-1/2 rounded-full bg-white px-12 py-5"><Logo size={46} /></div></Fill> },
  { name: 'Leaderboard', w: 1080, h: 1350, art: <Fill bg="#ffa8f5" className="p-20"><Title size={132}>YOUR NEXT<br />LEVEL STARTS<br />HERE.</Title><div className="mt-auto mb-16 grid grid-cols-3 items-end gap-6">{[['priya', 360, '2'], ['alex', 500, '1'], ['marcus', 290, '3']].map(([id, h, n]) => <div key={n as string} className="flex flex-col items-center gap-6"><Avatar id={id as string} size={210} ring /><div className="flex w-full justify-center rounded-t-[60px] pt-10 text-[120px] font-extrabold" style={{ height: h as number, background: n === '1' ? '#ffe24a' : '#ffffff' }}>{n}</div></div>)}</div><Logo size={52} dot="#ffffff" /></Fill> },
  { name: 'Investor', w: 1080, h: 1350, art: <Fill bg="#f5f5f3" className="p-20"><Logo size={60} /><div className="mt-14"><Title size={108}>The social fitness platform built around real gym communities.</Title></div><div className="relative mt-16 grid grid-cols-2 gap-6 text-[38px] font-extrabold">{[['#ffbd59', 'For members', 'Track, share and compete'], ['#a9caff', 'For trainers', 'Plans and progress'], ['#b7a0fb', 'For gyms', 'Community and engagement'], ['#ffa8f5', 'The loop', 'Friends bring people back']].map(([c, a, b]) => <div key={a} className="h-[220px] rounded-[48px] p-10" style={{ background: c }}>{a}<p className="mt-2 text-[28px] font-semibold">{b}</p></div>)}</div><At x={820} y={20}><Shape kind="ring" color="yellow" size={220} rotate={20} /></At></Fill> },
]

const SOCIAL: Asset[] = [
  { name: 'Instagram post · Join', w: 1080, h: 1080, art: <Fill bg="#b7a0fb" className="p-20"><Title size={170}>Join<br />the club.</Title><div className="mt-8"><Sub>Your workouts. Your people.<br />Your progress.</Sub></div><At x={470} y={420}><Cluster scale={2.9} /></At><Sign dot="#fff" /></Fill> },
  { name: 'Instagram post · Challenge', w: 1080, h: 1080, art: <Fill bg="#ffbd59" className="p-20"><Pill><Trophy size={32} />Weekly challenge</Pill><div className="mt-12"><Title size={220}>Show<br />Up 4.</Title></div><div className="mt-8"><Sub size={46}>Four training days.<br />Ends Sunday.</Sub></div><At x={660} y={520}><Shape kind="ring" color="violet" size={380} rotate={18} /></At><Sign /></Fill> },
  { name: 'Instagram story · Streak', w: 1080, h: 1920, art: <Fill bg="#12121a" className="items-center justify-center p-20 text-center"><At x={380} y={150}><Logo size={52} color="#fff" dot="#ffe24a" /></At><Shape kind="ring" color="orange" size={460} rotate={-12} /><p className="mt-10 text-[380px] font-extrabold leading-none text-lemon">12</p><Title size={120} color="#fff">day streak</Title><div className="mt-14"><Sub color="#fff">Show up. Stack days.</Sub></div></Fill> },
  { name: 'Instagram story · Check-in', w: 1080, h: 1920, art: <Fill bg="#a9caff" className="p-24"><Logo size={60} /><div className="mt-40"><Pill><MapPin size={32} />Northside Strength</Pill></div><div className="mt-12"><Title size={220}>I'm in.<br />You?</Title></div><At x={220} y={1010}><Cluster scale={3.4} /></At><div className="mt-auto"><Sub size={52}>Check in on ONE CLUB and train together.</Sub></div></Fill> },
  { name: 'LinkedIn launch', w: 1200, h: 627, art: <Fill bg="#e4dcfb" className="p-16"><Logo size={40} /><div className="mt-10"><Title size={74}>Introducing<br />ONE CLUB</Title></div><div className="mt-6 max-w-[560px]"><Sub size={28}>A social fitness platform built around real gym communities. Explore the demo.</Sub></div><At x={790} y={60}><div style={{ transform: 'rotate(7deg)' }}><Phone screen="dashboard" /></div></At><At x={640} y={380}><Shape kind="ring" color="orange" size={170} rotate={-14} /></At></Fill> },
  { name: 'App showcase', w: 1600, h: 900, art: <Fill bg="#ffe24a" className="p-16"><div className="flex items-center justify-between"><Logo size={48} dot="#12121a" /><p className="text-[44px] font-extrabold">Train. Share. Compete.</p></div><div className="absolute left-[120px] top-[200px] flex gap-[80px]">{(['dashboard', 'tracker', 'feed', 'board'] as const).map((s, i) => <div key={s} style={{ marginTop: i % 2 ? 70 : 0 }}><Phone screen={s} /></div>)}</div></Fill> },
  { name: 'Feature announcement', w: 1080, h: 1080, art: <Fill bg="#ffa8f5" className="p-20"><Pill>New</Pill><div className="mt-10"><Title size={130}>Rest timer,<br />sorted.</Title></div><div className="mt-8 max-w-[440px]"><Sub>Tick a set and the clock starts on its own.</Sub></div><At x={590} y={360}><div style={{ transform: 'scale(1.5) rotate(5deg)', transformOrigin: 'top left' }}><Phone screen="tracker" /></div></At><Sign dot="#fff" /></Fill> },
]

const STORE: Asset[] = ([['dashboard', 'Your day,\nat a glance.', '#b7a0fb'], ['tracker', 'Log every\nrep.', '#ffbd59'], ['feed', 'Train with\nyour people.', '#a9caff'], ['board', 'Climb the\nboard.', '#ffa8f5']] as [ScreenName, string, string][]).map(([screen, title, bg]) => ({
  name: `App store · ${screen}`, w: 1290, h: 2796,
  art: <Fill bg={bg} className="items-center pt-[190px] text-center"><Title size={170}><span className="whitespace-pre-line">{title}</span></Title><At x={169} y={680}><div style={{ transform: 'scale(3.4)', transformOrigin: 'top left' }}><Phone screen={screen} /></div></At><At x={60} y={2450}><Shape kind="ring" color="yellow" size={260} rotate={14} /></At><At x={1030} y={560}><Shape kind="ball" color="violet" size={200} /></At></Fill>,
}))

const center = (bg: string, children: ReactNode) => <Fill bg={bg} className="items-center justify-center gap-10">{children}</Fill>
const big = (color: string, dot: string) => <div className="flex items-center gap-10"><Mark size={240} color={color} dot={dot} /><Wordmark size={190} color={color} /></div>
const LOGOS: Asset[] = [
  { name: 'Wordmark', w: 1200, h: 800, art: center('#ffffff', <Wordmark size={270} />) },
  { name: 'Primary lockup', w: 1200, h: 800, art: center('#f5f5f3', big('#12121a', '#9a7cf5')) },
  { name: 'Icon only', w: 1200, h: 800, art: center('#e4dcfb', <Mark size={520} dot="#ffffff" />) },
  { name: 'Emblem', w: 1200, h: 800, art: center('#12121a', <Emblem size={660} />) },
  { name: 'App icon', w: 1024, h: 1024, art: <Fill bg="#b7a0fb" className="items-center justify-center"><Mark size={720} dot="#ffffff" /></Fill> },
  { name: 'App icon variants', w: 1200, h: 800, art: center('#f5f5f3', <div className="flex gap-16"><AppIcon size={300} /><AppIcon size={300} bg="#12121a" fg="#ffffff" dot="#ffe24a" /><AppIcon size={300} bg="#ffbd59" dot="#12121a" /></div>) },
  { name: 'Monochrome black', w: 1200, h: 800, art: center('#ffffff', big('#000000', '#000000')) },
  { name: 'Monochrome white', w: 1200, h: 800, art: center('#000000', big('#ffffff', '#ffffff')) },
]

const PALETTE = [['Ink', '#12121A'], ['Cloud', '#F5F5F3'], ['Lavender', '#B7A0FB'], ['Sun', '#FFBD59'], ['Sky', '#A9CAFF'], ['Rose', '#FFA8F5'], ['Lemon', '#FFE24A']]
const SETS = { Logos: LOGOS, Posters: POSTERS, 'Social media': SOCIAL, 'App store': STORE }

export default function Brand() {
  const [tab, setTab] = useState<keyof typeof SETS>('Logos')
  return (
    <div>
      <Head title="Brand kit" sub="One community. One goal. One stronger version of yourself."><Tabs label="Asset type" items={Object.keys(SETS) as (keyof typeof SETS)[]} value={tab} onChange={setTab} /></Head>
      {framed && <p className="mb-4 rounded-full bg-lemon px-4 py-2 text-sm font-bold">To download PNGs, open the ONE CLUB demo file in your browser.</p>}
      {tab === 'Logos' && (
        <div className="mb-5 flex flex-wrap gap-2">{PALETTE.map(([n, c]) => <div key={n} className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-4"><span className="size-9 rounded-full border border-line" style={{ background: c }} /><span className="text-xs font-bold leading-tight">{n}<br /><span className="font-medium text-mute">{c}</span></span></div>)}<span className="self-center text-sm font-bold">Type: Urbanist</span></div>
      )}
      <div key={tab} className={tab === 'App store' ? 'grid grid-cols-2 gap-x-4 lg:grid-cols-4' : 'gap-5 sm:columns-2 xl:columns-3'}>
        {SETS[tab].map((a) => <Frame key={a.name} {...a} />)}
      </div>
    </div>
  )
}
