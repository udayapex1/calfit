import { Check, UserPlus, X } from 'lucide-react'
import type { JoinDecision, JoinRequest } from '@shared/types.ts'
import { gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGym, useGymId, useWritable } from '../gym'
import { ago } from '../lib'
import { Avatar, Button, Card, Empty, ErrorBox, Head, LoadMore, Skeleton } from '../ui'

export default function Requests() {
  const gymId = useGymId()
  const gym = useGym()
  const { writable } = useWritable()
  const list = usePages<JoinRequest>([...gymKey(gymId), 'join-requests'], gymPath(gymId, '/join-requests'))
  const decide = useWrite<{ r: JoinRequest; approve: boolean }, JoinDecision>({
    run: ({ r, approve }) => request(gymPath(gymId, `/join-requests/${r.memberId}/${approve ? 'approve' : 'reject'}`), { method: 'POST' }),
    refresh: [gymKey(gymId)],
    done: (_, { r, approve }) => `${r.user.name ?? 'They'} ${approve ? 'joined your gym' : 'was turned down'}`,
  })
  return (
    <>
      <Head title="Join requests" sub={<>People who asked to join with your gym code{gym.data?.code && <> <b className="tabular text-ink">{gym.data.code}</b></>}.</>} />
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={3} height={72} /> : list.items.length === 0
        ? <Empty icon={UserPlus} title="No one is waiting" text="Share your gym code from Gym settings. New requests show here." />
        : <ul className="space-y-2">{list.items.map((r) => {
            const busy = decide.isPending && decide.variables?.r.memberId === r.memberId
            return (
              <Card key={r.memberId} className="flex flex-wrap items-center gap-4 !py-4">
                <Avatar name={r.user.name} url={r.user.avatarUrl} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold">{r.user.name ?? 'Unnamed'}</p>
                  <p className="text-sm text-mute">{[r.user.username && `@${r.user.username}`, r.user.phoneMasked, `asked ${ago(r.requestedAt).toLowerCase()}`, r.whatsappConsent && 'allows WhatsApp reminders'].filter(Boolean).join(' · ')}</p>
                </div>
                <Button variant="light" sm icon={X} disabled={!writable || busy} onClick={() => decide.mutate({ r, approve: false })}>Turn down</Button>
                <Button sm icon={Check} busy={busy && decide.variables?.approve} disabled={!writable || busy} onClick={() => decide.mutate({ r, approve: true })}>Let in</Button>
              </Card>
            )
          })}</ul>}
      <LoadMore list={list} />
    </>
  )
}
