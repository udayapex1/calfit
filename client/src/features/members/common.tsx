import { Search } from 'lucide-react-native'
import { useEffect, useState } from 'react'

import { useMembers } from '@/api/members'
import type { Member, MemberStatus } from '@/api/types'
import { Field } from '@/components/Form'
import { ErrorState, Loading } from '@/components/States'
import { Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Avatar, Button, Row, Tag } from '@/components/ui'
import { formatPhone } from '@/lib/format'
import { useGymId } from '@/state/current'
import { color, type Tone } from '@/theme'

export const MEMBER_STATUS: Record<MemberStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Active', tone: 'mint' }, INVITED: { label: 'Invited', tone: 'lemon' }, PENDING: { label: 'Waiting', tone: 'sun' }, REMOVED: { label: 'Removed', tone: 'app' }, REJECTED: { label: 'Declined', tone: 'app' },
}
export const phoneOf = (m: Pick<Member, 'phone' | 'phoneMasked'>) => (m.phone ? formatPhone(m.phone) : m.phoneMasked)

export function useDebounced(value: string, ms = 350) {
  const [settled, set] = useState(value)
  useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t) }, [value, ms])
  return settled
}
export const SearchField = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <Field label="Search" value={value} onChangeText={onChange} placeholder="Name or phone number" maxLength={60} autoCorrect={false} returnKeyType="search" right={<Search size={20} color={color.mute} />} />
)
export const MemberRow = ({ member: m, onPress, disabled }: { member: Member; onPress: () => void; disabled?: boolean }) => (
  <Row left={<Avatar name={m.name} url={m.avatarUrl} />} title={m.name ?? 'Member'} sub={phoneOf(m)} disabled={disabled} right={m.status === 'ACTIVE' ? undefined : <Tag {...MEMBER_STATUS[m.status]} />} onPress={onPress} />
)

/** Pick one active member by name or phone. */
export function MemberPicker({ open, onClose, title, onPick, busy, exclude }: { open: boolean; onClose: () => void; title: string; onPick: (m: Member) => void; busy?: boolean; exclude?: ReadonlySet<string> }) {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const list = useMembers(useGymId(), { status: 'ACTIVE', q: q || undefined })
  const items = list.items.filter((m) => !exclude?.has(m.memberId))
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <SearchField value={text} onChange={setText} />
      {list.isPending ? <Loading /> : list.error && !items.length ? <ErrorState error={list.error} onRetry={list.refetch} />
        : items.length ? items.map((m) => <MemberRow key={m.memberId} member={m} disabled={busy} onPress={() => onPick(m)} />)
          : <Text center c={color.mute}>{q ? `Nobody matches "${q}".` : 'No active members to choose from.'}</Text>}
      {list.hasNextPage && <Button small variant="light" label="Show more" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />}
    </Sheet>
  )
}
