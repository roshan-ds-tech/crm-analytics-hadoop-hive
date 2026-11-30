import { motion } from 'motion/react'
import { area, curveMonotoneX, line } from 'd3-shape'
import { scaleLinear, scalePoint, scaleSqrt } from 'd3-scale'
import { useState } from 'react'
import { Tip, TipRow } from './Tip'

type P = { label: string; rate: number; customers: number }

/** Connected rate curve over ordered groups; dot size = customers. Shows the U-shape of age. */
export function UCurve({ data, overall }: { data: P[]; overall?: number }) {
  const [hi, setHi] = useState<number | null>(null)
  const W = 640, H = 300, m = { t: 28, r: 24, b: 44, l: 40 }
  const x = scalePoint<string>().domain(data.map(d => d.label)).range([m.l, W - m.r]).padding(.4)
  const max = Math.max(...data.map(d => d.rate)) * 1.15
  const y = scaleLinear().domain([0, max]).range([H - m.b, m.t]).nice()
  const r = scaleSqrt().domain([0, Math.max(...data.map(d => d.customers))]).range([4, 18])
  const ln = line<P>().x(d => x(d.label)!).y(d => y(d.rate)).curve(curveMonotoneX)
  const ar = area<P>().x(d => x(d.label)!).y0(H - m.b).y1(d => y(d.rate)).curve(curveMonotoneX)
  const h = hi != null ? data[hi] : null
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Subscription rate by group">
        {y.ticks(4).map(t => (
          <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={m.l - 8} y={y(t)} dy="4" textAnchor="end" fontSize="11" fill="var(--faint)" className="font-mono">{t}%</text></g>
        ))}
        {overall != null && <g><line x1={m.l} x2={W - m.r} y1={y(overall)} y2={y(overall)} stroke="var(--ink)" strokeDasharray="3 4" opacity=".55" />
          <text x={W - m.r} y={y(overall) - 6} textAnchor="end" fontSize="11" fill="var(--muted)" className="font-mono">overall {overall.toFixed(1)}%</text></g>}
        <motion.path d={ar(data)!} fill="var(--yellow)" initial={{ opacity: 0 }} whileInView={{ opacity: .28 }} viewport={{ once: true }} transition={{ delay: .6, duration: .8 }} />
        <motion.path d={ln(data)!} fill="none" stroke="var(--ink)" strokeWidth="2.2"
          initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }} />
        {data.map((d, i) => (
          <g key={d.label} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} className="cursor-pointer">
            <rect x={x(d.label)! - 40} y={m.t} width={80} height={H - m.t - m.b} fill="transparent" />
            <motion.circle cx={x(d.label)} cy={y(d.rate)} r={r(d.customers)} fill="var(--yellow)" stroke="var(--ink)" strokeWidth={hi === i ? 2.5 : 1.5}
              initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ delay: .3 + i * .1, type: 'spring' }} />
            <text x={x(d.label)} y={y(d.rate) - r(d.customers) - 7} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--ink)" className="font-grotesk">{d.rate.toFixed(1)}%</text>
            <text x={x(d.label)} y={H - m.b + 22} textAnchor="middle" fontSize="12" fill="var(--muted)">{d.label}</text>
          </g>
        ))}
      </svg>
      {h && <Tip show x={(x(h.label)! / W) * 100} y={(y(h.rate) / H) * 100}>
        <div className="mb-1 font-semibold">{h.label}</div><TipRow k="rate" v={`${h.rate.toFixed(2)}%`} /><TipRow k="customers" v={h.customers.toLocaleString()} />
      </Tip>}
    </div>
  )
}
