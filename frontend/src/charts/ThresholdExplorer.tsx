import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Confusion } from './Confusion'

/** Drag the decision threshold and re-score the held-out test set live (all computed in the browser). */
export function ThresholdExplorer({ prob, actual, tuned }: { prob: number[]; actual: number[]; tuned: number }) {
  const [t, setT] = useState(tuned)
  const bins = 40
  const hist = useMemo(() => {
    const yes = new Array(bins).fill(0), no = new Array(bins).fill(0)
    prob.forEach((p, i) => { const b = Math.min(bins - 1, Math.floor(p * bins)); (actual[i] ? yes : no)[b]++ })
    return { yes, no, max: Math.max(...yes, ...no) }
  }, [prob, actual])
  const s = useMemo(() => {
    let tp = 0, fp = 0, fn = 0, tn = 0
    prob.forEach((p, i) => { const pred = p >= t; if (actual[i]) { if (pred) tp++; else fn++ } else { if (pred) fp++; else tn++ } })
    const precision = tp / (tp + fp || 1), recall = tp / (tp + fn || 1)
    return { tp, fp, fn, tn, precision, recall, f1: (2 * precision * recall) / (precision + recall || 1), accuracy: (tp + tn) / prob.length, calls: tp + fp }
  }, [prob, actual, t])
  const W = 640, H = 200, mid = 110, h = (v: number) => (Math.sqrt(v) / Math.sqrt(hist.max)) * 92
  const bw = W / bins
  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div>
        <div className="relative select-none">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Distribution of predicted probabilities by actual outcome">
            {hist.no.map((v, i) => <rect key={`n${i}`} x={i * bw + 1} width={bw - 2} y={mid - h(v)} height={h(v)} rx="2" fill="var(--faint)" opacity={(i + .5) / bins >= t ? .9 : .35} />)}
            {hist.yes.map((v, i) => <rect key={`y${i}`} x={i * bw + 1} width={bw - 2} y={mid + 2} height={h(v)} rx="2" fill="var(--yellow)" stroke="var(--ink)" strokeWidth=".6" opacity={(i + .5) / bins >= t ? 1 : .35} />)}
            <line x1={0} x2={W} y1={mid + 1} y2={mid + 1} stroke="var(--line-2)" />
            <text x={4} y={14} fontSize="10.5" fill="var(--muted)" className="font-mono">actual NO ↑ (√ scale)</text>
            <text x={4} y={H - 4} fontSize="10.5" fill="var(--muted)" className="font-mono">actual YES ↓</text>
            <motion.g animate={{ x: t * W }} transition={{ type: 'spring', stiffness: 500, damping: 40 }}>
              <line y1={0} y2={H} stroke="var(--ink)" strokeWidth="2" />
              <rect x={-26} y={mid - 11} width={52} height={22} rx="11" fill="var(--ink)" />
              <text y={mid + 4} textAnchor="middle" fontSize="11.5" fill="var(--paper)" className="font-mono">{t.toFixed(2)}</text>
            </motion.g>
          </svg>
          <input type="range" min={0.02} max={0.9} step={0.01} value={t} onChange={e => setT(+e.target.value)} aria-label="Decision threshold"
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-muted">
          <span>0.0 · call everyone</span>
          <button onClick={() => setT(tuned)} className="rounded-full border border-line px-2.5 py-1 text-ink-2 hover:border-ink">reset to tuned {tuned.toFixed(2)}</button>
          <span>call no one · 1.0</span>
        </div>
        <p className="mt-4 rounded-xl bg-paper-2 p-3.5 text-[13.5px] leading-relaxed text-ink-2">
          At threshold <b className="tabular">{t.toFixed(2)}</b> the bank would call <b className="tabular">{s.calls.toLocaleString()}</b> of {prob.length.toLocaleString()} held-out
          customers and reach <b className="tabular">{s.tp.toLocaleString()}</b> of the {(s.tp + s.fn).toLocaleString()} who subscribe: <b>{(s.precision * 100).toFixed(1)}%</b> of calls succeed,
          versus {((s.tp + s.fn) / prob.length * 100).toFixed(1)}% if it called at random.
        </p>
      </div>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {[['Precision', s.precision], ['Recall', s.recall], ['F1', s.f1], ['Accuracy', s.accuracy]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl border border-line bg-paper p-3">
              <div className="font-mono text-[10px] uppercase tracking-[.14em] text-faint">{k}</div>
              <div className="font-grotesk text-[24px] font-bold tabular">{((v as number) * 100).toFixed(1)}%</div>
              <div className="h-1 rounded-full bg-paper-2"><motion.div className="h-full rounded-full bg-ink" animate={{ width: `${(v as number) * 100}%` }} /></div>
            </div>
          ))}
        </div>
        <Confusion cm={s} compact />
      </div>
    </div>
  )
}
