import { useEffect, useState } from 'react'

export type Table = { columns: string[]; rows: (string | number | null)[][] }
export type QueryMeta = { id: string; title: string; description: string; file: string; rows: number; seconds: number; csv: string }

const cache = new Map<string, unknown>()

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    let detail = res.statusText
    try { detail = (await res.json()).detail ?? detail } catch { /* not JSON */ }
    throw new ApiError(res.status, detail)
  }
  return res.json() as Promise<T>
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

/** GET with an in-memory cache; returns {data, error, loading}. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>(() =>
    path && cache.has(path) ? { data: cache.get(path) as T, loading: false } : { loading: !!path })
  useEffect(() => {
    if (!path) return
    if (cache.has(path)) { setState({ data: cache.get(path) as T, loading: false }); return }
    let alive = true
    setState(s => ({ ...s, loading: true }))
    api<T>(path)
      .then(d => { cache.set(path, d); if (alive) setState({ data: d, loading: false }) })
      .catch(e => alive && setState({ error: String(e.message ?? e), loading: false }))
    return () => { alive = false }
  }, [path])
  return state
}

/** Turn a {columns, rows} table into an array of objects. */
export function records<T = Record<string, string | number | null>>(t?: Table): T[] {
  if (!t) return []
  return t.rows.map(r => Object.fromEntries(t.columns.map((c, i) => [c, r[i]])) as T)
}
