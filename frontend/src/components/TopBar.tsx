import { motion } from 'motion/react'
import { Command, ExternalLink } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { NAV } from './nav'
import { ThemeToggle } from './ThemeToggle'

type Status = { hdfs: boolean; hive: boolean; hive_endpoint: string }

export function useStatus() {
  const [status, setStatus] = useState<Status | null>(null)
  useEffect(() => {
    let alive = true
    const load = () => api<Status>('/status').then(s => alive && setStatus(s)).catch(() => alive && setStatus(null))
    load()
    const id = setInterval(load, 15000)
    return () => { alive = false; clearInterval(id) }
  }, [])
  return status
}

export function TopBar({ onCommand }: { onCommand: () => void }) {
  const { pathname } = useLocation()
  const status = useStatus()
  const current = NAV.find(n => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to))) ?? NAV[0]
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-4 px-5 md:px-8">
        <Link to="/" className="group flex items-center gap-2.5" aria-label="CRM Insight home">
          <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-yellow text-yellow-ink transition-transform group-hover:rotate-[30deg]">
            <svg viewBox="0 0 40 40" className="h-5 w-5"><path d="M20 8 L29 13 L29 27 L20 32 L11 27 L11 13 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><circle cx="20" cy="20" r="3.6" fill="currentColor" /></svg>
          </span>
          <span className="font-grotesk text-[15px] font-bold tracking-tight">CRM<span className="text-muted">/</span>Insight</span>
        </Link>

        <motion.div key={current.to} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
          className="hidden items-center gap-2 font-mono text-[11px] uppercase tracking-[.14em] text-muted md:flex">
          <span className="text-faint">fig.{current.fig}</span><span className="h-px w-6 bg-line-2" />{current.label}
        </motion.div>

        <div className="ml-auto flex items-center gap-2">
          <StatusPill status={status} />
          <button onClick={onCommand}
            className="hidden items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-[13px] text-muted transition hover:border-line-2 hover:text-ink sm:flex">
            <Command size={14} /> Jump to… <kbd className="rounded bg-paper-2 px-1.5 font-mono text-[10px]">⌘K</kbd>
          </button>
          <a href="http://localhost:8501" target="_blank" rel="noreferrer" title="Open the Streamlit dashboard"
            className="hidden items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-[13px] text-muted transition hover:text-ink lg:flex">
            Streamlit <ExternalLink size={13} />
          </a>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

function StatusPill({ status }: { status: Status | null }) {
  const live = !!status?.hive
  return (
    <span title={live ? `HiveServer2 at ${status?.hive_endpoint}` : 'Showing the last exported Hive results'}
      className="flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-[12px] font-medium">
      <span className="relative flex h-2 w-2">
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-60" />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? 'bg-good' : 'bg-faint'}`} />
      </span>
      <span className="hidden sm:inline">{status == null ? 'API offline' : live ? 'Hive live' : 'Offline report mode'}</span>
    </span>
  )
}
