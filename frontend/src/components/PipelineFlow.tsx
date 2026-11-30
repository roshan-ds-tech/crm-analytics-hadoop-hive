import { motion, useReducedMotion } from 'motion/react'

type Stage = { k: string; title: string; sub: string }

/** Hero illustration: a data packet travels CSV → HDFS → Hive → ML → Dashboard, lighting each stage. */
export function PipelineFlow({ stages }: { stages: Stage[] }) {
  const reduce = useReducedMotion()
  const n = stages.length
  const W = 1000, H = 220, pad = 80
  const xs = stages.map((_, i) => pad + (i * (W - 2 * pad)) / (n - 1))
  const y = 92
  const cycle = 6.5
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Data pipeline: CSV to HDFS to Hive to machine learning to dashboard">
        <defs>
          <linearGradient id="trail" x1="0" x2="1"><stop offset="0" stopColor="var(--yellow)" stopOpacity="0" /><stop offset="1" stopColor="var(--yellow)" /></linearGradient>
        </defs>
        <line x1={xs[0]} x2={xs[n - 1]} y1={y} y2={y} stroke="var(--line-2)" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
        <motion.line x1={xs[0]} y1={y} y2={y} stroke="var(--ink)" strokeWidth="2"
          initial={{ x2: xs[0] }} animate={{ x2: xs[n - 1] }} transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1], delay: .3 }} />
        {!reduce && (
          <motion.g initial={{ x: xs[0] }} animate={{ x: [xs[0], xs[n - 1]] }}
            transition={{ duration: cycle, repeat: Infinity, ease: 'linear', delay: 1.9, repeatDelay: .4 }}>
            <rect x={-56} y={y - 3} width={56} height={6} rx={3} fill="url(#trail)" />
            <circle cx={0} cy={y} r={7} fill="var(--yellow)" stroke="var(--ink)" strokeWidth="2" />
          </motion.g>
        )}
        {stages.map((s, i) => (
          <g key={s.k} transform={`translate(${xs[i]} ${y})`}>
            <motion.rect x={-30} y={-30} width={60} height={60} rx={16}
              initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: .25 + i * .18 }}
              fill="var(--card)" stroke="var(--ink)" strokeWidth="1.6" />
            {!reduce && (
              <motion.rect x={-30} y={-30} width={60} height={60} rx={16} fill="var(--yellow)"
                animate={{ opacity: [0, 0, 1, 0, 0] }}
                transition={{ duration: cycle + .4, repeat: Infinity, delay: 1.9, times: [0, Math.max(0, i / (n - 1) - .06), i / (n - 1), Math.min(1, i / (n - 1) + .12), 1] }} />
            )}
            <text textAnchor="middle" dy="6" className="font-mono" fontSize="15" fontWeight="600" fill="var(--ink)">{s.k}</text>
            <text textAnchor="middle" y={58} className="font-grotesk" fontSize="17" fontWeight="700" fill="var(--ink)">{s.title}</text>
            <text textAnchor="middle" y={80} className="font-mono" fontSize="12.5" fill="var(--muted)">{s.sub}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}
