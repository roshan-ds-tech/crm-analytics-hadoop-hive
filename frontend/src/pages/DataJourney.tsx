import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useApi, type Table } from '../lib/api'
import { PageTitle } from '../components/Figure'
import { Reveal } from '../components/Reveal'
import { ErrorNote, Loading } from '../components/ui'
import { bytes } from '../lib/format'

type Col = { name: string; dtype: string; distinct: number; min?: number; max?: number; mean?: number; unknown?: number; top?: [string, number][] }
type Summary = { rows: number; columns: Col[]
  validation: { sha256: string; rows: number; columns: number; exact_duplicate_rows: number; null_values: number }
  evidence: { hdfs: { hdfs_uri: string; hdfs_bytes: number; hdfs_lines: number; size_match: boolean; line_count_match: boolean; timestamp: string }
    hive: { hive_version: string; row_counts: Record<string, { rows: number; seconds: number }>; storage: Record<string, { location: string; table_type: string; input_format: string }> } } }

export default function DataJourney() {
  const { data: s, error } = useApi<Summary>('/dataset/summary')
  if (error) return <ErrorNote message={error} />
  if (!s) return <Loading />
  const st = s.evidence.hive.storage, rc = s.evidence.hive.row_counts
  const short = (p: string) => p.replace('hdfs://localhost:9000', '')
  const fmt = (f: string) => f.split('.').pop()!.replace('InputFormat', '').replace('TextInput', 'Text') || f
  const stops = [
    { tag: 'csv', title: 'Raw file, validated', body: `${s.validation.rows.toLocaleString()} rows × ${s.validation.columns} columns · ${s.validation.null_values} nulls · ${s.validation.exact_duplicate_rows} exact duplicates`, code: `sha256 ${s.validation.sha256.slice(0, 20)}…` },
    { tag: 'hdfs', title: 'Uploaded to HDFS', body: `${bytes(s.evidence.hdfs.hdfs_bytes)} · ${s.evidence.hdfs.hdfs_lines.toLocaleString()} lines · size ${s.evidence.hdfs.size_match ? 'matches' : 'MISMATCH'} · lines ${s.evidence.hdfs.line_count_match ? 'match' : 'MISMATCH'}`, code: short(s.evidence.hdfs.hdfs_uri) },
    { tag: 'external', title: 'Hive external table · customer_raw', body: `${rc.customer_raw.rows.toLocaleString()} rows read in place (schema-on-read, OpenCSVSerde) · ${fmt(st.customer_raw.input_format)}`, code: short(st.customer_raw.location) },
    { tag: 'orc', title: 'Hive managed ORC table · customer_data', body: `${rc.customer_data.rows.toLocaleString()} rows, typed and compressed with CREATE TABLE AS SELECT · ${fmt(st.customer_data.input_format)}`, code: short(st.customer_data.location) },
    { tag: 'features', title: 'Hive feature table · customer_ml_features', body: `${rc.customer_ml_features.rows.toLocaleString()} rows: duplicates removed, duration dropped (leakage), previously_contacted added`, code: short(st.customer_ml_features.location) },
  ]
  return (
    <>
      <PageTitle eyebrow="fig.01 · Data journey" lede={<>Follow one CSV from the UCI archive into the Hadoop file system and through three Hive tables. Each stop shows its real path and the checks that passed.</>}>
        From a <em>file</em> to a warehouse.
      </PageTitle>

      <ol className="relative ml-3 border-l-2 border-dashed border-line-2 md:ml-6">
        {stops.map((x, i) => (
          <Reveal key={x.tag} delay={i * .05}>
            <li className="relative mb-6 pl-8 md:pl-12">
              <motion.span initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', delay: .1 + i * .05 }}
                className="absolute -left-[17px] top-4 grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-yellow font-mono text-[11px] font-bold text-yellow-ink">{i + 1}</motion.span>
              <div className="grid gap-3 rounded-[20px] border border-line bg-card p-5 shadow-[var(--shadow)] md:grid-cols-[150px_1fr]">
                <div className="font-mono text-[11px] uppercase tracking-[.18em] text-faint">{x.tag}</div>
                <div>
                  <h3 className="font-serif text-[26px] leading-tight">{x.title}</h3>
                  <p className="mt-1 text-[14px] text-muted">{x.body}</p>
                  <code className="mt-3 inline-block max-w-full truncate rounded-lg bg-ink px-3 py-1.5 font-mono text-[12px] text-paper">{x.code}</code>
                </div>
              </div>
            </li>
          </Reveal>
        ))}
      </ol>

      <section className="mt-16">
        <h2 className="mb-6 font-serif text-[40px] leading-none">Every column, <em>at a glance</em>.</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {s.columns.map((c, i) => (
            <Reveal key={c.name} delay={(i % 4) * .04}>
              <div className="h-full rounded-2xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-line-2">
                <div className="flex items-center justify-between"><span className="truncate font-mono text-[13px] font-semibold">{c.name}</span><span className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] text-muted">{c.dtype}</span></div>
                <div className="mt-1 text-[11.5px] text-faint">{c.distinct.toLocaleString()} distinct{c.unknown ? ` · ${c.unknown.toLocaleString()} unknown` : ''}</div>
                {c.top ? (
                  <div className="mt-3 space-y-1">{c.top.slice(0, 4).map(([k, v]) => (
                    <div key={k} className="flex items-center gap-2 text-[11.5px]">
                      <span className="w-20 truncate text-ink-2">{k}</span>
                      <span className="h-1.5 flex-1 rounded-full bg-paper-2"><span className={`block h-full rounded-full ${k === 'unknown' ? 'bg-faint' : 'bg-yellow ring-1 ring-ink/40'}`} style={{ width: `${(v / s.rows) * 100}%` }} /></span>
                      <span className="w-10 text-right font-mono text-[10px] text-faint">{((v / s.rows) * 100).toFixed(0)}%</span>
                    </div>))}
                  </div>
                ) : (
                  <div className="mt-3">
                    <div className="relative h-1.5 rounded-full bg-paper-2"><span className="absolute top-1/2 h-3 w-[3px] -translate-y-1/2 rounded bg-ink" style={{ left: `${(((c.mean ?? 0) - (c.min ?? 0)) / (((c.max ?? 1) - (c.min ?? 0)) || 1)) * 100}%` }} /></div>
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-faint"><span>{c.min}</span><span>mean {c.mean}</span><span>{c.max}</span></div>
                  </div>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <Browser />
    </>
  )
}

function Browser() {
  const [q, setQ] = useState(''), [debounced, setDebounced] = useState(''), [page, setPage] = useState(0)
  const limit = 12
  useEffect(() => { const t = setTimeout(() => { setDebounced(q); setPage(0) }, 300); return () => clearTimeout(t) }, [q])
  const { data, error } = useApi<Table & { total: number }>(`/dataset?offset=${page * limit}&limit=${limit}${debounced ? `&search=${encodeURIComponent(debounced)}` : ''}`)
  const pages = data ? Math.ceil(data.total / limit) : 0
  return (
    <section className="mt-16">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-serif text-[40px] leading-none">Browse the rows.</h2>
        <label className="flex w-full max-w-xs items-center gap-2 rounded-full border border-line bg-card px-3.5 py-2 focus-within:border-ink">
          <Search size={15} className="text-faint" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search any value, e.g. student" aria-label="Search rows" className="flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-faint" />
        </label>
      </div>
      {error ? <ErrorNote message={error} /> : !data ? <Loading /> : (
        <div className="overflow-hidden rounded-[20px] border border-line bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="bg-paper-2"><tr>{data.columns.map(c => <th key={c} className="whitespace-nowrap px-3 py-2.5 text-left font-mono text-[10.5px] font-medium uppercase tracking-wider text-muted">{c}</th>)}</tr></thead>
              <tbody>{data.rows.map((r, i) => <tr key={`${page}-${i}`} className="border-t border-line hover:bg-yellow-soft">{r.map((v, j) =>
                <td key={j} className={`whitespace-nowrap px-3 py-2 ${typeof v === 'number' ? 'text-right font-mono tabular' : ''} ${data.columns[j] === 'y' && v === 'yes' ? 'font-semibold' : ''}`}>
                  {data.columns[j] === 'y' ? <span className={`rounded px-1.5 py-0.5 ${v === 'yes' ? 'bg-yellow text-yellow-ink' : 'text-faint'}`}>{String(v)}</span> : String(v)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[12.5px] text-muted">
            <span>{data.total.toLocaleString()} rows{debounced ? ` matching “${debounced}”` : ''} · from Hive <code className="font-mono">customer_data</code></span>
            <span className="flex items-center gap-2">
              <button aria-label="Previous page" disabled={page === 0} onClick={() => setPage(p => p - 1)} className="rounded-full border border-line p-1.5 disabled:opacity-30"><ChevronLeft size={14} /></button>
              <span className="font-mono tabular">{page + 1} / {pages.toLocaleString()}</span>
              <button aria-label="Next page" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)} className="rounded-full border border-line p-1.5 disabled:opacity-30"><ChevronRight size={14} /></button>
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
