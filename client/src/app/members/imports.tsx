import { router } from 'expo-router'
import { FileText } from 'lucide-react-native'

import { useImports } from '@/api/members'
import { ListScreen } from '@/components/Screen'
import { Row, RowIcon, Tag } from '@/components/ui'
import { ago } from '@/lib/dates'
import { useGymId } from '@/state/current'

export default function Imports() {
  const list = useImports(useGymId())
  return (
    <ListScreen
      back title="Import history" list={list} keyOf={(i) => i.importId} empty={{ icon: FileText, title: 'No imports yet' }}
      row={(i) => <Row left={<RowIcon icon={FileText} />} title={i.fileName} sub={`${i.importedRows} of ${i.totalRows} imported · ${ago(i.createdAt)}`} right={i.status === 'COMPLETED' ? undefined : <Tag tone={i.status === 'FAILED' ? 'danger' : 'sun'} label={i.status === 'FAILED' ? 'Stopped' : 'Running'} />} onPress={() => router.push({ pathname: '/members/import-detail', params: { id: i.importId } })} />}
    />
  )
}
