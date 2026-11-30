import { motion } from 'motion/react'

type P = { feature: string; min: number; max: number; mean: number; median: number; std: number }

/** One strip per numeric column: min–max span, ±1 std band around the mean, median marker. */
export function RangeStrips({ data }: { data: P[] }) {
  const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))
  return (
    <div className="space-y-4">
      {data.map((d, i) => {
        const span = d.max - d.min || 1, pos = (v: number) => `${Math.min(100, Math.max(0, ((v - d.min) / span) * 100))}%`
        return (
          <div key={d.feature} className="grid grid-cols-[minmax(120px,210px)_1fr] items-center gap-4">
            <div className="truncate font-mono text-[12px] text-ink-2" title={d.feature}>{d.feature}</div>
            <div>
              <div className="relative h-6">
                <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-2" />
                <motion.div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-yellow/70 ring-1 ring-ink/40"
                  style={{ left: pos(d.mean - d.std) }} initial={{ width: 0 }} whileInView={{ width: `calc(${pos(d.mean + d.std)} - ${pos(d.mean - d.std)})` }}
                  viewport={{ once: true }} transition={{ duration: .8, delay: i * .05 }} />
                <span className="absolute top-0 h-6 w-[2px] -translate-x-1/2 bg-ink" style={{ left: pos(d.mean) }} title={`mean ${fmt(d.mean)}`} />
                <span className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-ink bg-card" style={{ left: pos(d.median) }} title={`median ≈ ${fmt(d.median)}`} />
              </div>
              <div className="mt-0.5 flex justify-between font-mono text-[10.5px] text-faint"><span>{fmt(d.min)}</span><span>mean {fmt(d.mean)} · σ {fmt(d.std)}</span><span>{fmt(d.max)}</span></div>
            </div>
          </div>
        )
      })}
      <div className="flex gap-5 pt-1 font-mono text-[10.5px] text-faint">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-yellow/70 ring-1 ring-ink/40" /> mean ± 1σ</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-[2px] bg-ink" /> mean</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rotate-45 border border-ink" /> approx. median</span>
      </div>
    </div>
  )
}
