import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, LoaderCircle, TriangleAlert } from 'lucide-react'

export function Button({ to, href, onClick, children, variant = 'primary', disabled, type = 'button' }:
  { to?: string; href?: string; onClick?: () => void; children: ReactNode; variant?: 'primary' | 'ghost'; disabled?: boolean; type?: 'button' | 'submit' }) {
  const cls = `group inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40 ${variant === 'primary'
    ? 'bg-yellow text-yellow-ink shadow-[inset_0_-2px_0_rgba(0,0,0,.18)] hover:brightness-95'
    : 'border border-line-2 bg-card text-ink hover:border-ink'}`
  const inner = <>{children}<ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></>
  if (to) return <Link to={to} className={cls}>{inner}</Link>
  if (href) return <a href={href} className={cls}>{inner}</a>
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="flex items-center gap-2 py-16 text-[13px] text-muted"><LoaderCircle size={16} className="animate-spin" />{label}…</div>
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-dashed border-line-2 bg-card p-5 text-[14px] text-ink-2">
      <TriangleAlert size={18} className="mt-0.5 shrink-0 text-bad" />
      <div><b>Could not load data.</b> {message}<div className="mt-1 text-[12.5px] text-muted">Is the API running? Start everything with <code className="font-mono">./scripts/start.sh</code>.</div></div>
    </div>
  )
}

export function Chip({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'yellow' | 'ink' }) {
  const c = tone === 'yellow' ? 'bg-yellow text-yellow-ink border-yellow' : tone === 'ink' ? 'bg-ink text-paper border-ink' : 'bg-card text-ink-2 border-line'
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] ${c}`}>{children}</span>
}
