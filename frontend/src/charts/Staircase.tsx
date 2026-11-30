import { motion } from 'motion/react'
import { scaleBand, scaleLinear } from 'd3-scale'
import { line, curveStepAfter } from 'd3-shape'

type P = { label: string; rate: number; customers?: number }

/** Columns with a stepped rate line: shows a steady decline (or climb) across ordered buckets. */
export function Staircase({ data, overall, xLabel }: { data: P[]; overall?: number; xLabel?: string }) {
  const W = 640, H = 290, m = { t: 30, r: 20, b: 52, l: 40 }
  const x = scaleBand<string>().domain(data.map(d => d.label)).range([m.l, W - m.r]).padding(.18)
  const y = scaleLinear().domain([0, Math.max(...data.map(d => d.rate)) * 1.18]).range([H - m.b, m.t]).nice()
  const pts = data.map(d => ({ x: x(d.label)!, y: y(d.rate) }))
  pts.push({ x: x(data[data.length - 1].label)! + x.bandwidth(), y: y(data[data.length - 1].rate) })
  const step = line<{ x: number; y: number }>().x(p => p.x).y(p => p.y).curve(curveStepAfter)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Rate by ordered bucket">
      {y.ticks(4).map(t => <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
        <text x={m.l - 8} y={y(t)} dy="4" textAnchor="end" fontSize="11" fill="var(--faint)" className="font-mono">{t}%</text></g>)}
      {data.map((d, i) => (
        <g key={d.label}>
          <motion.rect x={x(d.label)} width={x.bandwidth()} rx="6" fill="var(--yellow)" fillOpacity={.25 + .75 * (d.rate / Math.max(...data.map(v => v.rate)))}
            initial={{ y: H - m.b, height: 0 }} whileInView={{ y: y(d.rate), height: H - m.b - y(d.rate) }} viewport={{ once: true }}
            transition={{ duration: .8, delay: i * .08, ease: [0.16, 1, 0.3, 1] }} />
          <text x={x(d.label)! + x.bandwidth() / 2} y={y(d.rate) - 10} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)" className="font-grotesk">{d.rate.toFixed(1)}%</text>
          <text x={x(d.label)! + x.bandwidth() / 2} y={H - m.b + 20} textAnchor="middle" fontSize="12" fill="var(--ink-2)">{d.label}</text>
          {d.customers != null && <text x={x(d.label)! + x.bandwidth() / 2} y={H - m.b + 36} textAnchor="middle" fontSize="10.5" fill="var(--faint)" className="font-mono">n={d.customers.toLocaleString()}</text>}
        </g>
      ))}
      <motion.path d={step(pts)!} fill="none" stroke="var(--ink)" strokeWidth="2" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.3, delay: .4 }} />
      {overall != null && <line x1={m.l} x2={W - m.r} y1={y(overall)} y2={y(overall)} stroke="var(--ink)" strokeDasharray="3 4" opacity=".45" />}
      {xLabel && <text x={W - m.r} y={m.t - 12} textAnchor="end" fontSize="11" fill="var(--faint)" className="font-mono">{xLabel}</text>}
    </svg>
  )
}
