import { motion } from 'motion/react'

/** 2×2 confusion tiles; the bar under each count shows its share of the actual class. */
export function Confusion({ cm, compact = false }: { cm: { tn: number; fp: number; fn: number; tp: number }; compact?: boolean }) {
  const actualNo = cm.tn + cm.fp, actualYes = cm.fn + cm.tp
  const tiles = [
    { k: 'TN', v: cm.tn, of: actualNo, d: 'correct no', good: true },
    { k: 'FP', v: cm.fp, of: actualNo, d: 'called, said no', good: false },
    { k: 'FN', v: cm.fn, of: actualYes, d: 'missed buyer', good: false },
    { k: 'TP', v: cm.tp, of: actualYes, d: 'found buyer', good: true, hero: true },
  ]
  return (
    <div className="grid grid-cols-[auto_1fr_1fr] gap-2 text-[12px]">
      <span /><span className="text-center font-mono text-[10px] uppercase tracking-[.14em] text-faint">predicted no</span>
      <span className="text-center font-mono text-[10px] uppercase tracking-[.14em] text-faint">predicted yes</span>
      {[0, 1].map(r => (
        <div key={r} className="contents">
          <span className="flex items-center font-mono text-[10px] uppercase tracking-[.14em] text-faint [writing-mode:vertical-rl] rotate-180">{r ? 'actual yes' : 'actual no'}</span>
          {tiles.slice(r * 2, r * 2 + 2).map((t, i) => (
            <motion.div key={t.k} initial={{ opacity: 0, scale: .9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: (r * 2 + i) * .08 }}
              className={`rounded-xl border p-3 ${t.hero ? 'border-ink bg-yellow text-yellow-ink' : t.good ? 'border-line bg-paper' : 'border-dashed border-line-2 bg-card'}`}>
              <div className="flex items-baseline justify-between"><span className="font-mono text-[11px] font-semibold">{t.k}</span>
                {!compact && <span className={`text-[10.5px] ${t.hero ? 'opacity-70' : 'text-faint'}`}>{t.d}</span>}</div>
              <div className={`font-grotesk font-bold tabular ${compact ? 'text-[20px]' : 'text-[26px]'}`}>{t.v.toLocaleString()}</div>
              <div className={`mt-1.5 h-1 rounded-full ${t.hero ? 'bg-yellow-ink/15' : 'bg-paper-2'}`}>
                <div className={`h-full rounded-full ${t.hero ? 'bg-yellow-ink' : 'bg-ink/70'}`} style={{ width: `${(t.v / t.of) * 100}%` }} />
              </div>
              <div className={`mt-1 font-mono text-[10px] ${t.hero ? 'opacity-70' : 'text-faint'}`}>{((t.v / t.of) * 100).toFixed(1)}% of {r ? 'subscribers' : 'non-subscribers'}</div>
            </motion.div>
          ))}
        </div>
      ))}
    </div>
  )
}
