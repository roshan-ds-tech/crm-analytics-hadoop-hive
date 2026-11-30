import { motion } from 'motion/react'
import { scaleLinear, scaleSqrt } from 'd3-scale'
import { useState } from 'react'
import { Tip, TipRow } from './Tip'

type P = { label: string; rate: number; customers: number }

/** Dot plot: position = subscription rate, bubble area = number of customers. */
export function BubbleRate({ data, overall }: { data: P[]; overall?: number }) {
  const [hi, setHi] = useState<number | null>(null)
  const rows = [...data].sort((a, b) => b.rate - a.rate)
  const rowH = 34, W = 640, m = { t: 24, r: 40, b: 30, l: 150 }, H = m.t + m.b + rows.length * rowH
  const x = scaleLinear().domain([0, Math.max(...rows.map(d => d.rate)) * 1.1]).range([m.l, W - m.r]).nice()
  const r = scaleSqrt().domain([0, Math.max(...rows.map(d => d.customers))]).range([3, 16])
  const h = hi != null ? rows[hi] : null
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Subscription rate and size by group">
        {x.ticks(5).map(t => <g key={t}><line x1={x(t)} x2={x(t)} y1={m.t - 8} y2={H - m.b} stroke="var(--line)" />
          <text x={x(t)} y={H - m.b + 18} textAnchor="middle" fontSize="11" fill="var(--faint)" className="font-mono">{t}%</text></g>)}
        {overall != null && <line x1={x(overall)} x2={x(overall)} y1={m.t - 8} y2={H - m.b} stroke="var(--ink)" strokeDasharray="3 4" opacity=".5" />}
        {rows.map((d, i) => {
          const cy = m.t + i * rowH + rowH / 2
          return (
            <g key={d.label} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>
              <rect x={0} y={cy - rowH / 2} width={W} height={rowH} fill={hi === i ? 'var(--paper-2)' : 'transparent'} rx="6" />
              <text x={m.l - 14} y={cy} dy="4" textAnchor="end" fontSize="13" fill="var(--ink-2)">{d.label}</text>
              <motion.line x1={x(0)} y1={cy} y2={cy} stroke="var(--line-2)" strokeWidth="1.5"
                initial={{ x2: x(0) }} whileInView={{ x2: x(d.rate) }} viewport={{ once: true }} transition={{ duration: .8, delay: i * .04 }} />
              <motion.circle cy={cy} r={r(d.customers)} fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.4" fillOpacity=".9"
                initial={{ cx: x(0), scale: 0 }} whileInView={{ cx: x(d.rate), scale: 1 }} viewport={{ once: true }} transition={{ duration: .8, delay: i * .04, ease: [0.16, 1, 0.3, 1] }} />
              <text x={x(d.rate) + r(d.customers) + 6} y={cy} dy="4" fontSize="11.5" fontWeight="600" fill="var(--ink)" className="font-mono">{d.rate.toFixed(1)}%</text>
            </g>
          )
        })}
      </svg>
      {h && <Tip show x={(x(h.rate) / W) * 100} y={((m.t + hi! * rowH + 6) / H) * 100}>
        <div className="mb-1 font-semibold">{h.label}</div><TipRow k="rate" v={`${h.rate.toFixed(2)}%`} /><TipRow k="customers" v={h.customers.toLocaleString()} />
      </Tip>}
      <div className="mt-1 text-right font-mono text-[10.5px] text-faint">bubble area = number of customers</div>
    </div>
  )
}
