import { BadgeCheck, CircleDashed, CircleX, Clock } from 'lucide-react-native'

import type { LiftStatus } from '@/api/types'
import { Tag } from '@/components/ui'
import { STATUS_TEXT } from '@/lib/workout'

const LOOK = { SELF_REPORTED: { icon: CircleDashed, tone: 'app' }, PENDING: { icon: Clock, tone: 'lemon' }, VERIFIED: { icon: BadgeCheck, tone: 'mint' }, REJECTED: { icon: CircleX, tone: 'danger' } } as const
/** Says who stands behind a lift: the person alone, or their gym. */
export const LiftTag = ({ status }: { status: LiftStatus }) => <Tag icon={LOOK[status].icon} tone={LOOK[status].tone} label={STATUS_TEXT[status]} />
