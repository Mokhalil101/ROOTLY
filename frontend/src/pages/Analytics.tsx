import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, fmtTemp } from '../api'
import { useApp, usePoll } from '../context'
import { Card, Chart, ErrorBox, Head, Skeleton } from '../ui'

const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const METRICS: any = { soil_pct: ['Soil Moisture', '%', '#477A55'], temperature: ['Temperature', '', '#D9A441'], humidity: ['Air Humidity', '%', '#244C3A'] }

export default function Analytics() {
  const { settings: st } = useApp()
  const [from, setFrom] = useState(local(new Date(Date.now() - 7 * 864e5)))
  const [to, setTo] = useState(local(new Date()))
  const [compare, setCompare] = useState(true)
  const [metric, setMetric] = useState('soil_pct')
  const valid = from && to && new Date(to) > new Date(from)
  const q = valid ? `start=${encodeURIComponent(new Date(from).toISOString())}&end=${encodeURIComponent(new Date(to).toISOString())}` : ''
  const stats = usePoll(() => valid ? api.analytics(q + '&compare=' + compare) : Promise.reject(new Error('End must be after start')), 0, [q, compare])
  const hist = usePoll(() => valid ? api.history(q) : Promise.reject(new Error('End must be after start')), 0, [q])
  const preset = (d: number) => { setFrom(local(new Date(Date.now() - d * 864e5))); setTo(local(new Date())) }
  const u = st.temp_unit
  const conv = (m: string, v: number | null) => v == null ? '—' : m === 'temperature' ? fmtTemp(v, u) : v.toFixed(1)
  const [label, unit0, color] = METRICS[metric]
  const unit = metric === 'temperature' ? `°${u}` : unit0
  const pts = (hist.data?.points ?? []).map(p => ({ ...p, temperature: p.temperature == null ? null : +fmtTemp(p.temperature, u) }))
  const cur = stats.data?.current, prev = stats.data?.previous

  return (
    <div className="space-y-6">
      <Head title="Analytics" sub="Explore history, compare periods and export your data." />
      <Card className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-semibold">From<input type="datetime-local" className="input mt-1" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-sm font-semibold">To<input type="datetime-local" className="input mt-1" value={to} onChange={e => setTo(e.target.value)} /></label>
        <div className="flex gap-2">{[1, 7, 30].map(d => <button key={d} className="btn-ghost" onClick={() => preset(d)}>{d}d</button>)}</div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={compare} onChange={e => setCompare(e.target.checked)} />Compare with previous period</label>
        {valid && <a className="btn ml-auto" href={api.csvUrl(q)} download><Download size={16} />Export CSV</a>}
      </Card>
      {!valid && <ErrorBox msg="Choose a valid date range (end must be after start)." />}

      {valid && (stats.error ? <ErrorBox msg={stats.error} retry={stats.reload} /> : stats.loading && !stats.data ? <Skeleton className="h-48" /> : cur && (
        <Card><h3 className="mb-3 font-bold">Statistics {stats.data?.demo && <span className="text-xs font-normal text-mute">(demo data)</span>}</h3>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-mute"><tr><th className="py-2">Metric</th><th>Min</th><th>Max</th><th>Average</th><th>Samples</th>{prev && <><th>Prev. average</th><th>Change</th></>}</tr></thead>
            <tbody>{Object.keys(METRICS).map(m => { const c = (cur.stats as any)[m], p = prev && (prev.stats as any)[m]
              const d = c.avg != null && p?.avg != null ? c.avg - p.avg : null
              return <tr key={m} className="border-t border-line"><td className="py-2 font-semibold">{METRICS[m][0]}</td><td>{conv(m, c.min)}</td><td>{conv(m, c.max)}</td><td>{conv(m, c.avg)}</td><td>{c.count}</td>
                {prev && <><td>{conv(m, p.avg)}</td><td>{d == null ? '—' : (d > 0 ? '+' : '') + (m === 'temperature' && u === 'F' ? d * 1.8 : d).toFixed(1)}</td></>}</tr> })}</tbody></table></div></Card>))}

      <div className="flex gap-2">{Object.keys(METRICS).map(m => <button key={m} onClick={() => setMetric(m)} aria-pressed={metric === m}
        className={`rounded-full px-4 py-1.5 text-sm font-semibold ${metric === m ? 'bg-forest text-white' : 'bg-soft text-mute'}`}>{METRICS[m][0]}</button>)}</div>
      {valid && (hist.error ? <ErrorBox msg={hist.error} retry={hist.reload} /> : hist.loading && !hist.data ? <Skeleton className="h-72" /> :
        <Chart title={label} data={pts} k={metric} unit={unit} color={color} fmtX={t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit' })} />)}
    </div>)
}
