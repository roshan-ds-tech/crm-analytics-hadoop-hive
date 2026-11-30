import { motion } from 'motion/react'

type Row = { metric: string; no: number; yes: number; fmt?: (v: number) => string }

/** Mirror bars: non-subscribers grow left, subscribers right; each row normalised to its own max. */
export function Mirror({ rows }: { rows: Row[] }) {
  return (
    <div>
      <div className="mb-3 grid grid-cols-[1fr_150px_1fr] items-center text-[11px] font-mono uppercase tracking-[.14em] text-faint">
        <span className="text-right">no · did not subscribe</span><span /><span>yes · subscribed</span>
      </div>
      <div className="space-y-2">
        {rows.map((r, i) => {
          const max = Math.max(r.no, r.yes) || 1, f = r.fmt ?? ((v: number) => v.toLocaleString())
          return (
            <div key={r.metric} className="grid grid-cols-[1fr_150px_1fr] items-center gap-2">
              <div className="relative flex h-8 items-center justify-end">
                <motion.div className="absolute right-0 h-full rounded-l-md bg-faint/40" initial={{ width: 0 }} whileInView={{ width: `${(r.no / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: .8, delay: i * .06 }} />
                <span className="relative pr-2 font-grotesk text-[13px] font-semibold tabular">{f(r.no)}</span>
              </div>
              <div className="text-center text-[12px] leading-tight text-muted">{r.metric}</div>
              <div className="relative flex h-8 items-center">
                <motion.div className="absolute left-0 h-full rounded-r-md border border-ink/60 bg-yellow" initial={{ width: 0 }} whileInView={{ width: `${(r.yes / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: .8, delay: i * .06 }} />
                <span className="relative pl-2 font-grotesk text-[13px] font-semibold tabular">{f(r.yes)}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
