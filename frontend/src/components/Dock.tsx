import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { NAV } from './nav'

/** Floating bottom dock (macOS-style magnification) - the primary navigation. */
export function Dock() {
  const mouseX = useMotionValue(Infinity)
  return (
    <nav aria-label="Primary" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
      <motion.ul
        onMouseMove={e => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24, delay: .2 }}
        className="flex items-end gap-1.5 rounded-[22px] border border-line bg-card/85 px-2.5 pb-2 pt-2 shadow-[var(--shadow)] backdrop-blur-xl"
      >
        {NAV.map(item => <DockItem key={item.to} item={item} mouseX={mouseX} />)}
      </motion.ul>
    </nav>
  )
}

function DockItem({ item, mouseX }: { item: (typeof NAV)[number]; mouseX: MotionValue<number> }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const [hover, setHover] = useState(false)
  const { pathname } = useLocation()
  const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
  const distance = useTransform(mouseX, x => {
    const b = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 }
    return x - b.x - b.width / 2
  })
  const size = useSpring(useTransform(distance, [-140, 0, 140], [44, 60, 44]), { stiffness: 320, damping: 22, mass: .2 })
  const Icon = item.icon
  return (
    <li className="relative flex flex-col items-center">
      <motion.span
        initial={false} animate={{ opacity: hover ? 1 : 0, y: hover ? 0 : 6 }}
        className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-md bg-ink px-2 py-1 font-mono text-[11px] text-paper"
      >{item.label}</motion.span>
      <NavLink
        ref={ref} to={item.to} aria-label={item.label} end={item.to === '/'}
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      >
        <motion.span
          style={{ width: size, height: size }}
          className={`grid place-items-center rounded-2xl border transition-colors ${active
            ? 'border-yellow bg-yellow text-yellow-ink'
            : 'border-line bg-paper text-ink-2 hover:text-ink'}`}
        >
          <Icon size={20} strokeWidth={1.8} />
        </motion.span>
      </NavLink>
      <span className={`mt-1 h-1 w-1 rounded-full ${active ? 'bg-ink' : 'bg-transparent'}`} />
    </li>
  )
}
