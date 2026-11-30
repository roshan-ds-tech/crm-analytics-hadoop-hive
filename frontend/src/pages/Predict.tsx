import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, Sparkles, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api, useApi } from '../lib/api'
import { PageTitle } from '../components/Figure'
import { ErrorNote, Loading } from '../components/ui'
import { Gauge } from '../charts/Gauge'
import { Marker } from '../components/Marker'

type Schema = { model: string; threshold: number; trained_at: string; test_metrics: Record<string, number>
  schema: { numeric: Record<string, { min: number; max: number; median: number; integer: boolean }>; categorical: Record<string, string[]>
    categorical_mode: Record<string, string>; descriptions: Record<string, string> } }
type Result = { probability: number; prediction: 'yes' | 'no'; threshold: number; model: string; warnings: string[] }
type Rec = Record<string, string | number>

// Example customers. Economic values are combinations that actually occur in the data for that month.
const PRESETS: { name: string; note: string; rec: Rec }[] = [
  { name: 'Retired, said yes before', note: 'October · mobile · first call', rec: { age: 68, job: 'retired', marital: 'married', education: 'basic.4y', credit_default: 'no', housing: 'no', loan: 'no', contact: 'cellular', month: 'oct', day_of_week: 'tue', campaign: 1, previous: 2, previously_contacted: 1, poutcome: 'success', emp_var_rate: -3.4, cons_price_idx: 92.431, cons_conf_idx: -26.9, euribor3m: 0.739, nr_employed: 5017.5 } },
  { name: 'Student on a mobile', note: 'April · never contacted', rec: { age: 22, job: 'student', marital: 'single', education: 'high.school', credit_default: 'no', housing: 'no', loan: 'no', contact: 'cellular', month: 'apr', day_of_week: 'thu', campaign: 1, previous: 0, previously_contacted: 0, poutcome: 'nonexistent', emp_var_rate: -1.8, cons_price_idx: 93.075, cons_conf_idx: -47.1, euribor3m: 1.405, nr_employed: 5099.1 } },
  { name: 'Blue-collar, 6th call', note: 'May · landline', rec: { age: 41, job: 'blue-collar', marital: 'married', education: 'basic.9y', credit_default: 'unknown', housing: 'yes', loan: 'no', contact: 'telephone', month: 'may', day_of_week: 'mon', campaign: 6, previous: 0, previously_contacted: 0, poutcome: 'nonexistent', emp_var_rate: 1.1, cons_price_idx: 93.994, cons_conf_idx: -36.4, euribor3m: 4.857, nr_employed: 5191 } },
]

const STEPS = [
  { k: 'who', title: 'Who', fields: ['age', 'job', 'marital', 'education'] },
  { k: 'money', title: 'Account', fields: ['credit_default', 'housing', 'loan'] },
  { k: 'call', title: 'The call', fields: ['contact', 'month', 'day_of_week', 'campaign', 'previous', 'previously_contacted', 'poutcome'] },
]
const LABELS: Record<string, string> = { age: 'Age', job: 'Job', marital: 'Marital status', education: 'Education', credit_default: 'Credit in default?', housing: 'Housing loan?', loan: 'Personal loan?',
  contact: 'Contact method', month: 'Month of the call', day_of_week: 'Weekday', campaign: 'Calls in this campaign', previous: 'Contacts before this campaign',
  previously_contacted: 'Contacted in an earlier campaign?', poutcome: 'Previous campaign outcome', emp_var_rate: 'Employment variation rate', cons_price_idx: 'Consumer price index',
  cons_conf_idx: 'Consumer confidence index', euribor3m: 'Euribor 3-month rate', nr_employed: 'Employees (thousands)' }
const ECON = ['emp_var_rate', 'cons_price_idx', 'cons_conf_idx', 'euribor3m', 'nr_employed']

