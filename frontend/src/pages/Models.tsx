import { motion } from 'motion/react'
import { Crown, ShieldAlert } from 'lucide-react'
import { useApi } from '../lib/api'
import { Figure, PageTitle } from '../components/Figure'
import { Reveal } from '../components/Reveal'
import { ErrorNote, Loading } from '../components/ui'
import { NumberTicker } from '../components/NumberTicker'
import { CurveChart, MODEL_STYLE } from '../charts/Roc'
import { ThresholdExplorer } from '../charts/ThresholdExplorer'
import { Lollipop } from '../charts/Lollipop'
import { Confusion } from '../charts/Confusion'
import { when } from '../lib/format'

type M = { model: string; best_params: Record<string, number>; cv_mean: Record<string, number>; cv_std: Record<string, number>; threshold: number
  test: Record<string, number> & { confusion_matrix: { tn: number; fp: number; fn: number; tp: number } }
  curves: { roc: { fpr: number[]; tpr: number[] }; pr: { precision: number[]; recall: number[] } }; train_seconds: number }
type Report = { trained_at: string; rows: number; train_rows: number; test_rows: number; selected_model: string; models: M[]
  baseline: { model: string; accuracy: number }; positive_rate: { test: number }; selection_metric: string; threshold_rule: string
  excluded_fields: Record<string, string>; permutation_importance: { feature: string; importance_mean: number; importance_std: number }[]; versions: Record<string, string> }

