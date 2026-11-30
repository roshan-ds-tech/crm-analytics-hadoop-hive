import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

/** Tooltip positioned in % of the chart box (works with responsive viewBox SVGs). */
export function Tip({ show, x, y, children }: { show: boolean; x: number; y: number; children: ReactNode }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .12 }}
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap rounded-lg border border-line bg-ink px-2.5 py-1.5 text-[12px] text-paper shadow-lg"
          style={{ left: `${x}%`, top: `${y}%` }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
export const TipRow = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex justify-between gap-4"><span className="opacity-60">{k}</span><span className="tabular font-medium">{v}</span></div>
)