export default function Predict() {
  const { data: s, error } = useApi<Schema>('/model/schema')
  const [rec, setRec] = useState<Rec | null>(null)
  const [step, setStep] = useState(0)
  const [res, setRes] = useState<Result | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [econ, setEcon] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    if (!s || rec) return
    const r: Rec = {}
    Object.entries(s.schema.numeric).forEach(([k, v]) => { r[k] = v.median })
    Object.assign(r, s.schema.categorical_mode)
    setRec(r)
  }, [s, rec])

  useEffect(() => {  // live scoring, debounced
    if (!rec) return
    const id = ++seq.current
    setBusy(true)
    const t = setTimeout(() => {
      api<Result>('/predict', { method: 'POST', body: JSON.stringify({ features: rec }) })
        .then(r => { if (id === seq.current) { setRes(r); setErr(null) } })
        .catch(e => id === seq.current && setErr(e.message))
        .finally(() => id === seq.current && setBusy(false))
    }, 220)
    return () => clearTimeout(t)
  }, [rec])

  const set = (k: string, v: string | number) => setRec(r => ({ ...r!, [k]: v }))
  if (error) return <ErrorNote message={error} />
  if (!s || !rec) return <Loading />
  const yes = res?.prediction === 'yes'

  const field = (k: string) => {
    const num = s.schema.numeric[k], cats = s.schema.categorical[k], hint = s.schema.descriptions[k]
    if (k === 'previously_contacted') return <Segmented key={k} label={LABELS[k]} hint={hint} options={['0', '1']} names={{ 0: 'no', 1: 'yes' }} value={String(rec[k])} onChange={v => set(k, Number(v))} />
    if (cats && cats.length <= 4) return <Segmented key={k} label={LABELS[k]} hint={hint} options={cats} value={String(rec[k])} onChange={v => set(k, v)} />
    if (cats) return <SelectField key={k} label={LABELS[k]} hint={hint} options={cats} value={String(rec[k])} onChange={v => set(k, v)} />
    return <Slider key={k} label={LABELS[k]} hint={hint} min={num.min} max={k === 'campaign' ? 20 : num.max} step={num.integer ? 1 : 0.001} value={Number(rec[k])} onChange={v => set(k, v)} />
  }

  return (
    <>
      <PageTitle eyebrow="fig.04 · Predict" lede={<>Describe a customer using only what the bank knows <b className="text-ink">before</b> it calls. The saved {s.model} pipeline scores them as you type.</>}>
        Should we <em>call</em> them?
      </PageTitle>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[.14em] text-faint"><Sparkles size={13} /> try</span>
        {PRESETS.map(p => (
          <button key={p.name} onClick={() => setRec(p.rec)} className="group rounded-full border border-line bg-card px-3.5 py-1.5 text-left transition hover:border-ink">
            <span className="text-[13px] font-medium">{p.name}</span><span className="ml-2 font-mono text-[10.5px] text-faint group-hover:text-muted">{p.note}</span>
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* form */}
        <div className="rounded-[22px] border border-line bg-card p-5 shadow-[var(--shadow)] md:p-7">
          <div className="mb-6 flex gap-2">
            {STEPS.map((st, i) => (
              <button key={st.k} onClick={() => setStep(i)} className="relative flex-1 rounded-xl px-3 py-2.5 text-left">
                {step === i && <motion.span layoutId="step" className="absolute inset-0 rounded-xl bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <span className={`relative block font-mono text-[10.5px] ${step === i ? 'text-paper/60' : 'text-faint'}`}>0{i + 1}</span>
                <span className={`relative block text-[14px] font-semibold ${step === i ? 'text-paper' : 'text-ink-2'}`}>{st.title}</span>
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: .22 }} className="space-y-5">
              {STEPS[step].fields.map(field)}
              {step === 2 && (
                <div className="rounded-2xl border border-line">
                  <button onClick={() => setEcon(o => !o)} className="flex w-full items-center justify-between px-4 py-3 text-[13px] font-medium">
                    Economic context at call time <span className="flex items-center gap-2 font-mono text-[10.5px] text-faint">defaults = training medians <ChevronDown size={14} className={`transition ${econ ? 'rotate-180' : ''}`} /></span>
                  </button>
                  <AnimatePresence>{econ && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                      <div className="space-y-5 border-t border-line p-4">{ECON.map(field)}</div>
                    </motion.div>)}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="mt-7 flex justify-between">
            <button disabled={step === 0} onClick={() => setStep(x => x - 1)} className="rounded-full px-4 py-2 text-[13px] text-muted hover:text-ink disabled:opacity-30">← Back</button>
            {step < 2 ? <button onClick={() => setStep(x => x + 1)} className="rounded-full bg-yellow px-5 py-2 text-[13px] font-semibold text-yellow-ink">Next: {STEPS[step + 1].title} →</button>
              : <span className="font-mono text-[11px] text-faint">scored live ↗</span>}
          </div>
        </div>

        {/* result */}
        <div className="lg:sticky lg:top-24">
          <motion.div layout className={`relative overflow-hidden rounded-[22px] border bg-card p-6 shadow-[var(--shadow)] md:p-7 ${yes ? 'border-ink' : 'border-line'}`}>
            <motion.span aria-hidden className="absolute inset-x-0 top-0 h-2 bg-yellow" initial={false} animate={{ scaleX: yes ? 1 : 0 }} style={{ originX: 0 }} transition={{ duration: .5 }} />
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[.16em] text-faint">
              <span>verdict</span><span className="flex items-center gap-2">{busy && <span className="h-3 w-3 animate-spin rounded-full border-2 border-current/30 border-t-current" />}{s.model}</span>
            </div>
            <AnimatePresence mode="wait">
              <motion.h2 key={res?.prediction ?? 'none'} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}
                className="mt-3 font-serif text-[46px] leading-[0.95]">
                {!res ? '…' : yes ? <>Likely to <Marker delay={.1}><em>subscribe</em></Marker>.</> : <>Unlikely to <em>subscribe</em>.</>}
              </motion.h2>
            </AnimatePresence>
            <div className="mt-4 flex items-center justify-center">{res && <Gauge value={res.probability} threshold={res.threshold} />}</div>
            {res && (
              <div className="-mt-2 text-center">
                <div className="font-grotesk text-[44px] font-bold tabular leading-none">{(res.probability * 100).toFixed(1)}%</div>
                <div className="mt-1 text-[12.5px] text-muted">model-estimated probability · call if ≥ {(res.threshold * 100).toFixed(0)}%</div>
              </div>
            )}
            {err && <p className="mt-3 text-[13px] text-bad">{err}</p>}
            {res?.warnings.length ? <div className="mt-4 flex gap-2 rounded-xl border border-dashed border-current/40 p-3 text-[12.5px]"><TriangleAlert size={15} className="shrink-0" />{res.warnings.join('; ')}. The model is extrapolating here.</div> : null}
          </motion.div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
            The threshold is low because only ~11% of customers subscribe. It was tuned for F1, so on held-out customers {(s.test_metrics.precision * 100).toFixed(0)}% of predicted "yes" really
            subscribed and the model found {(s.test_metrics.recall * 100).toFixed(0)}% of subscribers. The probability is an estimate from 2008–2010 campaigns, not a guarantee.
          </p>
        </div>
      </div>
    </>
  )
}

function Label({ label, hint, value }: { label: string; hint?: string; value?: string }) {
  return <div className="mb-2 flex items-baseline justify-between gap-3"><span className="text-[13px] font-medium" title={hint}>{label}</span>{value && <span className="font-grotesk text-[15px] font-bold tabular">{value}</span>}</div>
}

function Segmented({ label, hint, options, value, onChange, names }: { label: string; hint?: string; options: string[]; value: string; onChange: (v: string) => void; names?: Record<string, string> }) {
  const id = useMemo(() => Math.random().toString(36).slice(2), [])
  return (
    <div><Label label={label} hint={hint} />
      <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-line bg-paper p-1">
        {options.map(o => (
          <button key={o} role="radio" aria-checked={value === o} onClick={() => onChange(o)} className="relative flex-1 rounded-lg px-2 py-2 text-[12.5px]">
            {value === o && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-yellow ring-1 ring-ink/70" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
            <span className={`relative ${value === o ? 'font-semibold text-yellow-ink' : 'text-muted'}`}>{names?.[o] ?? o}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SelectField({ label, hint, options, value, onChange }: { label: string; hint?: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div><Label label={label} hint={hint} />
      <div className="flex flex-wrap gap-1.5">
        {options.map(o => (
          <button key={o} onClick={() => onChange(o)} className={`rounded-full border px-3 py-1.5 text-[12.5px] transition ${value === o ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-ink-2 hover:border-line-2'}`}>{o}</button>
        ))}
      </div>
    </div>
  )
}

function Slider({ label, hint, min, max, step, value, onChange }: { label: string; hint?: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  const pct = ((value - min) / (max - min || 1)) * 100
  return (
    <div><Label label={label} hint={hint} value={step < 1 ? value.toFixed(3) : String(value)} />
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-paper-2" />
        <div className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-ink" style={{ width: `${pct}%` }} />
        <div className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-yellow shadow" style={{ left: `${pct}%` }} />
        <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="absolute inset-0 w-full cursor-pointer opacity-0" />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-faint"><span>{min}</span><span>{max}</span></div>
    </div>
  )
}
