import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { CHALLENGES, NOTIFS, POSTS, PRS, type Post } from './data'

export interface SetRow { kg: number; reps: number; done: boolean }
export interface Active { title: string; startedAt: number; restEnds: number; moves: { name: string; sets: SetRow[] }[] }
export interface Log { id: string; title: string; date: string; mins: number; volume: number; sets: number; prs: number }

const initial = {
  profile: { name: 'Alex Morgan', bio: 'Chasing a 100 kg bench. Push, pull, legs, repeat.', gym: 'Northside Strength', goal: 'Bench 100 kg' },
  following: ['priya', 'maya', 'marcus', 'jo', 'sam'] as string[],
  posts: POSTS as Post[],
  notifs: NOTIFS,
  chats: {
    maya: [{ me: false, text: 'New Push Day is in your plan. Keep the last bench set at two reps in reserve.' }],
    priya: [{ me: false, text: 'Squat session on Friday?' }],
    marcus: [{ me: false, text: 'Nice bench last week.' }, { me: true, text: 'Thanks. 82.5 is next.' }],
  } as Record<string, { me: boolean; text: string }[]>,
  joined: ['c1', 'c3'] as string[],
  challenges: CHALLENGES,
  booked: ['s1'] as string[],
  checkedIn: '' as string,
  stats: { streak: 12, month: 24, volume: 48250, calories: 2840, followers: 132, consistency: 87 },
  week: [3600, 900, 3100, 800, 3900, 1200, 0],
  trainedToday: false,
  prs: PRS as Record<string, number>,
  history: [
    { id: 'h1', title: 'Leg Day', date: 'Fri 11 Dec', mins: 62, volume: 3900, sets: 13, prs: 0 },
    { id: 'h2', title: 'Pull Day', date: 'Wed 9 Dec', mins: 57, volume: 3100, sets: 13, prs: 1 },
    { id: 'h3', title: 'Push Day', date: 'Mon 7 Dec', mins: 54, volume: 3600, sets: 16, prs: 0 },
  ] as Log[],
  active: null as Active | null,
  plans: { priya: 'Push Day', diego: 'Pull Day', alex: 'Push Day', marcus: 'Leg Day' } as Record<string, string>,
  settings: { units: 'kg' as 'kg' | 'lb', push: true, email: false, publicProfile: true, leaderboard: true },
}
export type State = typeof initial

const KEY = 'oneclub-demo-v1'
const load = (): State => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...initial, ...JSON.parse(raw) } : initial
  } catch { return initial }
}

interface Store {
  s: State
  set: (fn: (s: State) => Partial<State>) => void
  toast: (text: string) => void
  toasts: { id: number; text: string }[]
  reset: () => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(load)
  const [toasts, setToasts] = useState<Store['toasts']>([])
  const next = useRef(1)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode or sandbox: keep in memory */ } }, [s])
  const set = useCallback<Store['set']>((fn) => setS((cur) => ({ ...cur, ...fn(cur) })), [])
  const toast = useCallback((text: string) => {
    const id = next.current++
    setToasts((t) => [...t.slice(-2), { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])
  const reset = useCallback(() => { setS(initial); toast('Demo data reset') }, [toast])
  return <Ctx.Provider value={{ s, set, toast, toasts, reset }}>{children}</Ctx.Provider>
}

// shared actions
export function useActions() {
  const { s, set, toast } = useStore()
  return {
    follow(id: string, name: string) {
      const on = s.following.includes(id)
      set((c) => ({ following: on ? c.following.filter((x) => x !== id) : [...c.following, id] }))
      toast(on ? `Unfollowed ${name}` : `Following ${name}`)
    },
    like(id: string) {
      set((c) => ({ posts: c.posts.map((p) => (p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p)) }))
    },
    comment(id: string, text: string) {
      set((c) => ({ posts: c.posts.map((p) => (p.id === id ? { ...p, comments: [...p.comments, { by: 'alex', text }] } : p)) }))
    },
    post(p: Omit<Post, 'id' | 'by' | 'ago' | 'likes' | 'liked' | 'comments'>) {
      set((c) => ({ posts: [{ ...p, id: 'u' + Date.now(), by: 'alex', ago: 'Just now', likes: 0, liked: false, comments: [] }, ...c.posts] }))
      toast('Posted to the community feed')
    },
    checkIn(gym: string) {
      if (s.checkedIn) return toast('Already checked in today')
      set(() => ({ checkedIn: gym }))
      toast(`Checked in at ${gym}`)
    },
    book(id: string, title: string) {
      const on = s.booked.includes(id)
      set((c) => ({ booked: on ? c.booked.filter((x) => x !== id) : [...c.booked, id] }))
      toast(on ? `Cancelled ${title}` : `Booked ${title}`)
    },
    join(id: string, title: string) {
      const on = s.joined.includes(id)
      set((c) => ({ joined: on ? c.joined.filter((x) => x !== id) : [...c.joined, id] }))
      toast(on ? `Left ${title}` : `Joined ${title}`)
    },
    start(title: string, moves: [string, number, number, number][]) {
      set(() => ({ active: { title, startedAt: Date.now(), restEnds: 0, moves: moves.map(([name, n, reps, kg]) => ({ name, sets: Array.from({ length: n }, () => ({ kg, reps, done: false })) })) } }))
    },
  }
}
