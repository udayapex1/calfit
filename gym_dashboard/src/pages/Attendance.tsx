import { CalendarCheck, ChevronLeft, ChevronRight, Download, QrCode, UserCheck } from 'lucide-react'
import { useState } from 'react'
import type { Attendance as AttendanceDay, AttendanceEntry, CheckInResult, Member, VoidResult } from '@shared/types.ts'
import { gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { addDays, formatDay, formatTime, saveCsv, todayIST } from '../lib'
import { MemberPicker } from '../pickers'
import { Avatar, Button, Empty, ErrorBox, Head, IconButton, LoadMore, Modal, ReasonModal, Skeleton, Table, Tag, Td, Th, Tr } from '../ui'

export default function Attendance() {
  const gymId = useGymId()
  const { writable } = useWritable()
  const today = todayIST()
  const [date, setDate] = useState(today)
  const [marking, setMarking] = useState(false)
  const [voiding, setVoiding] = useState<AttendanceEntry | null>(null)
  const list = usePages<AttendanceEntry, AttendanceDay>([...gymKey(gymId), 'attendance'], gymPath(gymId, '/check-ins'), { date })
  const refresh = [[...gymKey(gymId), 'attendance'], [...gymKey(gymId), 'dashboard']]
  const cancel = useWrite<{ checkInId: string; reason: string }, VoidResult>({
    run: ({ checkInId, reason }) => request(gymPath(gymId, `/check-ins/${checkInId}/void`), { method: 'POST', body: { reason } }),
    refresh, done: 'Check-in cancelled', onDone: () => setVoiding(null),
  })
  const counted = list.items.filter((e) => !e.voided).length
  return (
    <>
      <Head title="Attendance" sub="Who came in, by day.">
        <Button variant="light" icon={QrCode} onClick={() => window.open('#/qr', '_blank', 'noopener')}>Open check-in screen</Button>
        <Button icon={UserCheck} disabled={!writable} onClick={() => setMarking(true)}>Mark present</Button>
      </Head>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <IconButton icon={ChevronLeft} label="Day before" onClick={() => setDate(addDays(date, -1))} />
        <input type="date" aria-label="Day" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className="min-h-10 rounded-full border border-line bg-white px-4 font-bold" />
        <IconButton icon={ChevronRight} label="Day after" disabled={date >= today} className="disabled:opacity-40" onClick={() => setDate(addDays(date, 1))} />
        {date !== today && <Button variant="ghost" sm onClick={() => setDate(today)}>Today</Button>}
        <span className="flex-1" />
        {!list.isPending && <Tag tone="lav">{counted} {list.hasNextPage ? '+' : ''} came in</Tag>}
        <Button variant="light" sm icon={Download} disabled={!list.items.length} onClick={() => saveCsv(`attendance-${date}.csv`, ['Name', 'Username', 'Time', 'How', 'Cancelled', 'Reason'],
          list.items.map((e) => [e.name, e.username, formatTime(e.checkedInAt), e.source === 'QR' ? 'QR' : 'Marked by staff', e.voided ? 'Yes' : '', e.voidReason]))}>Export</Button>
      </div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={5} height={56} /> : list.items.length === 0
        ? <Empty icon={CalendarCheck} title={`No check-ins ${date === today ? 'yet today' : `on ${formatDay(date)}`}`} text="Members check in by scanning the QR code on your check-in screen." />
        : <Table label="Check-ins">
            <thead><tr><Th>Member</Th><Th>Time</Th><Th>How</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>{list.items.map((e) => (
              <Tr key={e.checkInId}>
                <Td>{e.memberId ? <a href={`#/members/${e.memberId}`} className="flex items-center gap-3 font-bold"><Avatar name={e.name} url={e.avatarUrl} size={32} />{e.name ?? 'Unnamed'}</a> : <span className="flex items-center gap-3 font-bold"><Avatar name={e.name} url={e.avatarUrl} size={32} />{e.name ?? 'Unnamed'}</span>}</Td>
                <Td className="tabular">{formatTime(e.checkedInAt)}</Td>
                <Td>{e.source === 'QR' ? `QR${e.distanceM !== null ? ` · ${e.distanceM} m away` : ''}` : 'Marked by staff'}</Td>
                <Td>{e.voided ? <span title={e.voidReason ?? ''}><Tag>Cancelled</Tag></span> : <Tag tone="mint">Counted</Tag>}</Td>
                <Td className="text-right">{!e.voided && writable && <Button variant="ghost" sm onClick={() => setVoiding(e)}>Cancel</Button>}</Td>
              </Tr>
            ))}</tbody>
          </Table>}
      <LoadMore list={list} />
      <MarkPresent open={marking} onClose={() => setMarking(false)} onDone={() => setDate(today)} />
      <ReasonModal open={!!voiding} onClose={() => setVoiding(null)} title={`Cancel ${voiding?.name ?? 'this'} check-in?`} action="Cancel check-in" busy={cancel.isPending}
        text="Use it for a check-in by mistake. It stops counting for attendance and the member's streak." onConfirm={(reason) => voiding && cancel.mutate({ checkInId: voiding.checkInId, reason })} />
    </>
  )
}

function MarkPresent({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const gymId = useGymId()
  const [member, setMember] = useState<Member | null>(null)
  const mark = useWrite<Member, CheckInResult>({
    run: (m) => request(gymPath(gymId, `/members/${m.memberId}/check-ins`), { method: 'POST' }),
    refresh: [[...gymKey(gymId), 'attendance'], [...gymKey(gymId), 'dashboard']],
    done: (_, m) => `${m.name ?? 'Member'} marked present`, onDone: () => { setMember(null); onDone() },
  })
  return (
    <Modal open={open} onClose={onClose} title="Mark present today">
      <p className="mb-3 text-mute">For a member who forgot their phone. It counts for today and their streak.</p>
      <MemberPicker value={member} onPick={setMember} />
      <div className="mt-4 flex justify-end gap-2"><Button variant="light" onClick={onClose}>Close</Button><Button busy={mark.isPending} disabled={!member} onClick={() => member && mark.mutate(member)}>Mark present</Button></div>
    </Modal>
  )
}
