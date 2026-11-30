import { motion } from 'motion/react'
import { scaleBand, scaleLinear } from 'd3-scale'

type P = { label: string; rate: number; customers: number }

/** Two aligned strips sharing the month axis (no dual axis): call volume above, conversion below. */
export function MonthStrip({ data }: { data: P[] }) {
  const W = 680, top = 120, gap = 34, bottom = 120, m = { l: 56, r: 12 }, H = top + gap + bottom + 26
  const x = scaleBand<string>().domain(data.map(d => d.label)).range([m.l, W - m.r]).padding(.22)
  const v = scaleLinear().domain([0, Math.max(...data.map(d => d.customers))]).range([top, 8])
  const r = scaleLinear().domain([0, Math.max(...data.map(d => d.rate)) * 1.12]).range([top + gap + bottom, top + gap + 10])
  const cx = (d: P) => x(d.label)! + x.bandwidth() / 2
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Calls and conversion by month">
      <text x={0} y={18} fontSize="10.5" fill="var(--faint)" className="font-mono">CALLS</text>
      <text x={0} y={top + gap + 22} fontSize="10.5" fill="var(--faint)" className="font-mono">RATE</text>
      {data.map((d, i) => (
        <g key={d.label}>
          <motion.rect x={x(d.label)} width={x.bandwidth()} rx="4" fill="var(--faint)" fillOpacity=".55"
            initial={{ y: top, height: 0 }} whileInView={{ y: v(d.customers), height: top - v(d.customers) }} viewport={{ once: true }} transition={{ delay: i * .05, duration: .7 }} />
          <text x={cx(d)} y={v(d.customers) - 5} textAnchor="middle" fontSize="10" fill="var(--muted)" className="font-mono">{d.customers >= 1000 ? `${(d.customers / 1000).toFixed(1)}k` : d.customers}</text>
          <line x1={cx(d)} x2={cx(d)} y1={top + gap + bottom} y2={r(d.rate)} stroke="var(--line-2)" />
          <motion.circle cx={cx(d)} cy={r(d.rate)} fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.5"
            initial={{ r: 0 }} whileInView={{ r: 4 + d.rate / 6 }} viewport={{ once: true }} transition={{ delay: .5 + i * .05, type: 'spring' }} />
          <text x={cx(d)} y={r(d.rate) - 4 - (4 + d.rate / 6)} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)" className="font-grotesk">{Math.round(d.rate)}%</text>
          <text x={cx(d)} y={H - 4} textAnchor="middle" fontSize="12" fill="var(--ink-2)" className="font-mono uppercase">{d.label}</text>
        </g>
      ))}
      <line x1={m.l} x2={W - m.r} y1={top} y2={top} stroke="var(--line-2)" />
      <line x1={m.l} x2={W - m.r} y1={top + gap + bottom} y2={top + gap + bottom} stroke="var(--line-2)" />
    </svg>
  )
}
