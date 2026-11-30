import { motion } from 'motion/react'
import { scaleLinear } from 'd3-scale'

type P = { feature: string; importance_mean: number; importance_std: number }

/** Lollipop chart with ±1 std whiskers; the top features are filled with the accent. */
export function Lollipop({ data, top = 6 }: { data: P[]; top?: number }) {
  const rows = [...data].sort((a, b) => b.importance_mean - a.importance_mean)
  const rowH = 26, W = 560, m = { t: 8, r: 24, b: 28, l: 150 }, H = m.t + m.b + rows.length * rowH
  const lo = Math.min(0, ...rows.map(r => r.importance_mean - r.importance_std))
  const x = scaleLinear().domain([lo, Math.max(...rows.map(r => r.importance_mean + r.importance_std))]).range([m.l, W - m.r]).nice()
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Permutation importance by feature">
      <line x1={x(0)} x2={x(0)} y1={m.t} y2={H - m.b} stroke="var(--line-2)" />
      {x.ticks(4).map(t => <text key={t} x={x(t)} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--faint)" className="font-mono">{t}</text>)}
      {rows.map((r, i) => {
        const cy = m.t + i * rowH + rowH / 2, hot = i < top
        return (
          <g key={r.feature}>
            <text x={m.l - 12} y={cy} dy="4" textAnchor="end" fontSize="12" fill={hot ? 'var(--ink)' : 'var(--muted)'} fontWeight={hot ? 600 : 400} className="font-mono">{r.feature}</text>
            <line x1={x(r.importance_mean - r.importance_std)} x2={x(r.importance_mean + r.importance_std)} y1={cy} y2={cy} stroke="var(--faint)" strokeWidth="1" />
            <motion.line x1={x(0)} y1={cy} y2={cy} stroke={hot ? 'var(--ink)' : 'var(--line-2)'} strokeWidth="1.6"
              initial={{ x2: x(0) }} whileInView={{ x2: x(r.importance_mean) }} viewport={{ once: true }} transition={{ duration: .7, delay: i * .03 }} />
            <motion.circle cy={cy} r={hot ? 6 : 4} fill={hot ? 'var(--yellow)' : 'var(--card)'} stroke="var(--ink)" strokeWidth="1.4"
              initial={{ cx: x(0) }} whileInView={{ cx: x(r.importance_mean) }} viewport={{ once: true }} transition={{ duration: .7, delay: i * .03 }} />
          </g>
        )
      })}
    </svg>
  )
}
