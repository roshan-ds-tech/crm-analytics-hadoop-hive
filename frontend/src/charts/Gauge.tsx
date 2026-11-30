import { motion, useSpring, useTransform } from 'motion/react'
import { useEffect } from 'react'

/** Semicircle gauge with a spring needle and a threshold notch. */
export function Gauge({ value, threshold }: { value: number; threshold: number }) {
  const R = 120, cx = 150, cy = 150
  const spring = useSpring(0, { stiffness: 90, damping: 16 })
  useEffect(() => { spring.set(value) }, [value, spring])
  // Needle tip computed from the angle (avoids SVG transform-origin quirks)
  const tipX = useTransform(spring, v => cx + (R - 8) * Math.cos(Math.PI * (1 - v)))
  const tipY = useTransform(spring, v => cy - (R - 8) * Math.sin(Math.PI * (1 - v)))
  const arc = (from: number, to: number) => {
    const a = (p: number) => Math.PI * (1 - p)
    const [x1, y1, x2, y2] = [cx + R * Math.cos(a(from)), cy - R * Math.sin(a(from)), cx + R * Math.cos(a(to)), cy - R * Math.sin(a(to))]
    return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`  // a semicircle segment is never > 180°
  }
  const tA = Math.PI * (1 - threshold)
  return (
    <svg viewBox="0 0 300 175" className="w-full max-w-[340px]" role="img" aria-label={`Probability ${(value * 100).toFixed(1)} percent`}>
      <path d={arc(0, 1)} stroke="var(--paper-2)" strokeWidth="22" fill="none" strokeLinecap="round" />
      <path d={arc(threshold, 1)} stroke="var(--yellow)" strokeWidth="22" fill="none" strokeLinecap="butt" opacity=".9" />
      {[0, .25, .5, .75, 1].map(p => { const a = Math.PI * (1 - p); return <line key={p} x1={cx + (R - 16) * Math.cos(a)} y1={cy - (R - 16) * Math.sin(a)} x2={cx + (R - 22) * Math.cos(a)} y2={cy - (R - 22) * Math.sin(a)} stroke="var(--faint)" strokeWidth="1.5" /> })}
      <line x1={cx + (R - 13) * Math.cos(tA)} y1={cy - (R - 13) * Math.sin(tA)} x2={cx + (R + 15) * Math.cos(tA)} y2={cy - (R + 15) * Math.sin(tA)} stroke="var(--ink)" strokeWidth="2.5" />
      <text x={cx + (R + 24) * Math.cos(tA)} y={cy - (R + 24) * Math.sin(tA)} textAnchor="middle" fontSize="10.5" fill="var(--muted)" className="font-mono">{Math.round(threshold * 100)}%</text>
      <motion.line x1={cx} y1={cy} x2={tipX} y2={tipY} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="9" fill="var(--ink)" /><circle cx={cx} cy={cy} r="3.5" fill="var(--yellow)" />
      <text x={cx - R} y={cy + 22} textAnchor="middle" fontSize="10.5" fill="var(--faint)" className="font-mono">0%</text>
      <text x={cx + R} y={cy + 22} textAnchor="middle" fontSize="10.5" fill="var(--faint)" className="font-mono">100%</text>
    </svg>
  )
}
