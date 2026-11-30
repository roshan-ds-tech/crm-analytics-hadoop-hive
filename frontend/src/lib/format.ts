export const int = (n: number) => Math.round(n).toLocaleString('en-US')
export const pct = (n: number, digits = 1) => `${n.toFixed(digits)}%`
export const pct01 = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`
export const dec = (n: number, digits = 3) => n.toFixed(digits)
export const bytes = (n: number) =>
  n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n > 1e3 ? `${(n / 1e3).toFixed(1)} KB` : `${n} B`
export const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–'
export const humanize = (s: string) => s.replace(/^\d+\.\s*/, '').replace(/_/g, ' ')
