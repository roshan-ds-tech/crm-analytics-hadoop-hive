import { AnimatePresence, motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../lib/theme'

export function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button onClick={toggle} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}
      className="relative h-9 w-[68px] rounded-full border border-line bg-card p-1 transition hover:border-line-2">
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`grid h-7 w-7 place-items-center rounded-full bg-yellow text-yellow-ink ${dark ? 'ml-auto' : ''}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={theme} initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} exit={{ rotate: 90, scale: 0 }}>
            {dark ? <Moon size={14} strokeWidth={2.2} /> : <Sun size={14} strokeWidth={2.2} />}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </button>
  )
}
