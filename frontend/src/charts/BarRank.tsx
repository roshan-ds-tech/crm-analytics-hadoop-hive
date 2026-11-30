import { motion } from 'motion/react'

type P = { label: string; rate: number; customers?: number; note?: string }

/** Ranked horizontal bars on a full-width track (rate), with the group size as a footnote. */
export function BarRank({ data, overall, unit = '%', sort = true }: { data: P[]; overall?: number; unit?: string; sort?: boolean }) {
  const rows = sort ? [...data].sort((a, b) => b.rate - a.rate) : data
  const max = Math.max(...rows.map(d => d.rate), overall ?? 0) * 1.08
  return (
    <div className="space-y-2.5">
      {rows.map((d, i) => (
        <div key={d.label} className="group grid grid-cols-[minmax(90px,170px)_1fr_64px] items-center gap-3">
          <div className="truncate text-[13px] text-ink-2" title={d.label}>{d.label}</div>
          <div className="relative h-7 rounded-md bg-paper-2">
            {overall != null && <span className="absolute inset-y-[-4px] w-px bg-ink/50" style={{ left: `${(overall / max) * 100}%` }} />}
            <motion.div className="absolute inset-y-0 left-0 rounded-md border border-ink/70 bg-yellow"
              initial={{ width: 0 }} whileInView={{ width: `${(d.rate / max) * 100}%` }} viewport={{ once: true }}
              transition={{ duration: .9, delay: i * .05, ease: [0.16, 1, 0.3, 1] }} />
            {d.customers != null && <span className="absolute inset-y-0 right-2 flex items-center font-mono text-[10.5px] text-faint opacity-0 transition group-hover:opacity-100">
              n = {d.customers.toLocaleString()}</span>}
          </div>
          <div className="text-right font-grotesk text-[14px] font-bold tabular">{d.rate.toFixed(1)}{unit}</div>
        </div>
      ))}
      {overall != null && <div className="pt-1 text-right font-mono text-[10.5px] text-faint">vertical rule = overall {overall.toFixed(1)}%</div>}
    </div>
  )
}
