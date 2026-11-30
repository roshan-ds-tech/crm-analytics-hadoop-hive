import { motion } from 'motion/react'

/** 10×10 waffle: each square = 1% of customers. */
export function Waffle({ yesPct, yes, no }: { yesPct: number; yes: number; no: number }) {
  const filled = Math.round(yesPct)
  return (
    <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
      <div className="grid w-[220px] shrink-0 grid-cols-10 gap-[5px]" role="img" aria-label={`${yesPct}% of customers subscribed`}>
        {Array.from({ length: 100 }, (_, i) => {
          const on = i >= 100 - filled
          return (
            <motion.span key={i} initial={{ scale: 0, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }}
              transition={{ delay: (on ? 0.6 : 0) + (i % 10) * 0.012 + Math.floor(i / 10) * 0.03, type: 'spring', stiffness: 400, damping: 22 }}
              className={`aspect-square rounded-[4px] ${on ? 'bg-yellow ring-1 ring-ink/80' : 'bg-paper-2'}`} />
          )
        })}
      </div>
      <div className="space-y-3">
        <div><div className="font-grotesk text-[44px] font-bold leading-none tracking-tight tabular">{yesPct.toFixed(1)}%</div>
          <div className="mt-1 text-[13px] text-muted">said <b className="text-ink">yes</b> · {yes.toLocaleString()} customers</div></div>
        <div className="flex items-center gap-2 text-[12px] text-muted"><span className="h-3 w-3 rounded-[3px] bg-paper-2 ring-1 ring-line" /> no · {no.toLocaleString()}</div>
        <div className="flex items-center gap-2 text-[12px] text-muted"><span className="h-3 w-3 rounded-[3px] bg-yellow ring-1 ring-ink/80" /> yes · 1 square = 1%</div>
      </div>
    </div>
  )
}
