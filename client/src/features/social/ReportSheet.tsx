import { useState } from 'react'

import { useReport, type Report } from '@/api/social'
import { Chips, Field } from '@/components/Form'
import { Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button } from '@/components/ui'
import { REPORT_REASONS } from '@/lib/social'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export function ReportSheet({ open, onClose, about, id }: { open: boolean; onClose: () => void; about: 'people' | 'posts' | 'comments'; id: string }) {
  const [reason, setReason] = useState<Report['reason']>('SPAM')
  const [details, setDetails] = useState('')
  const report = useReport(() => { onClose(); setDetails(''); toast('Thank you. We will look at it.') })
  return (
    <Sheet open={open} onClose={onClose} title={`Report this ${{ people: 'person', posts: 'post', comments: 'comment' }[about]}`}>
      <Text c={color.mute}>Your report goes to CALFIT. The other person is not told who sent it.</Text>
      <Chips wrap label="Reason" value={reason} onChange={setReason} options={REPORT_REASONS} />
      <Field label="Anything to add" value={details} onChangeText={setDetails} maxLength={500} multiline />
      <Button label="Send report" busy={report.isPending} onPress={() => report.mutate({ about, id, body: { reason, ...(details.trim() ? { details: details.trim() } : {}) } })} />
    </Sheet>
  )
}
