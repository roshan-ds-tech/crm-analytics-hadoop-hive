import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { CommandPalette } from './components/CommandPalette'
import { Dock } from './components/Dock'
import { TopBar } from './components/TopBar'
import Overview from './pages/Overview'
import DataJourney from './pages/DataJourney'
import HiveLab from './pages/HiveLab'
import Models from './pages/Models'
import Predict from './pages/Predict'
import Exports from './pages/Exports'

export default function App() {
  const location = useLocation()
  const [palette, setPalette] = useState(false)
  useEffect(() => { window.scrollTo({ top: 0 }) }, [location.pathname])
  return (
    <div className="grain min-h-screen overflow-x-clip">
      <TopBar onCommand={() => setPalette(true)} />
      <AnimatePresence mode="wait">
        <motion.main key={location.pathname.split('/')[1]}
          initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }} transition={{ duration: .35, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto max-w-[1280px] px-5 pb-36 pt-10 md:px-8 md:pt-14">
          <Routes location={location}>
            <Route path="/" element={<Overview />} />
            <Route path="/data" element={<DataJourney />} />
            <Route path="/hive" element={<HiveLab />} />
            <Route path="/hive/:queryId" element={<HiveLab />} />
            <Route path="/models" element={<Models />} />
            <Route path="/predict" element={<Predict />} />
            <Route path="/exports" element={<Exports />} />
            <Route path="*" element={<Overview />} />
          </Routes>
        </motion.main>
      </AnimatePresence>
      <footer className="mx-auto max-w-[1280px] px-5 pb-28 md:px-8">
        <div className="ruler mb-5" />
        <div className="flex flex-wrap justify-between gap-3 font-mono text-[11px] text-faint">
          <span>CRM Insight · Apache Hadoop 3.3.6 · Apache Hive 4.0.1 · scikit-learn · FastAPI · React</span>
          <span>Data: UCI Bank Marketing (Moro, Rita & Cortez, 2014) · CC BY 4.0</span>
        </div>
      </footer>
      <Dock />
      <CommandPalette open={palette} setOpen={setPalette} />
    </div>
  )
}
