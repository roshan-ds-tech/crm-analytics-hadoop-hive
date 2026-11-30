import { useMotionTemplate, useMotionValue, motion } from 'motion/react'
import type { ReactNode } from 'react'

/** Card with a soft yellow spotlight that follows the cursor. */
export function Spotlight({ children, className = '' }: { children: ReactNode; className?: string }) {
  const x = useMotionValue(-300), y = useMotionValue(-300)
  const bg = useMotionTemplate`radial-gradient(260px circle at ${x}px ${y}px, color-mix(in srgb, var(--yellow) 18%, transparent), transparent 70%)`
  return (
    <div onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); x.set(e.clientX - r.left); y.set(e.clientY - r.top) }}
      onMouseLeave={() => { x.set(-300); y.set(-300) }}
      className={`group relative overflow-hidden rounded-[20px] border border-line bg-card shadow-[var(--shadow)] ${className}`}>
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: bg }} />
      <div className="relative h-full">{children}</div>
    </div>
  )
}
