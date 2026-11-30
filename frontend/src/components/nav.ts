import { Boxes, Database, Download, FlaskConical, Gauge, LayoutGrid } from 'lucide-react'

export const NAV = [
  { to: '/', label: 'Overview', fig: '00', icon: LayoutGrid, hint: 'The story in one page' },
  { to: '/data', label: 'Data journey', fig: '01', icon: Boxes, hint: 'CSV → HDFS → Hive tables' },
  { to: '/hive', label: 'Hive Lab', fig: '02', icon: Database, hint: 'Every HiveQL query, live' },
  { to: '/models', label: 'Models', fig: '03', icon: FlaskConical, hint: 'Compare & stress-test' },
  { to: '/predict', label: 'Predict', fig: '04', icon: Gauge, hint: 'Score a customer' },
  { to: '/exports', label: 'Exports', fig: '05', icon: Download, hint: 'Download results' },
] as const
