import { motion } from 'motion/react'
import { Download, FileJson, FileSpreadsheet } from 'lucide-react'
import { useApi } from '../lib/api'
import { PageTitle } from '../components/Figure'
import { ErrorNote, Loading } from '../components/ui'
import { bytes } from '../lib/format'

type Groups = Record<string, { name: string; bytes: number }[]>
const META: Record<string, { title: string; text: string }> = {
  hive: { title: 'HiveQL results', text: 'One CSV per query, exactly as HiveServer2 returned it, plus the run manifest.' },
  model: { title: 'Model evaluation', text: 'Model comparison, feature importance and held-out predictions.' },
  reporting: { title: 'Reporting dataset', text: 'Scored customer fact table, Hive aggregates, metrics and a data dictionary. Opens in Excel or any BI tool.' },
  processed: { title: 'Hive exports', text: 'The tables pulled from Hive through HiveServer2, plus the raw-file validation report.' },
}

export default function Exports() {
  const { data, error } = useApi<Groups>('/exports')
  if (error) return <ErrorNote message={error} />
  if (!data) return <Loading />
  return (
    <>
      <PageTitle eyebrow="fig.05 · Exports" lede="Every file here was written by the pipeline. Nothing is generated on the fly or edited by hand.">
        Take the <em>evidence</em> with you.
      </PageTitle>
      <div className="grid gap-5 md:grid-cols-2">
        {Object.entries(data).map(([g, files], gi) => (
          <motion.section key={g} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * .07 }}
            className="rounded-[22px] border border-line bg-card p-6 shadow-[var(--shadow)]">
            <div className="flex items-baseline justify-between"><h2 className="font-serif text-[30px]">{META[g]?.title ?? g}</h2><span className="font-mono text-[11px] text-faint">{files.length} files</span></div>
            <p className="mt-1 text-[13.5px] text-muted">{META[g]?.text}</p>
            <ul className="mt-4 divide-y divide-line">
              {files.map(f => (
                <li key={f.name}>
                  <a href={`/api/exports/${g}/${encodeURIComponent(f.name)}`} download className="group flex items-center gap-3 py-2.5">
                    {f.name.endsWith('.json') ? <FileJson size={16} className="text-faint" /> : <FileSpreadsheet size={16} className="text-faint" />}
                    <span className="flex-1 truncate font-mono text-[12.5px] text-ink-2 group-hover:text-ink">{f.name}</span>
                    <span className="font-mono text-[11px] text-faint">{bytes(f.bytes)}</span>
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-line transition group-hover:border-ink group-hover:bg-yellow group-hover:text-yellow-ink"><Download size={13} /></span>
                  </a>
                </li>
              ))}
            </ul>
          </motion.section>
        ))}
      </div>
    </>
  )
}
