import { AnimatePresence, motion } from 'motion/react'
import { BarChart3, Play, Table2, Terminal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, records, useApi, type QueryMeta, type Table } from '../lib/api'
import { PageTitle } from '../components/Figure'
import { Sql } from '../components/Sql'
import { Chip, ErrorNote, Loading } from '../components/ui'
import { useStatus } from '../components/TopBar'
import { humanize, when } from '../lib/format'
import { Waffle } from '../charts/Waffle'
import { UCurve } from '../charts/UCurve'
import { BubbleRate } from '../charts/BubbleRate'
import { BarRank } from '../charts/BarRank'
import { Staircase } from '../charts/Staircase'
import { MonthStrip } from '../charts/MonthStrip'
import { Mirror } from '../charts/Mirror'
import { BigCompare } from '../charts/BigCompare'
import { RangeStrips } from '../charts/RangeStrips'

type Detail = { meta: QueryMeta; sql: string; result: Table; source: 'saved' | 'live'; seconds?: number }
type Row = Record<string, any>

export default function HiveLab() {
  const { queryId } = useParams()
  const navigate = useNavigate()
  const list = useApi<{ queries: QueryMeta[]; engine: string; generated_at: string }>('/queries')
  const id = queryId ?? list.data?.queries[0]?.id ?? null
  const detail = useApi<Detail>(id ? `/queries/${id}` : null)
  const totals = useApi<Detail>('/queries/q01_total_customers')
  const overall = records<Row>(totals.data?.result)[0]?.subscription_rate_pct as number | undefined
  const status = useStatus()
  const [live, setLive] = useState<Detail | null>(null)
  const [running, setRunning] = useState(false)
  const [log, setLog] = useState<string[]>([])
  const [runError, setRunError] = useState<string | null>(null)
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const deck = useRef<HTMLDivElement>(null)

  useEffect(() => { setLive(null); setLog([]); setRunError(null) }, [id])
  useEffect(() => { deck.current?.querySelector('[data-active="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }, [id, list.data])

  if (list.error) return <ErrorNote message={list.error} />
  if (!list.data) return <Loading />

  const run = async () => {
    if (!id) return
    setRunning(true); setRunError(null); setLive(null)
    const steps = ['Connecting to HiveServer2 (Thrift, NOSASL)…', 'Compiling HiveQL against the metastore…', 'Launching MapReduce job (local runner) over ORC files on HDFS…', 'Fetching result rows…']
    setLog([steps[0]])
    let k = 1
    const timer = setInterval(() => { if (k < steps.length) setLog(l => [...l, steps[k++]]) }, 700)
    try {
      const r = await api<Detail>(`/queries/${id}/run`, { method: 'POST' })
      setLive(r); setLog(l => [...l, `✓ ${r.result.rows.length} rows in ${r.seconds}s from HiveServer2`])
    } catch (e: any) {
      setRunError(e.message); setLog(l => [...l, `✗ ${e.message}`])
    } finally { clearInterval(timer); setRunning(false) }
  }

  const shown = live ?? detail.data
  return (
    <>
      <PageTitle eyebrow="fig.02 · Hive Lab" lede={<>Every result here was produced by Apache Hive. Pick a query, read the HiveQL, then <b className="text-ink">re-run it live on HiveServer2</b>.</>}>
        The <em>query</em> deck.
      </PageTitle>

      {/* deck of queries */}
      <div ref={deck} className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-4 md:-mx-8 md:px-8 [scrollbar-width:thin]">
        {list.data.queries.map(q => {
          const active = q.id === id
          return (
            <button key={q.id} data-active={active} onClick={() => navigate(`/hive/${q.id}`)}
              className={`relative w-[230px] shrink-0 snap-start rounded-2xl border p-4 text-left transition ${active ? 'border-ink bg-yellow text-yellow-ink' : 'border-line bg-card hover:-translate-y-0.5 hover:border-line-2'}`}>
              <div className={`font-mono text-[11px] ${active ? 'opacity-70' : 'text-faint'}`}>{q.id.slice(0, 3)} · {q.seconds}s</div>
              <div className="mt-2 line-clamp-2 min-h-[2.6em] text-[13.5px] font-semibold leading-snug">{q.title}</div>
              <div className={`mt-2 font-mono text-[10.5px] ${active ? 'opacity-70' : 'text-faint'}`}>{q.rows} rows</div>
              {active && <motion.span layoutId="deck-dot" className="absolute right-3 top-3 h-2 w-2 rounded-full bg-yellow-ink" />}
            </button>
          )
        })}
      </div>

      {detail.error && <ErrorNote message={detail.error} />}
      {!shown ? <Loading /> : (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          {/* SQL terminal */}
          <div className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-line bg-card shadow-[var(--shadow)]">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <span className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-line-2" /><i className="h-2.5 w-2.5 rounded-full bg-line-2" /><i className="h-2.5 w-2.5 rounded-full bg-yellow" /></span>
              <span className="ml-2 truncate font-mono text-[11.5px] text-muted">{shown.meta.file}</span>
            </div>
            <div className="max-h-[420px] flex-1 overflow-auto p-4"><Sql code={shown === live ? detail.data?.sql ?? '' : shown.sql} /></div>
            <div className="border-t border-line bg-paper/60 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={run} disabled={running || !status?.hive || shown.meta.file.endsWith('.py')}
                  className="group inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
                  {running ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-paper/30 border-t-yellow" /> : <Play size={14} className="fill-yellow text-yellow" />}
                  {running ? 'Hive is working…' : 'Run on HiveServer2'}
                </button>
                <span className="text-[12px] text-muted">{!status?.hive ? 'HiveServer2 is offline. Showing the saved Hive result.' : shown.meta.file.endsWith('.py') ? 'This join runs inside the publish step.' : `saved run took ${shown.meta.seconds}s`}</span>
              </div>
              <AnimatePresence>{log.length > 0 && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="mt-3 overflow-hidden rounded-xl bg-ink p-3 font-mono text-[11.5px] leading-relaxed text-paper/80">
                  <div className="mb-1 flex items-center gap-2 text-paper/50"><Terminal size={12} /> hive session</div>
                  {log.map((l, i) => <motion.div key={i} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} className={l.startsWith('✓') ? 'text-yellow' : l.startsWith('✗') ? 'text-[#ff8a80]' : ''}>{l}</motion.div>)}
                </motion.div>
              )}</AnimatePresence>
              {runError && <p className="mt-2 text-[12px] text-bad">{runError}</p>}
            </div>
          </div>

          {/* result */}
          <div className="flex min-w-0 flex-col rounded-[20px] border border-line bg-card p-5 shadow-[var(--shadow)] md:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 flex flex-wrap gap-2">
                  <Chip tone={shown.source === 'live' ? 'yellow' : 'plain'}>{shown.source === 'live' ? `live · ${shown.seconds}s` : `saved · ${when(list.data.generated_at)}`}</Chip>
                  <Chip>{shown.result.rows.length} rows</Chip>
                </div>
                <h2 className="font-serif text-[30px] leading-[1.05]">{shown.meta.title}</h2>
                <p className="mt-1 text-[13.5px] text-muted">{shown.meta.description}</p>
              </div>
              <div className="flex rounded-full border border-line bg-paper p-1">
                {(['chart', 'table'] as const).map(v => (
                  <button key={v} onClick={() => setView(v)} className="relative rounded-full px-3 py-1.5 text-[12px] font-medium">
                    {view === v && <motion.span layoutId="viewpill" className="absolute inset-0 rounded-full bg-ink" />}
                    <span className={`relative flex items-center gap-1.5 ${view === v ? 'text-paper' : 'text-muted'}`}>{v === 'chart' ? <BarChart3 size={13} /> : <Table2 size={13} />}{v}</span>
                  </button>
                ))}
              </div>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={`${shown.meta.id}-${view}-${shown.source}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
                {view === 'chart' ? <Viz id={shown.meta.id} rows={records(shown.result)} overall={overall} /> : <DataTable table={shown.result} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}
    </>
  )
}

/** Picks the chart form that fits each query's result. */
function Viz({ id, rows, overall: OVERALL }: { id: string; rows: Row[]; overall?: number }) {
  const rate = (label: string) => rows.map(r => ({ label: humanize(String(r[label])), rate: r.subscription_rate_pct, customers: r.customers }))
  switch (id) {
    case 'q01_total_customers': {
      const r = rows[0]
      return <div className="grid grid-cols-2 gap-3">{[
        ['total customers', r.total_customers.toLocaleString()], ['subscribed', r.subscribed_customers.toLocaleString()],
        ['subscription rate', `${r.subscription_rate_pct}%`], ['average age', r.avg_age], ['not subscribed', r.not_subscribed_customers.toLocaleString()], ['job categories', r.distinct_job_categories],
      ].map(([k, v], i) => <div key={k} className={`rounded-2xl border p-4 ${i === 2 ? 'border-ink bg-yellow text-yellow-ink' : 'border-line bg-paper'}`}>
        <div className="font-mono text-[10px] uppercase tracking-[.14em] opacity-60">{k}</div><div className="mt-2 font-grotesk text-[32px] font-bold tabular">{v}</div></div>)}</div>
    }
    case 'q02_target_distribution': {
      const y = rows.find(r => r.subscribed_term_deposit === 'yes')!, n = rows.find(r => r.subscribed_term_deposit === 'no')!
      return <Waffle yesPct={y.share_pct} yes={y.customers} no={n.customers} />
    }
    case 'q03_age_group': return <UCurve data={rate('age_group')} overall={OVERALL} />
    case 'q04_job': return <BubbleRate data={rate('job')} overall={OVERALL} />
    case 'q05_marital': return <BarRank data={rate('marital')} overall={OVERALL} />
    case 'q06_education': return <BarRank data={rate('education')} overall={OVERALL} />
    case 'q07_contact_method': return <BigCompare data={rows.map(r => ({ label: r.contact, rate: r.subscription_rate_pct, customers: r.customers, caption: `${r.customers.toLocaleString()} customers · ${r.avg_contacts_this_campaign} calls avg` }))} />
    case 'q08_previous_campaign_outcome': return <BigCompare data={rows.map(r => ({ label: r.previous_outcome === 'nonexistent' ? 'never contacted' : `previous ${r.previous_outcome}`, rate: r.subscription_rate_pct, customers: r.customers }))} />
    case 'q09_contact_frequency': return <Staircase data={rate('contact_bucket')} overall={OVERALL} xLabel="calls this campaign →" />
    case 'q10_monthly_pattern': return <MonthStrip data={rate('month')} />
    case 'q11_financial_segments': return <BarRank data={rate('loan_segment')} overall={OVERALL} />
    case 'q12_subscriber_profile': {
      const y = rows.find(r => r.subscribed_term_deposit === 'yes')!, n = rows.find(r => r.subscribed_term_deposit === 'no')!
      const m = (metric: string, key: string, fmt?: (v: number) => string) => ({ metric, no: n[key], yes: y[key], fmt })
      const p = (v: number) => `${v.toFixed(1)}%`
      return <Mirror rows={[m('customers', 'customers'), m('average age', 'avg_age'), m('calls this campaign', 'avg_calls_this_campaign'),
        m('previously contacted', 'pct_previously_contacted', p), m('contacted on mobile', 'pct_cellular', p), m('euribor 3m rate', 'avg_euribor3m'),
        m('call duration, sec (leaks!)', 'avg_call_duration_sec')]} />
    }
    case 'q13_age_job_segments': return <BubbleRate data={rows.map(r => ({ label: `${humanize(r.age_group)} · ${r.job}`, rate: r.subscription_rate_pct, customers: r.customers }))} overall={OVERALL} />
    case 'q14_data_quality': return <BarRank unit="%" data={rows.map(r => ({ label: r.column_name, rate: (100 * r.unknown_count) / r.total, customers: r.unknown_count }))} />
    case 'q15_numeric_summary': return <RangeStrips data={rows.map(r => ({ feature: r.feature, min: r.min_value, max: r.max_value, mean: r.mean, median: r.median_approx, std: r.std_dev }))} />
    case 'q16_score_band_validation': return <Staircase data={rows.map(r => ({ label: r.score_band, rate: r.actual_subscription_rate_pct, customers: r.customers }))} overall={OVERALL} xLabel="predicted probability band →" />
    default: return <DataTable table={{ columns: Object.keys(rows[0] ?? {}), rows: rows.map(r => Object.values(r)) }} />
  }
}

function DataTable({ table }: { table: Table }) {
  return (
    <div className="overflow-auto rounded-xl border border-line">
      <table className="w-full text-[12.5px]">
        <thead className="bg-paper-2"><tr>{table.columns.map(c => <th key={c} className="whitespace-nowrap px-3 py-2 text-left font-mono text-[10.5px] font-medium uppercase tracking-wider text-muted">{c}</th>)}</tr></thead>
        <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-line hover:bg-yellow-soft">{r.map((v, j) =>
          <td key={j} className={`whitespace-nowrap px-3 py-2 ${typeof v === 'number' ? 'text-right font-mono tabular' : ''}`}>{typeof v === 'number' ? v.toLocaleString(undefined, { maximumFractionDigits: 3 }) : String(v)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}
