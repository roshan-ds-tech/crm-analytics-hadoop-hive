import { motion } from 'motion/react'
import { useApi, records, type Table } from '../lib/api'
import { NumberTicker } from '../components/NumberTicker'
import { Marker } from '../components/Marker'
import { PipelineFlow } from '../components/PipelineFlow'
import { Spotlight } from '../components/Spotlight'
import { Marquee } from '../components/Marquee'
import { Reveal } from '../components/Reveal'
import { Eyebrow } from '../components/Figure'
import { Button, ErrorNote, Loading } from '../components/ui'
import { Waffle } from '../charts/Waffle'
import { UCurve } from '../charts/UCurve'
import { Staircase } from '../charts/Staircase'
import { MonthStrip } from '../charts/MonthStrip'
import { BigCompare } from '../charts/BigCompare'
import { bytes, humanize, when } from '../lib/format'

type Overview = {
  engine: string; generated_at: string; query_count: number; totals: Table; findings: Record<string, Table>
  model: { selected: string; test: Record<string, number>; threshold: number; baseline: { accuracy: number }; positive_rate: number }
  storage: { hdfs_file: string; hdfs_bytes: number; hdfs_lines: number; hive_version: string
    tables: Record<string, { location: string; table_type: string; input_format: string }>; row_counts: Record<string, { rows: number }> }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type R = Record<string, any>

export default function Overview() {
  const { data, error } = useApi<Overview>('/overview')
  if (error) return <ErrorNote message={error} />
  if (!data) return <Loading />
  const t = records<R>(data.totals)[0]
  const f = (id: string) => records<R>(data.findings[id])
  const overall = Number(t.subscription_rate_pct)
  const dist = f('q02_target_distribution')
  const yes = dist.find(d => d.subscribed_term_deposit === 'yes')!, no = dist.find(d => d.subscribed_term_deposit === 'no')!
  const contact = f('q07_contact_method')
  const cell = contact.find(c => c.contact === 'cellular')!, tel = contact.find(c => c.contact === 'telephone')!
  return (
    <>
      {/* ------------------------------------------------ hero */}
      <section className="relative">
        <div className="dotgrid pointer-events-none absolute -inset-x-8 -top-14 h-[420px] opacity-60 [mask-image:radial-gradient(60%_70%_at_70%_20%,#000,transparent)]" />
        <div className="relative grid items-end gap-10 lg:grid-cols-[1.25fr_1fr]">
          <div className="min-w-0">
            <Eyebrow>Big Data Technology · an Apache Hive approach</Eyebrow>
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, ease: [0.16, 1, 0.3, 1] }}
              className="font-serif text-[56px] leading-[0.92] tracking-[-0.025em] md:text-[96px]">
              Who will say <Marker><em>yes</em></Marker><br />to the next call?
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .35 }}
              className="mt-7 max-w-xl text-[17px] leading-relaxed text-muted">
              {t.total_customers.toLocaleString()} real bank customers, stored in <b className="text-ink">Hadoop HDFS</b>, questioned with{' '}
              <b className="text-ink">HiveQL</b>, and turned into a model that estimates, <i>before</i> dialling, whether a customer will open a term deposit.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .5 }} className="mt-8 flex flex-wrap gap-3">
              <Button to="/hive">Open the Hive Lab</Button>
              <Button to="/predict" variant="ghost">Score a customer</Button>
            </motion.div>
          </div>
          <motion.aside initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .45, duration: .7 }}
            className="min-w-0 rounded-[22px] border border-line bg-card p-5 font-mono text-[12px] shadow-[var(--shadow)]">
            <div className="mb-3 flex items-center justify-between text-faint"><span>// last pipeline run</span><span>{when(data.generated_at)}</span></div>
            {[
              ['engine', data.engine.replace(/ r[0-9a-f]{40}/, '')],
              ['hdfs file', data.storage.hdfs_file.replace('hdfs://localhost:9000', '')],
              ['stored', `${bytes(data.storage.hdfs_bytes)} · ${data.storage.hdfs_lines.toLocaleString()} lines`],
              ['hive tables', `${Object.keys(data.storage.tables).length} (external + ORC)`],
              ['queries run', `${data.query_count} on HiveServer2`],
              ['model', `${data.model.selected} · AUC ${data.model.test.roc_auc.toFixed(3)}`],
            ].map(([k, v], i) => (
              <motion.div key={k} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .7 + i * .08 }}
                className="flex justify-between gap-4 border-t border-dashed border-line py-2"><span className="shrink-0 text-faint">{k}</span><span className="min-w-0 truncate text-right text-ink" title={v}>{v}</span></motion.div>
            ))}
          </motion.aside>
        </div>
        <div className="-mx-5 mt-14 overflow-x-auto px-5 md:mx-0 md:px-0"><div className="min-w-[640px]"><PipelineFlow stages={[
          { k: 'CSV', title: 'Collect', sub: `${t.total_customers.toLocaleString()} rows` },
          { k: 'HDFS', title: 'Store', sub: bytes(data.storage.hdfs_bytes) },
          { k: 'HIVE', title: 'Process', sub: 'external → ORC' },
          { k: 'HQL', title: 'Analyse', sub: `${data.query_count} queries` },
          { k: 'ML', title: 'Predict', sub: '3 models' },
          { k: 'UI', title: 'Present', sub: 'React · Streamlit' },
        ]} /></div></div>
      </section>

      {/* ------------------------------------------------ numbers */}
      <section className="mt-10 grid grid-cols-2 border-y border-line md:grid-cols-4">
        {[
          { v: <NumberTicker value={Number(t.total_customers)} />, k: 'customers in Hive', s: 'COUNT(*) on the ORC table' },
          { v: <NumberTicker value={overall} decimals={2} suffix="%" />, k: 'subscribed', s: 'about one in nine' },
          { v: <NumberTicker value={data.model.test.recall * 100} decimals={1} suffix="%" />, k: 'subscribers found', s: `recall at threshold ${data.model.threshold}` },
          { v: <NumberTicker value={data.model.test.precision / data.model.positive_rate} decimals={1} suffix="×" />, k: 'better targeting', s: 'precision vs calling at random' },
        ].map((x, i) => (
          <div key={x.k} className={`px-4 py-7 md:px-6 ${i ? 'border-l border-line' : ''} ${i === 2 ? 'max-md:border-l-0' : ''} ${i > 1 ? 'max-md:border-t' : ''}`}>
            <div className="font-grotesk text-[38px] font-bold leading-none tracking-tight md:text-[48px]">{x.v}</div>
            <div className="mt-2 text-[14px] font-medium">{x.k}</div><div className="text-[12.5px] text-muted">{x.s}</div>
          </div>
        ))}
      </section>

      {/* ------------------------------------------------ findings bento */}
      <section className="mt-24">
        <Reveal><Eyebrow>What HiveQL found</Eyebrow>
          <h2 className="max-w-3xl font-serif text-[40px] leading-[1] tracking-[-0.02em] md:text-[56px]">Six patterns hiding in <em>41,188</em> phone calls.</h2></Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-6">
          <Reveal className="md:col-span-2"><Spotlight className="h-full p-6">
            <Tag n="01" q="q02" /><h3 className="mb-5 mt-3 font-serif text-[28px] leading-none">Most people say no.</h3>
            <Waffle yesPct={Number(yes.share_pct)} yes={Number(yes.customers)} no={Number(no.customers)} />
          </Spotlight></Reveal>
          <Reveal className="md:col-span-4" delay={.05}><Spotlight className="h-full p-6">
            <Tag n="02" q="q03" /><h3 className="mt-3 font-serif text-[28px] leading-none">Age is a <em>smile</em>: the young and the retired say yes.</h3>
            <UCurve overall={overall} data={f('q03_age_group').map(d => ({ label: humanize(d.age_group), rate: d.subscription_rate_pct, customers: d.customers }))} />
          </Spotlight></Reveal>
          <Reveal className="md:col-span-4"><Spotlight className="h-full p-6">
            <Tag n="03" q="q08" /><h3 className="mb-5 mt-3 font-serif text-[28px] leading-none">Past success is the loudest signal.</h3>
            <BigCompare data={f('q08_previous_campaign_outcome').map(d => ({ label: d.previous_outcome === 'nonexistent' ? 'never contacted' : `previous ${d.previous_outcome}`, rate: d.subscription_rate_pct, customers: d.customers }))} />
          </Spotlight></Reveal>
          <Reveal className="md:col-span-2" delay={.05}><Spotlight className="h-full p-6">
            <Tag n="04" q="q07" /><h3 className="mt-3 font-serif text-[28px] leading-none">Mobiles beat landlines.</h3>
            <Duel a={{ label: 'cellular', rate: cell.subscription_rate_pct, n: cell.customers }} b={{ label: 'telephone', rate: tel.subscription_rate_pct, n: tel.customers }} />
          </Spotlight></Reveal>
          <Reveal className="md:col-span-3"><Spotlight className="h-full p-6">
            <Tag n="05" q="q09" /><h3 className="mt-3 font-serif text-[28px] leading-none">Calling again rarely helps.</h3>
            <Staircase overall={overall} xLabel="calls this campaign →" data={f('q09_contact_frequency').map(d => ({ label: d.contact_bucket.replace(' calls', '').replace(' call', ''), rate: d.subscription_rate_pct, customers: d.customers }))} />
          </Spotlight></Reveal>
          <Reveal className="md:col-span-3" delay={.05}><Spotlight className="h-full p-6">
            <Tag n="06" q="q10" /><h3 className="mt-3 font-serif text-[28px] leading-none">The busiest month converts worst.</h3>
            <MonthNote rows={f('q10_monthly_pattern')} />
            <MonthStrip data={f('q10_monthly_pattern').map(d => ({ label: d.month, rate: d.subscription_rate_pct, customers: d.customers }))} />
          </Spotlight></Reveal>
        </div>
      </section>

      {/* ------------------------------------------------ stack marquee */}
      <section className="mt-24">
        <Marquee items={['Apache Hadoop 3.3.6', 'HDFS', 'Apache Hive 4.0.1', 'HiveServer2', 'ORC', 'HiveQL', 'Derby Metastore', 'MapReduce', 'scikit-learn', 'Random Forest', 'FastAPI', 'React', 'Motion', 'Streamlit'].map(s => (
          <span key={s} className="flex items-center gap-10 font-serif text-[34px] italic text-ink-2">{s}<span className="h-2 w-2 rotate-45 bg-yellow" /></span>
        ))} />
      </section>

      {/* ------------------------------------------------ closing */}
      <Reveal className="mt-24">
        <div className="relative overflow-hidden rounded-[28px] bg-ink p-8 text-paper md:p-12">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-yellow opacity-90 blur-[2px]" />
          <div className="relative max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[.18em] opacity-60">The honest part</div>
            <h2 className="mt-3 font-serif text-[40px] leading-[1] md:text-[52px]">A model that ranks well, <em>not</em> a crystal ball.</h2>
            <p className="mt-5 text-[15.5px] leading-relaxed opacity-75">
              ROC-AUC {data.model.test.roc_auc.toFixed(3)}. Accuracy ({(data.model.test.accuracy * 100).toFixed(1)}%) is no better than always answering "no"
              ({(data.model.baseline.accuracy * 100).toFixed(1)}%), which is why the project judges models on precision, recall and PR-AUC. Call duration
              is excluded because it is only known after the call.
            </p>
            <div className="mt-7 flex flex-wrap gap-3"><Button to="/models">See how the model was chosen</Button></div>
          </div>
        </div>
      </Reveal>
    </>
  )
}

