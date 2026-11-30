import { motion } from 'motion/react'
import { scaleLinear } from 'd3-scale'
import { line } from 'd3-shape'
import { useState } from 'react'

type Curve = { name: string; x: number[]; y: number[]; label: string }
export const MODEL_STYLE: Record<string, { stroke: string; dash?: string }> = {
  'Random Forest': { stroke: 'var(--yellow)' },
  'Logistic Regression': { stroke: 'var(--ink)', dash: '6 4' },
  'Decision Tree': { stroke: 'var(--faint)', dash: '2 3' },
}

/** Animated curve chart (ROC or PR). Lines differ by colour *and* dash pattern. */
export function CurveChart({ curves, xLabel, yLabel, diagonal, baseline, focus }:
  { curves: Curve[]; xLabel: string; yLabel: string; diagonal?: boolean; baseline?: number; focus?: string }) {
  const [hover, setHover] = useState<string | null>(null)
  const W = 460, H = 380, m = { t: 16, r: 16, b: 46, l: 48 }
  const x = scaleLinear().domain([0, 1]).range([m.l, W - m.r]), y = scaleLinear().domain([0, 1]).range([H - m.b, m.t])
  const active = hover ?? focus
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${yLabel} versus ${xLabel}`}>
        {[0, .25, .5, .75, 1].map(t => <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={m.t} y2={H - m.b} stroke="var(--line)" /><line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={x(t)} y={H - m.b + 16} textAnchor="middle" fontSize="10.5" fill="var(--faint)" className="font-mono">{t}</text>
          <text x={m.l - 8} y={y(t)} dy="4" textAnchor="end" fontSize="10.5" fill="var(--faint)" className="font-mono">{t}</text></g>)}
        <text x={(m.l + W - m.r) / 2} y={H - 8} textAnchor="middle" fontSize="11.5" fill="var(--muted)">{xLabel}</text>
        <text transform={`translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11.5" fill="var(--muted)">{yLabel}</text>
        {diagonal && <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke="var(--faint)" strokeDasharray="2 5" />}
        {baseline != null && <g><line x1={x(0)} x2={x(1)} y1={y(baseline)} y2={y(baseline)} stroke="var(--faint)" strokeDasharray="2 5" />
          <text x={x(1)} y={y(baseline) - 6} textAnchor="end" fontSize="10.5" fill="var(--muted)" className="font-mono">random = {baseline.toFixed(3)}</text></g>}
        {curves.map((c, i) => {
          const pts = c.x.map((v, j) => [x(v), y(c.y[j])] as [number, number])
          const st = MODEL_STYLE[c.name] ?? { stroke: 'var(--ink)' }
          const dim = active && active !== c.name
          return <motion.path key={c.name} d={line()(pts)!} fill="none" stroke={st.stroke} strokeDasharray={st.dash}
            strokeWidth={c.name === 'Random Forest' ? 3 : 2} opacity={dim ? .25 : 1}
            initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, delay: i * .25 }}
            style={c.name === 'Random Forest' ? { filter: 'drop-shadow(0 0 0.6px var(--ink))' } : undefined} />
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-2">
        {curves.map(c => {
          const st = MODEL_STYLE[c.name] ?? { stroke: 'var(--ink)' }
          return <button key={c.name} onMouseEnter={() => setHover(c.name)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(c.name)} onBlur={() => setHover(null)}
            className="flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11.5px] text-ink-2 hover:border-line-2">
            <svg width="22" height="6"><line x1="0" x2="22" y1="3" y2="3" stroke={st.stroke} strokeDasharray={st.dash} strokeWidth="3" /></svg>{c.label}</button>
        })}
      </div>
    </div>
  )
}
