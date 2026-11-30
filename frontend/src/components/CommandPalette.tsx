import { AnimatePresence, motion } from 'motion/react'
import { CornerDownLeft, Database, Moon, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useApi, type QueryMeta } from '../lib/api'
import { useTheme } from '../lib/theme'
import { NAV } from './nav'

type Item = { id: string; label: string; hint: string; group: string; icon: React.ElementType; run: () => void }

/** ⌘K / Ctrl+K command palette: jump to pages and HiveQL queries, toggle the theme. */
export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const navigate = useNavigate()
  const { toggle } = useTheme()
  const { data } = useApi<{ queries: QueryMeta[] }>(open ? '/queries' : null)
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(!open) }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])
  useEffect(() => { if (open) { setQ(''); setIdx(0); setTimeout(() => input.current?.focus(), 30) } }, [open])

  const items = useMemo<Item[]>(() => {
    const go = (to: string) => () => { navigate(to); setOpen(false) }
    const all: Item[] = [
      ...NAV.map(n => ({ id: n.to, label: n.label, hint: n.hint, group: 'Pages', icon: n.icon, run: go(n.to) })),
      ...(data?.queries ?? []).map(qm => ({ id: qm.id, label: qm.title, hint: qm.id, group: 'HiveQL queries', icon: Database, run: go(`/hive/${qm.id}`) })),
      { id: 'theme', label: 'Toggle light / dark theme', hint: 'Appearance', group: 'Actions', icon: Moon, run: () => { toggle(); setOpen(false) } },
    ]
    const s = q.trim().toLowerCase()
    return s ? all.filter(i => `${i.label} ${i.hint}`.toLowerCase().includes(s)) : all
  }, [data, q, navigate, setOpen, toggle])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(i + 1, items.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)) }
    if (e.key === 'Enter') items[idx]?.run()
  }

  let lastGroup = ''
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-start justify-center bg-ink/30 px-4 pt-[14vh] backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div role="dialog" aria-modal="true" aria-label="Command palette"
            initial={{ y: -12, scale: .98, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: -8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow)]">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={16} className="text-faint" />
              <input ref={input} value={q} onChange={e => { setQ(e.target.value); setIdx(0) }} onKeyDown={onKeyDown}
                placeholder="Jump to a page or a HiveQL query…" aria-label="Search"
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint" />
              <kbd className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] text-muted">esc</kbd>
            </div>
            <ul className="max-h-[52vh] overflow-y-auto p-2">
              {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">Nothing matches “{q}”.</li>}
              {items.map((it, i) => {
                const header = it.group !== lastGroup ? (lastGroup = it.group) : null
                const Icon = it.icon
                return (
                  <li key={it.id}>
                    {header && <div className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-[.16em] text-faint">{header}</div>}
                    <button onMouseEnter={() => setIdx(i)} onClick={it.run}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] ${i === idx ? 'bg-yellow text-yellow-ink' : 'text-ink-2'}`}>
                      <Icon size={16} />
                      <span className="flex-1 truncate">{it.label}</span>
                      <span className={`truncate font-mono text-[11px] ${i === idx ? 'text-yellow-ink/70' : 'text-faint'}`}>{it.hint}</span>
                      {i === idx && <CornerDownLeft size={14} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
