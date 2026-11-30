import type { ReactNode } from 'react'

/** Editorial figure frame: mono figure number, serif title, caption, and a source line. */
export function Figure({ fig, title, caption, source, children, className = '', aside }:
  { fig?: string; title: ReactNode; caption?: ReactNode; source?: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <figure className={`flex flex-col rounded-[20px] border border-line bg-card p-5 shadow-[var(--shadow)] md:p-6 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          {fig && <div className="mb-1.5 font-mono text-[10.5px] uppercase tracking-[.16em] text-faint">fig. {fig}</div>}
          <h3 className="font-serif text-[26px] leading-[1.05] tracking-[-0.01em]">{title}</h3>
          {caption && <p className="mt-1.5 max-w-prose text-[13.5px] leading-relaxed text-muted">{caption}</p>}
        </div>
        {aside}
      </div>
      <div className="flex-1">{children}</div>
      {source && <figcaption className="mt-4 border-t border-dashed border-line pt-3 font-mono text-[10.5px] text-faint">{source}</figcaption>}
    </figure>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[.18em] text-muted">
      <span className="h-[3px] w-6 rounded-full bg-yellow" />{children}
    </div>
  )
}

export function PageTitle({ eyebrow, children, lede }: { eyebrow: string; children: ReactNode; lede?: ReactNode }) {
  return (
    <div className="mb-10 max-w-4xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="font-serif text-[44px] leading-[0.98] tracking-[-0.02em] md:text-[64px]">{children}</h1>
      {lede && <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-muted">{lede}</p>}
    </div>
  )
}
