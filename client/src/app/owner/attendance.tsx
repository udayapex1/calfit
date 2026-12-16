import { CalendarCheck, ScanLine, Undo2, UserCheck, UserRoundCheck } from 'lucide-react-native'
import { useState } from 'react'

import { useAttendance, useMarkPresent, useVoidCheckIn } from '@/api/check-ins'
import type { AttendanceEntry } from '@/api/types'
import { DateField } from '@/components/DateField'
import { ListScreen } from '@/components/Screen'
import { ReasonSheet } from '@/components/Sheet'
import { IconButton, Row, RowIcon, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { MemberPicker } from '@/features/members/common'
import { addDays, formatTime, relativeDay, todayIST } from '@/lib/dates'
import { plural } from '@/lib/format'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'

export default function AttendanceScreen() {
  const gymId = useGymId()
  const { canWrite } = useAccess()
  const today = todayIST()
  const [date, setDate] = useState(today)
  const [picking, setPicking] = useState(false)
  const [voiding, setVoiding] = useState<AttendanceEntry | null>(null)
  const list = useAttendance(gymId, date)
  const present = useMarkPresent(gymId, (r) => { setPicking(false); setDate(todayIST()); toast(`Marked present. ${plural(r.streak.currentStreak, 'day')} streak.`) })
  const cancel = useVoidCheckIn(gymId, () => { setVoiding(null); toast('Check-in cancelled') })
  const valid = list.items.filter((c) => !c.voided).length
  // The API allows today and the 7 days before.
  const canVoid = canWrite && date >= addDays(today, -7)
  return <>
    <ListScreen
      title="Check-ins" sub={list.first ? `${relativeDay(date)}: ${valid}${list.hasNextPage ? '+' : ''} present` : relativeDay(date)}
      list={list} keyOf={(c) => c.checkInId}
      top={<>
        <AccessBanner />
        <WriteButton label="Mark someone present" icon={UserRoundCheck} onPress={() => setPicking(true)} />
        <DateField label="Day" value={date} min={addDays(today, -90)} max={today} onChange={(d) => setDate(d ?? today)} />
      </>}
      empty={{ icon: CalendarCheck, title: 'No check-ins', text: date === today ? 'Nobody has checked in yet today.' : 'Nobody checked in on this day.' }}
      row={(c) => (
        <Row
          left={<RowIcon icon={c.source === 'QR' ? ScanLine : UserCheck} tone={c.voided ? 'app' : 'mint'} />} title={c.name ?? 'Member'}
          sub={[`${formatTime(c.checkedInAt)} · ${c.source === 'QR' ? `QR${c.distanceM !== null ? `, ${c.distanceM} m away` : ''}` : 'Marked by you'}`, c.voidReason && `Reason: ${c.voidReason}`].filter(Boolean).join('\n')}
          right={c.voided ? <Tag tone="danger" label="Cancelled" /> : canVoid ? <IconButton icon={Undo2} size={42} tone="soft" label={`Cancel the check-in of ${c.name}`} onPress={() => setVoiding(c)} /> : undefined}
        />
      )}
    />
    <MemberPicker open={picking} onClose={() => setPicking(false)} title="Who is here?" busy={present.isPending} exclude={date === today ? new Set(list.items.flatMap((c) => (!c.voided && c.memberId ? [c.memberId] : []))) : undefined} onPick={(m) => present.mutate(m.memberId)} />
    <ReasonSheet key={voiding?.checkInId} open={!!voiding} onClose={() => setVoiding(null)} title="Cancel this check-in?" text={`The streak of ${voiding?.name ?? 'this member'} is worked out again, and a badge can be lost. This cannot be undone.`} action="Cancel check-in" busy={cancel.isPending} onConfirm={(reason) => voiding && cancel.mutate({ checkInId: voiding.checkInId, reason })} />
  </>
}
