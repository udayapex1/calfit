import { BarChart3, Check, Dumbbell, Heart, House, MessageCircle, Trophy, User } from 'lucide-react'
import type { ReactNode } from 'react'
import { Avatar, Cluster, PostArt } from './art'

export type ScreenName = 'dashboard' | 'tracker' | 'feed' | 'board'

const Row = ({ children, className = 'bg-white' }: { children: ReactNode; className?: string }) => <div className={`flex items-center gap-2 rounded-2xl p-2.5 ${className}`}>{children}</div>
const Title = ({ a, b }: { a: string; b: string }) => <div><p className="text-[19px] font-extrabold leading-tight">{a}</p><p className="text-[11px] text-mute">{b}</p></div>

const SCREENS: Record<ScreenName, ReactNode> = {
  dashboard: <>
    <div className="flex items-center gap-2"><Avatar id="alex" size={36} /><Title a="Hello, Alex" b="Today 13 Dec" /></div>
    <div className="relative h-28 overflow-hidden rounded-3xl bg-lav p-3"><p className="text-[21px] font-extrabold leading-none">Daily<br />challenge</p><p className="mt-1 text-[10px]">Finish your plan by 21:00</p><div className="absolute -right-3 -top-1"><Cluster scale={0.6} /></div></div>
    <div className="grid grid-cols-7 gap-1">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i} className={`rounded-full border py-1.5 text-center text-[10px] ${i === 0 ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{d}<br /><b>{13 + i}</b></div>)}</div>
    <div className="grid grid-cols-2 gap-2"><div className="h-36 rounded-3xl bg-sun p-3"><p className="text-lg font-bold">Push Day</p><p className="text-[11px]">55 min<br />5 exercises</p></div><div className="flex flex-col gap-2"><div className="flex-1 rounded-3xl bg-sky p-3"><p className="font-bold">Yoga</p><p className="text-[11px]">18:00</p></div><div className="rounded-3xl bg-rose p-3 text-[11px] font-bold">Check in</div></div></div>
    <Row className="bg-lemon"><b className="text-xl">12</b><span className="text-[11px]">day streak</span></Row>
  </>,
  tracker: <>
    <Title a="Push Day" b="Exercise 1 of 5" />
    <div className="rounded-3xl bg-ink p-3 text-white"><div className="flex justify-between text-[11px]"><span>Time<br /><b className="text-xl">24:18</b></span><span className="text-right">Volume<br /><b className="text-xl">2,240 kg</b></span></div></div>
    <div className="rounded-3xl bg-white p-3"><p className="mb-1 font-extrabold">Bench Press</p>{[1, 2, 3, 4].map((n) => <div key={n} className={`mt-1 flex items-center justify-between rounded-xl px-2 py-1.5 text-[12px] ${n < 3 ? 'bg-mint' : 'bg-app'}`}><b>Set {n}</b><span>70 kg × 8</span><span className={`grid size-5 place-items-center rounded-md ${n < 3 ? 'bg-ink text-white' : 'border border-line'}`}>{n < 3 && <Check size={12} />}</span></div>)}</div>
    <Row className="bg-sun"><b className="text-lg">Rest 01:12</b></Row>
    <Row><span className="text-[12px] font-bold">Incline Dumbbell Press</span><span className="ml-auto text-[11px] text-mute">3 × 10</span></Row>
  </>,
  feed: <>
    <Title a="Community" b="Northside Strength" />
    <div className="rounded-3xl bg-white p-2.5"><Row className="!p-0"><Avatar id="priya" size={30} /><span className="text-[12px] font-bold">Priya Nair</span></Row><p className="my-1.5 text-[11px]">First bodyweight squat for reps.</p><div className="h-28 overflow-hidden rounded-2xl [&>div]:h-28 [&>div]:origin-center [&_svg]:scale-75"><PostArt n={0} /></div><div className="mt-1.5 flex gap-3 text-[11px] font-bold"><span className="flex items-center gap-1"><Heart size={13} />64</span><span className="flex items-center gap-1"><MessageCircle size={13} />2</span></div></div>
    <div className="rounded-3xl bg-white p-2.5"><Row className="!p-0"><Avatar id="nina" size={30} /><span className="text-[12px] font-bold">Nina Petrova</span></Row><Row className="mt-2 bg-lemon"><Trophy size={15} /><b className="text-[12px]">21-day streak</b></Row></div>
  </>,
  board: <>
    <Title a="Leaderboard" b="Weekly · My gym" />
    <div className="grid grid-cols-3 items-end gap-1.5 rounded-3xl bg-lav px-2 pt-3">{[['marcus', 'h-14 bg-white', '76'], ['maya', 'h-24 bg-lemon', '83'], ['priya', 'h-10 bg-white', '75']].map(([id, c, v]) => <div key={id} className="flex flex-col items-center gap-1"><Avatar id={id} size={38} ring /><div className={`w-full rounded-t-2xl pt-1.5 text-center text-lg font-extrabold ${c}`}>{v}</div></div>)}</div>
    {[['alex', 'You', '76'], ['diego', 'Diego Alvarez', '71'], ['sam', 'Sam Carter', '70']].map(([id, n, v], i) => <Row key={id} className={i === 0 ? 'bg-ink text-white' : 'bg-white'}><b className="w-4 text-[12px]">{i + 4}</b><Avatar id={id} size={28} /><span className="flex-1 text-[12px] font-bold">{n}</span><b>{v}</b></Row>)}
  </>,
}

/** Static app screen inside a phone frame, 280 x 580. Used by the landing page and store art. */
export function Phone({ screen }: { screen: ScreenName }) {
  const active = { dashboard: 0, tracker: 1, feed: 0, board: 2 }[screen]
  return (
    <div role="img" aria-label={`ONE CLUB ${screen} screen`} className="relative h-[580px] w-[280px] shrink-0 rounded-[46px] bg-ink p-[9px] text-left text-ink shadow-2xl">
      <div className="absolute left-1/2 top-[17px] z-10 h-6 w-20 -translate-x-1/2 rounded-full bg-ink" />
      <div className="flex h-full flex-col gap-2.5 overflow-hidden rounded-[38px] bg-app px-3 pt-12">
        {SCREENS[screen]}
        <div className="mb-2 mt-auto flex shrink-0 justify-between rounded-full bg-ink p-1.5">
          {[House, Dumbbell, BarChart3, User].map((I, i) => <span key={i} className={`grid size-10 place-items-center rounded-full ${i === active ? 'bg-white text-ink' : 'text-white'}`}><I size={17} /></span>)}
        </div>
      </div>
    </div>
  )
}
