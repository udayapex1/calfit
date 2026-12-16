import { router } from 'expo-router'
import { Download, FileCheck2, FileUp, History } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { errorText, hasCode, NetworkError } from '@/api/errors'
import { fetchImportTemplate, usePreviewImport, useRunImport } from '@/api/members'
import { useWrite } from '@/api/query'
import type { ImportPreview, ImportResult } from '@/api/types'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Split, Stat } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { pickCsv, shareTemplate, type CsvFile } from '@/features/members/csv'
import { ImportRows } from '@/features/members/ImportRows'
import { plural } from '@/lib/format'
import { useGymId } from '@/state/current'
import { color } from '@/theme'

export default function ImportMembers() {
  const gymId = useGymId()
  const [file, setFile] = useState<CsvFile | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [problem, setProblem] = useState<string>()
  const check = usePreviewImport(gymId, { onDone: (p) => setPreview(p), onFail: (e) => { setProblem(errorText(e)); return true } })
  const run = useRunImport(gymId, {
    onDone: (r) => setResult(r),
    onFail: (e) => {
      const unsure = e instanceof NetworkError || hasCode(e, 'INTERNAL_SERVER_ERROR')
      setProblem(unsure ? 'The import stopped or the answer got lost. Rows imported before that are kept. Look at the import history, then check the file again: people already added are skipped.' : errorText(e))
      setPreview(null)
      return true
    },
  })
  const template = useWrite({ run: async () => shareTemplate(await fetchImportTemplate(gymId)) })
  const choose = async () => {
    const picked = await pickCsv().catch(() => ({ problem: 'The file could not be opened.' }))
    if (!picked) return
    setPreview(null); setProblem(undefined)
    if ('problem' in picked) { setFile(null); return setProblem(picked.problem) }
    setFile(picked)
    check.mutate(picked.toForm)
  }

  if (result) {
    return (
      <Screen title="Import finished" sub={result.fileName} footer={<Button label="See members" onPress={() => router.dismissTo('/owner/members')} />}>
        <Split><Stat narrow tone="mint" value={String(result.counts.created)} label="Imported" /><Stat narrow value={String(result.counts.skipped)} label="Skipped" /><Stat narrow tone={result.counts.failed ? 'danger' : 'white'} value={String(result.counts.failed)} label="Failed" /></Split>
        <Card tone="sky"><Text v="label">Tell your members</Text><Text v="small">No SMS is sent. They become active when they sign in to CALFIT with the number from your list.</Text></Card>
        <ImportRows rows={result.rows} />
      </Screen>
    )
  }
  const valid = preview?.counts.valid ?? 0
  return (
    <Screen
      back title="Import members" sub="From a CSV file, up to 1,000 people at once." right={<IconButton icon={History} label="Import history" onPress={() => router.push('/members/imports')} />}
      footer={preview && file && valid > 0 ? <><WriteButton label={`Import ${plural(valid, 'person', 'people')}`} busy={run.isPending} onPress={() => run.mutate(file.toForm)} />{run.isPending && <Text v="small" center c={color.mute}>This can take a minute. Keep the app open.</Text>}</> : undefined}
    >
      <AccessBanner />
      {!preview && <>
        <Card style={{ gap: 8 }}>
          <Text v="heading">1. Prepare the file</Text>
          <Text v="small">Columns: <Text v="label">name</Text> and <Text v="label">phone</Text>. Optional: <Text v="label">plan</Text>, <Text v="label">startDate</Text> and <Text v="label">dueDate</Text>.</Text>
          <Text v="small" c={color.mute}>A plan must already exist under Fee plans with the same name, and needs a start date. Dates can be 2026-12-13 or 13/12/2026.</Text>
          <Button small variant="light" icon={Download} label="Get the template" busy={template.isPending} onPress={() => template.mutate()} style={{ alignSelf: 'flex-start' }} />
        </Card>
        <Card style={{ gap: 8 }}><Text v="heading">2. Check it</Text><Text v="small" c={color.mute}>You see the result first. Nothing is saved yet.</Text></Card>
      </>}
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      {file && <Row left={<RowIcon icon={FileCheck2} tone="sun" />} title={file.name} sub={check.isPending ? 'Checking every row' : preview ? plural(preview.totalRows, 'row') : undefined} />}
      {preview && <>
        <Split><Stat narrow tone="mint" value={String(preview.counts.valid)} label="Ready" /><Stat narrow tone={preview.counts.invalid ? 'danger' : 'white'} value={String(preview.counts.invalid)} label="To fix" /><Stat narrow value={String(preview.counts.duplicate)} label="Duplicates" /></Split>
        {valid > 0 && preview.counts.invalid + preview.counts.duplicate > 0 && <Text v="small" c={color.mute}>You can import the ready rows now. The others are skipped.</Text>}
        <ImportRows rows={preview.rows} />
      </>}
      <View><Button label={file ? 'Choose another file' : 'Choose a CSV file'} icon={FileUp} variant={file ? 'light' : 'ink'} busy={check.isPending} disabled={run.isPending} onPress={() => void choose()} /></View>
    </Screen>
  )
}
