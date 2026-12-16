import { useLocalSearchParams } from 'expo-router'

import { useImport } from '@/api/members'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Split, Stat } from '@/components/ui'
import { ImportRows } from '@/features/members/ImportRows'
import { ago } from '@/lib/dates'
import { useGymId } from '@/state/current'

export default function ImportDetail() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const query = useImport(useGymId(), id)
  return (
    <Screen back title={query.data?.fileName ?? 'Import'} sub={query.data && ago(query.data.createdAt)} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Loaded query={query}>
        {(r) => <>
          <Split><Stat narrow tone="mint" value={String(r.counts.created)} label="Imported" /><Stat narrow value={String(r.counts.skipped)} label="Skipped" /><Stat narrow tone={r.counts.failed ? 'danger' : 'white'} value={String(r.counts.failed)} label="Failed" /></Split>
          <ImportRows rows={r.rows} />
        </>}
      </Loaded>
    </Screen>
  )
}