export default function Models() {
  const { data: r, error } = useApi<Report>('/model')
  const tp = useApi<{ probability: number[]; actual: number[] }>('/model/test-predictions')
  if (error) return <ErrorNote message={error} />
  if (!r) return <Loading />
  const sel = r.models.find(m => m.model === r.selected_model)!
  const order = [...r.models].sort((a, b) => b.cv_mean.average_precision - a.cv_mean.average_precision)
  return (
    <>
      <PageTitle eyebrow="fig.03 · Models" lede={<>Three classifiers trained on {r.rows.toLocaleString()} customers exported from Hive. They were chosen by <b className="text-ink">cross-validation on training data only</b>, then scored once on {r.test_rows.toLocaleString()} held-out customers.</>}>
        Three models, <em>one</em> winner.
      </PageTitle>

      {/* podium */}
      <div className="grid gap-4 md:grid-cols-3">
        {order.map((m, i) => {
          const win = m.model === r.selected_model
          return (
            <motion.div key={m.model} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .1, type: 'spring', stiffness: 160, damping: 20 }}
              className={`relative overflow-hidden rounded-[22px] border p-6 ${win ? 'border-ink bg-ink text-paper md:-translate-y-3' : 'border-line bg-card'}`}>
              {win && <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-yellow" />}
              <div className="relative">
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[.16em] opacity-60"><span>rank {i + 1} · cv pr-auc</span>{win && <Crown size={16} className="text-yellow-ink" />}</div>
                <div className="mt-3 flex items-center gap-2"><svg width="26" height="8"><line x1="0" x2="26" y1="4" y2="4" stroke={win ? 'var(--yellow)' : MODEL_STYLE[m.model]?.stroke} strokeDasharray={MODEL_STYLE[m.model]?.dash} strokeWidth="3.5" /></svg>
                  <h3 className="font-serif text-[30px] leading-none">{m.model}</h3></div>
                <div className="mt-5 font-grotesk text-[52px] font-bold leading-none tracking-tight"><NumberTicker value={m.cv_mean.average_precision} decimals={3} /></div>
                <div className="mt-1 text-[12.5px] opacity-60">± {m.cv_std.average_precision.toFixed(3)} across 5 folds</div>
                <div className={`mt-5 grid grid-cols-3 gap-2 border-t pt-4 text-[12px] ${win ? 'border-paper/15' : 'border-line'}`}>
                  {[['ROC-AUC', m.test.roc_auc], ['Recall', m.test.recall], ['F1', m.test.f1]].map(([k, v]) => (
                    <div key={k as string}><div className="opacity-55">{k} <span className="font-mono text-[10px]">test</span></div><div className="font-grotesk text-[18px] font-bold tabular">{(v as number).toFixed(3)}</div></div>
                  ))}
                </div>
                <div className="mt-3 font-mono text-[10.5px] opacity-50">{Object.entries(m.best_params).map(([k, v]) => `${k}=${v}`).join(' · ')} · thr {m.threshold}</div>
              </div>
            </motion.div>
          )
        })}
      </div>
      <p className="mt-4 text-[13px] text-muted">Reference: <b className="text-ink">{r.baseline.model}</b> scores {(r.baseline.accuracy * 100).toFixed(1)}% accuracy but finds 0 subscribers. Every model's accuracy is about that high, so accuracy was <i>not</i> used to choose. Trained {when(r.trained_at)}.</p>

      {/* curves */}
      <div className="mt-14 grid gap-5 lg:grid-cols-2">
        <Reveal><Figure fig="03.1" title="ROC curve" caption="How well each model ranks a subscriber above a non-subscriber. The dotted diagonal is random guessing." source={`test set · ${r.test_rows.toLocaleString()} customers`}>
          <CurveChart diagonal focus={r.selected_model} xLabel="false positive rate" yLabel="true positive rate"
            curves={r.models.map(m => ({ name: m.model, x: m.curves.roc.fpr, y: m.curves.roc.tpr, label: `${m.model} · ${m.test.roc_auc.toFixed(3)}` }))} />
        </Figure></Reveal>
        <Reveal delay={.06}><Figure fig="03.2" title="Precision–recall curve" caption="The better view when positives are rare: random guessing would sit at the base rate." source="test set · average precision in legend">
          <CurveChart baseline={r.positive_rate.test} focus={r.selected_model} xLabel="recall" yLabel="precision"
            curves={r.models.map(m => ({ name: m.model, x: m.curves.pr.recall, y: m.curves.pr.precision, label: `${m.model} · ${m.test.average_precision.toFixed(3)}` }))} />
        </Figure></Reveal>
      </div>

      {/* threshold explorer */}
      <Reveal className="mt-5"><Figure fig="03.3" title={<>Drag the <em>threshold</em>.</>}
        caption={<>Every held-out customer, scored by the {r.selected_model}. Move the line to choose who gets a call: precision, recall and the confusion matrix are recomputed in your browser. The tuned threshold ({sel.threshold}) maximises F1 on cross-validated training predictions.</>}
        source="data: /api/model/test-predictions (held-out probabilities)">
        {tp.data ? <ThresholdExplorer prob={tp.data.probability} actual={tp.data.actual} tuned={sel.threshold} /> : tp.error ? <ErrorNote message={tp.error} /> : <Loading />}
      </Figure></Reveal>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Reveal><Figure fig="03.4" title="What the model listens to" caption="Permutation importance: how much the test PR-AUC drops when a column is shuffled. Whiskers show ±1 standard deviation over 5 repeats." source={`${r.selected_model} · test set`}>
          <Lollipop data={r.permutation_importance} />
        </Figure></Reveal>
        <div className="flex flex-col gap-5">
          <Reveal delay={.06}><Figure fig="03.5" title="Selected model, tuned threshold" source={`${r.selected_model} · threshold ${sel.threshold}`}>
            <Confusion cm={sel.test.confusion_matrix} />
          </Figure></Reveal>
          <Reveal delay={.1}>
            <div className="rounded-[20px] border-2 border-dashed border-line-2 p-6">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[.16em] text-bad"><ShieldAlert size={14} /> leakage control</div>
              {Object.entries(r.excluded_fields).map(([k, v]) => (
                <p key={k} className="mt-3 text-[13.5px] leading-relaxed text-ink-2"><code className="rounded bg-yellow px-1.5 py-0.5 font-mono text-[12px] text-yellow-ink">{k}</code> {v}</p>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
      <p className="mt-6 font-mono text-[11px] text-faint">{Object.entries(r.versions).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>
    </>
  )
}
