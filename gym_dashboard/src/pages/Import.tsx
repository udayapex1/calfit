import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ImportDetail, ImportPreview, ImportResult, ImportRow, ImportSummary } from '@shared/types.ts'
import { download, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { fullDate, plural } from '../lib'
import { Button, Card, Empty, ErrorBox, H2, Head, Loaded, LoadMore, Modal, Skeleton, Table, Tag, Td, Th, Tr, type Tone } from '../ui'

const OUTCOME: Record<ImportRow['outcome'], [string, Tone]> = {
  VALID: ['Ready', 'mint'], IMPORTED: ['Added', 'mint'], INVALID: ['Has a problem', 'danger'], DUPLICATE: ['Repeated', 'lemon'], FAILED: ['Failed', 'danger'],
}

export default function Import() {
  const gymId = useGymId()
  const { writable } = useWritable()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [detail, setDetail] = useState<string | null>(null)
  const history = usePages<ImportSummary>([...gymKey(gymId), 'imports', 'list'], gymPath(gymId, '/member-imports'), { limit: 20 })
  // The server keeps nothing from the preview: the same file goes again to import.
  const form = (f: File) => { const d = new FormData(); d.append('file', f, f.name); return d }
  const check = useWrite<File, ImportPreview>({ run: (f) => request(gymPath(gymId, '/member-imports/preview'), { method: 'POST', body: form(f), timeoutMs: 60_000 }), onDone: (p) => { setPreview(p); setResult(null) } })
  const run = useWrite<File, ImportResult>({
    run: (f) => request(gymPath(gymId, '/member-imports'), { method: 'POST', body: form(f), timeoutMs: 180_000 }),
    refresh: [gymKey(gymId)], done: (r) => `${plural(r.counts.created, 'member')} added`, onDone: (r) => { setResult(r); setPreview(null); setFile(null) },
  })
  const pick = (f: File | undefined) => {
    if (!f) return
    setFile(f); setPreview(null); setResult(null)
    check.mutate(f)
    if (input.current) input.current.value = ''
  }
  return (
    <>
      <a href="#/members" className="mb-4 inline-flex items-center gap-2 font-bold text-mute hover:text-ink"><ArrowLeft size={17} />Members</a>
      <Head title="Import members" sub="Add many members at once from a CSV file (Excel can save one)." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card tone="sky">
          <H2>1. Get the template</H2>
          <p className="mb-3">Columns: <b>name, phone, plan, startDate, dueDate</b>. Plan and dates are optional: with a plan, each member also gets a fee. Dates are YYYY-MM-DD. Up to 1,000 rows, 1 MB.</p>
          <Button variant="light" icon={Download} onClick={() => void download(gymPath(gymId, '/member-imports/template'), 'calfit-members-template.csv')}>Download template</Button>
        </Card>
        <Card tone="lav">
          <H2>2. Choose your file</H2>
          <p className="mb-3">We check every row first. Nothing is added until you press Import.</p>
          <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <Button icon={Upload} busy={check.isPending} disabled={!writable} onClick={() => input.current?.click()}>{file ? 'Choose another file' : 'Choose CSV file'}</Button>
          {file && <p className="mt-2 text-sm font-bold">{file.name}</p>}
        </Card>
      </div>

      {preview && file && (
        <section className="mt-6">
          <H2 action={<Button busy={run.isPending} disabled={!writable || preview.counts.valid === 0} onClick={() => run.mutate(file)}>Import {plural(preview.counts.valid, 'member')}</Button>}>3. Check and import</H2>
          <div className="mb-3 flex flex-wrap gap-2"><Tag tone="mint">{preview.counts.valid} ready</Tag><Tag tone="danger">{preview.counts.invalid} with problems</Tag><Tag tone="lemon">{preview.counts.duplicate} repeated</Tag><Tag>{preview.totalRows} rows</Tag></div>
          {preview.counts.invalid + preview.counts.duplicate > 0 && <p className="mb-3 text-mute">Rows with problems are skipped. Fix them in the file and import it again later, or import the ready rows now.</p>}
          <Rows rows={preview.rows} />
        </section>
      )}
      {result && (
        <Card tone="mint" className="mt-6">
          <H2>Done</H2>
          <p>{plural(result.counts.created, 'member')} added, {result.counts.skipped} skipped, {result.counts.failed} failed. Everyone added is invited, and joins your gym when they open CALFIT with that number.</p>
          <div className="mt-3"><Button variant="light" onClick={() => setDetail(result.importId)}>See every row</Button></div>
        </Card>
      )}

      <section className="mt-8">
        <H2>Past imports</H2>
        {history.error ? <ErrorBox error={history.error} onRetry={history.refetch} /> : history.isPending ? <Skeleton rows={2} /> : history.items.length === 0
          ? <Empty icon={FileSpreadsheet} title="No imports yet" />
          : <Table label="Past imports">
              <thead><tr><Th>File</Th><Th>When</Th><Th>Rows</Th><Th>Added</Th><Th>Failed</Th><Th>Status</Th></tr></thead>
              <tbody>{history.items.map((i) => (
                <Tr key={i.importId} onClick={() => setDetail(i.importId)}>
                  <Td className="font-bold">{i.fileName}</Td><Td>{fullDate(i.createdAt)}</Td><Td>{i.totalRows}</Td><Td>{i.importedRows}</Td><Td>{i.failedRows}</Td>
                  <Td><Tag tone={i.status === 'COMPLETED' ? 'mint' : i.status === 'FAILED' ? 'danger' : 'sky'}>{i.status === 'COMPLETED' ? 'Done' : i.status === 'FAILED' ? 'Failed' : 'Running'}</Tag></Td>
                </Tr>
              ))}</tbody>
            </Table>}
        <LoadMore list={history} />
      </section>
      {detail && <ImportModal importId={detail} onClose={() => setDetail(null)} />}
    </>
  )
}

function Rows({ rows }: { rows: ImportRow[] }) {
  return (
    <Table label="Rows">
      <thead><tr><Th>Row</Th><Th>Result</Th><Th>Problems</Th></tr></thead>
      <tbody>{rows.map((r) => (
        <Tr key={r.row}>
          <Td className="tabular">{r.row}</Td>
          <Td><Tag tone={OUTCOME[r.outcome][1]}>{OUTCOME[r.outcome][0]}</Tag>{r.memberId && <a className="ml-2 text-sm font-bold underline" href={`#/members/${r.memberId}`}>Open</a>}</Td>
          <Td className="text-sm">{r.duplicateOf ? `Same phone as row ${r.duplicateOf}. ` : ''}{r.errors?.map((e) => `${e.field ? `${e.field}: ` : ''}${e.message}`).join(' · ')}</Td>
        </Tr>
      ))}</tbody>
    </Table>
  )
}

function ImportModal({ importId, onClose }: { importId: string; onClose: () => void }) {
  const gymId = useGymId()
  const q = useQuery({ queryKey: [...gymKey(gymId), 'imports', importId], queryFn: ({ signal }) => request<ImportDetail>(gymPath(gymId, `/member-imports/${importId}`), { signal }) })
  return (
    <Modal open onClose={onClose} title="Import" wide>
      <Loaded query={q}>{(d) => (
        <>
          <p className="mb-3 text-mute">{d.fileName} · {fullDate(d.createdAt)} · {d.counts.created} added, {d.counts.skipped} skipped, {d.counts.failed} failed</p>
          <Rows rows={d.rows} />
        </>
      )}</Loaded>
    </Modal>
  )
}