function Tag({ n, q }: { n: string; q: string }) {
  return <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[.16em] text-faint"><span>finding {n}</span><span className="rounded bg-paper-2 px-1.5 py-0.5">{q}.hql</span></div>
}

function Duel({ a, b }: { a: { label: string; rate: number; n: number }; b: { label: string; rate: number; n: number } }) {
  return (
    <div className="mt-6 space-y-5">
      {[a, b].map((x, i) => (
        <div key={x.label}>
          <div className="flex items-baseline justify-between"><span className="text-[13px] text-ink-2">{x.label}</span><span className="font-grotesk text-[30px] font-bold tabular">{x.rate.toFixed(1)}%</span></div>
          <div className="mt-1.5 grid h-3 grid-cols-[repeat(20,1fr)] gap-[3px]">
            {Array.from({ length: 20 }, (_, j) => (
              <motion.span key={j} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: .3 + j * .02 + i * .2 }}
                className={`rounded-[2px] ${j < Math.round(x.rate / 5) ? (i ? 'bg-ink' : 'bg-yellow ring-1 ring-ink/60') : 'bg-paper-2'}`} />
            ))}
          </div>
          <div className="mt-1 font-mono text-[10.5px] text-faint">{x.n.toLocaleString()} customers · 1 cell = 5%</div>
        </div>
      ))}
      <p className="text-[13px] text-muted">A mobile contact converts about <b className="text-ink">{(a.rate / b.rate).toFixed(1)}×</b> as often.</p>
    </div>
  )
}

function MonthNote({ rows }: { rows: R[] }) {
  const busiest = rows.reduce((a, b) => (b.customers > a.customers ? b : a))
  const best = [...rows].sort((a, b) => b.subscription_rate_pct - a.subscription_rate_pct).slice(0, 3)
  return (
    <p className="mb-3 mt-2 text-[13px] text-muted">
      <b className="text-ink">{busiest.month.toUpperCase()}</b> had {busiest.customers.toLocaleString()} calls at {busiest.subscription_rate_pct}%;{' '}
      {best.map(b => b.month.toUpperCase()).join(', ')} converted at {Math.min(...best.map(b => b.subscription_rate_pct)).toFixed(0)}–{Math.max(...best.map(b => b.subscription_rate_pct)).toFixed(0)}% on far fewer calls.
    </p>
  )
}
