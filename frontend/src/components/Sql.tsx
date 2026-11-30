import { Fragment } from 'react'

const KW = /\b(SELECT|FROM|WHERE|GROUP|BY|ORDER|AS|AND|OR|ON|JOIN|CASE|WHEN|THEN|ELSE|END|HAVING|UNION|ALL|LIMIT|DESC|ASC|OVER|CREATE|TABLE|EXTERNAL|DROP|IF|EXISTS|STORED|LOCATION|ROW|FORMAT|SERDE|WITH|SERDEPROPERTIES|TBLPROPERTIES|DATABASE|COMMENT|LIKE|NOT|IN|DISTINCT|INT|DOUBLE|STRING|BIGINT)\b/
const FN = /\b(COUNT|SUM|AVG|ROUND|MIN|MAX|CAST|CONCAT|RANK|ROW_NUMBER|STDDEV_SAMP|PERCENTILE_APPROX|version)\b(?=\s*\()/
const TOKEN = /(--[^\n]*|'[^']*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]+\b|\s+|.)/g

/** Lightweight HiveQL highlighter (no dependency). */
export function Sql({ code }: { code: string }) {
  const lines = code.trim().split('\n')
  return (
    <pre className="overflow-x-auto font-mono text-[12.5px] leading-[1.7]">
      {lines.map((line, i) => (
        <div key={i} className="flex">
          <span className="mr-4 w-6 shrink-0 select-none text-right text-faint/70">{i + 1}</span>
          <code className="whitespace-pre text-ink-2">
            {(line.match(TOKEN) ?? []).map((t, j) => {
              const cls = t.startsWith('--') ? 'sql-cm' : t.startsWith("'") ? 'sql-str'
                : /^\d/.test(t) ? 'sql-num' : FN.test(t + '(') && /^[A-Za-z_]+$/.test(t) && line.includes(t + '(') ? 'sql-fn'
                : KW.test(t) && t === t.toUpperCase() ? 'sql-kw' : ''
              return cls ? <span key={j} className={cls}>{t}</span> : <Fragment key={j}>{t}</Fragment>
            })}
          </code>
        </div>
      ))}
    </pre>
  )
}
