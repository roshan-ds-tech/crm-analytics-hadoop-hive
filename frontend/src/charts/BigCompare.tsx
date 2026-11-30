import { motion } from 'motion/react'
import { NumberTicker } from '../components/NumberTicker'

type P = { label: string; rate: number; customers: number; caption?: string }

/** A few groups shown as big numbers with a fill gauge; the leader is highlighted. */
export function BigCompare({ data }: { data: P[] }) {
  const best = Math.max(...data.map(d => d.rate))
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {data.map((d, i) => (
        <div key={d.label} className={`relative overflow-hidden rounded-2xl border p-4 ${d.rate === best ? 'border-ink bg-yellow text-yellow-ink' : 'border-line bg-paper'}`}>
          <div className={`font-mono text-[10.5px] uppercase tracking-[.16em] ${d.rate === best ? 'opacity-70' : 'text-faint'}`}>{d.label}</div>
          <div className="mt-3 font-grotesk text-[42px] font-bold leading-none tracking-tight"><NumberTicker value={d.rate} decimals={1} suffix="%" /></div>
          <div className={`mt-1 text-[12px] ${d.rate === best ? 'opacity-75' : 'text-muted'}`}>{d.caption ?? `of ${d.customers.toLocaleString()} customers subscribed`}</div>
          <div className={`mt-4 h-1.5 rounded-full ${d.rate === best ? 'bg-yellow-ink/15' : 'bg-paper-2'}`}>
            <motion.div className={`h-full rounded-full ${d.rate === best ? 'bg-yellow-ink' : 'bg-ink'}`} initial={{ width: 0 }} whileInView={{ width: `${d.rate}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: .2 + i * .1 }} />
          </div>
        </div>
      ))}
    </div>
  )
}
