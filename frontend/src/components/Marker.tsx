import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'

/** A yellow highlighter stroke that sweeps in behind the text.
 *  The stroke covers the full glyph height (incl. italic descenders), and the text only turns
 *  black once the yellow is behind it, so it stays readable on dark backgrounds too. */
export function Marker({ children, delay = .5 }: { children: ReactNode; delay?: number }) {
  const [lit, setLit] = useState(false)
  return (
    <span className="relative inline-block whitespace-nowrap">
      <motion.span aria-hidden initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}
        transition={{ duration: .9, delay, ease: [0.65, 0, 0.35, 1] }}
        onAnimationComplete={() => setLit(true)}
        className="absolute inset-x-[-0.1em] bottom-[-0.14em] top-[0.1em] origin-left -rotate-1 rounded-[0.08em] bg-yellow" />
      <span className={`relative px-[0.04em] transition-colors duration-300 ${lit ? 'text-yellow-ink' : 'text-ink'}`}>{children}</span>
    </span>
  )
}
