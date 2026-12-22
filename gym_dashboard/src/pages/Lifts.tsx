import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, Check, Medal, Trophy, X } from 'lucide-react'
import { useState } from 'react'
import type { Leaderboard, LiftRequest, LiftReviewed } from '@shared/types.ts'
import { gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { ago, formatDay } from '../lib'
import { Avatar, Button, Card, Empty, ErrorBox, H2, Head, Loaded, LoadMore, Skeleton, Table, Tabs, Tag, Td, Th, Tr } from '../ui'

export const EXERCISES = [
  ['BENCH_PRESS', 'Bench press'], ['SQUAT', 'Squat'], ['DEADLIFT', 'Deadlift'], ['OVERHEAD_PRESS', 'Overhead press'], ['BARBELL_ROW', 'Barbell row'],
  ['INCLINE_BENCH_PRESS', 'Incline bench press'], ['FRONT_SQUAT', 'Front squat'], ['ROMANIAN_DEADLIFT', 'Romanian deadlift'], ['HIP_THRUST', 'Hip thrust'],
  ['LEG_PRESS', 'Leg press'], ['LAT_PULLDOWN', 'Lat pulldown'], ['BICEP_CURL', 'Bicep curl'],
] as const

export default function Lifts() {
  const gymId = useGymId()
  const { writable } = useWritable()
  const requests = usePages<LiftRequest>([...gymKey(gymId), 'lift-requests'], gymPath(gymId, '/lift-requests'))
  const [exercise, setExercise] = useState<string>('BENCH_PRESS')
  const [verified, setVerified] = useState<'all' | 'verified'>('all')
  const board = useQuery({
    queryKey: [...gymKey(gymId), 'leaderboard', exercise, verified],
    queryFn: ({ signal }) => request<Leaderboard>(gymPath(gymId, '/leaderboard'), { query: { exercise, verified: String(verified === 'verified') }, signal }),
  })
  const review = useWrite<{ r: LiftRequest; approve: boolean }, LiftReviewed>({
    run: ({ r, approve }) => request(gymPath(gymId, `/lift-requests/${r.liftId}/review`), { method: 'POST', body: { approve } }),
    refresh: [[...gymKey(gymId), 'lift-requests'], [...gymKey(gymId), 'leaderboard']],
    done: (_, { r, approve }) => (approve ? `${r.user.name ?? 'Their'} ${r.name} is verified` : 'Turned down'),
  })
  return (
    <>
      <Head title="Lifts" sub="Check members' best lifts and keep the gym leaderboard honest." />
      <section className="mb-8">
        <H2>Waiting for you to check</H2>
        {requests.error ? <ErrorBox error={requests.error} onRetry={requests.refetch} /> : requests.isPending ? <Skeleton rows={2} height={72} /> : requests.items.length === 0
          ? <Empty icon={BadgeCheck} tone="mint" title="Nothing to check" text="When a member asks you to verify a lift, it shows here. Verify only lifts you or a trainer saw." />
          : <ul className="grid gap-3 md:grid-cols-2">{requests.items.map((r) => {
              const busy = review.isPending && review.variables?.r.liftId === r.liftId
              return (
                <Card key={r.liftId} className="flex flex-wrap items-center gap-3">
                  <Avatar name={r.user.name} url={r.user.avatarUrl} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold">{r.user.name ?? 'Unnamed'}</p>
                    <p className="text-sm"><b className="tabular">{r.weightKg} kg × {r.reps}</b> {r.name} · {formatDay(r.performedOn)}</p>
                    {r.requestedAt && <p className="text-xs text-mute">Asked {ago(r.requestedAt).toLowerCase()}</p>}
                  </div>
                  <Button variant="light" sm icon={X} disabled={!writable || busy} onClick={() => review.mutate({ r, approve: false })}>Turn down</Button>
                  <Button sm icon={Check} disabled={!writable || busy} busy={busy && review.variables?.approve} onClick={() => review.mutate({ r, approve: true })}>Verify</Button>
                </Card>
              )
            })}</ul>}
        <LoadMore list={requests} />
      </section>
      <section>
        <H2 action={<Tabs label="Which lifts" items={[['all', 'All'], ['verified', 'Verified only']] as const} value={verified} onChange={setVerified} />}>Leaderboard</H2>
        <div className="mb-3"><Tabs label="Exercise" items={EXERCISES} value={exercise} onChange={setExercise} /></div>
        <Loaded query={board} rows={5} height={52}>{(b) => b.items.length === 0
          ? <Empty icon={Trophy} tone="lemon" title={`No ${b.name.toLowerCase()} yet`} text="Lifts that members log in the app show here." />
          : <Table label={`${b.name} leaderboard`}>
              <thead><tr><Th>Rank</Th><Th>Member</Th><Th className="text-right">Best</Th><Th>On</Th><Th /></tr></thead>
              <tbody>{b.items.map((e) => (
                <Tr key={e.userId}>
                  <Td className="tabular font-extrabold">{e.rank <= 3 ? <span className="inline-flex items-center gap-1"><Medal size={16} className={e.rank === 1 ? 'text-amber-500' : e.rank === 2 ? 'text-slate-400' : 'text-orange-700'} />{e.rank}</span> : e.rank}</Td>
                  <Td><span className="flex items-center gap-3 font-bold"><Avatar name={e.name} url={e.avatarUrl} size={32} />{e.name ?? e.username ?? 'Unnamed'}</span></Td>
                  <Td className="tabular text-right font-extrabold">{e.weightKg} kg × {e.reps}</Td>
                  <Td>{formatDay(e.performedOn)}</Td>
                  <Td>{e.verified && <Tag tone="mint"><BadgeCheck size={12} />Verified</Tag>}</Td>
                </Tr>
              ))}</tbody>
            </Table>}
        </Loaded>
      </section>
    </>
  )
}
