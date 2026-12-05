import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Battery, BatteryLow, BatteryWarning, Droplets, RefreshCw, Sprout, Thermometer, Wifi } from 'lucide-react'
import { ago, api, fmtTemp } from '../api'
import { usePoll, useApp } from '../context'
import { Card, Chart, Countdown, CountUp, Chip, ErrorBox, Gauge, Mark, Pill, Skeleton, Spark, Tree, Trend } from '../ui'

const RANGES: Record<string, string> = { '1h': 'Last Hour', '24h': 'Last 24 Hours', '7d': 'Last 7 Days', '30d': 'Last 30 Days' }

export default function Dashboard() {
  const { summary, settings, ms } = useApp()
  const [range, setRange] = useState('24h')
  const [focus, setFocus] = useState('all')
  const hist = usePoll(() => api.history('range=' + range), ms, [range])
  const recent = usePoll(() => api.latest(10), ms)
  const s = summary.data, u = settings.temp_unit
  const h = new Date().getHours()
  const fmtX = (t: number) => range === '1h' || range === '24h' ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' })
  const live = s?.device.state
  const bat = s?.battery
  const sl = s?.status.soil.label
  const headline = !s?.latest ? 'Waiting for sensor data' : sl === 'Optimal' ? 'Your soil is thriving' : sl === 'Dry' ? 'Your plants are thirsty' : sl === 'Wet' ? 'Your soil is very wet' : 'Soil moisture is moderate'
  const treeTone = !s?.latest || !s.device.online ? 'none' : s.status.soil.tone
  const BIcon = bat?.low ? BatteryWarning : (bat?.pct ?? 100) < 30 ? BatteryLow : Battery
  const pts = (hist.data?.points ?? []).map(p => ({ ...p, temperature: p.temperature == null ? null : +fmtTemp(p.temperature, u) }))
  const toggle = (k: string) => setFocus(f => f === k ? 'all' : k)
  const refresh = () => { summary.reload(); hist.reload(); recent.reload() }
  const busy = summary.loading || hist.loading || recent.loading
  const span = (k: string) => focus !== 'all' || k === 'soil' ? 'lg:col-span-2' : ''
  const show = (k: string) => focus === 'all' || focus === k

  return (
    <div className="space-y-6">
      <section className="rise relative overflow-hidden rounded-3xl bg-forest p-6 text-white sm:p-8">
        <svg className="pointer-events-none absolute -left-16 -top-16 opacity-10" width="300" height="300" viewBox="0 0 100 100" fill="none" stroke="#C5DC75" aria-hidden><circle cx="50" cy="50" r="48" /><circle cx="50" cy="50" r="36" /><circle cx="50" cy="50" r="24" /><circle cx="50" cy="50" r="12" /></svg>
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-lg">
            <div className="flex items-center gap-2"><Mark size={22} /><p className="text-xs font-bold uppercase tracking-[0.2em] text-lime">{h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}</p></div>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{headline}</h1>
            <p className="mt-2 text-sm text-sage">Here's what's happening with your environment.</p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-semibold"><span className={`h-2 w-2 rounded-full ${live === 'live' ? 'animate-pulse bg-lime' : live === 'delayed' ? 'bg-amber' : 'bg-coral'}`} />{summary.error ? 'Unavailable' : live === 'live' ? 'Live' : live === 'delayed' ? 'Delayed' : live === 'offline' ? 'Offline' : 'Connecting…'}</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">Updated {s?.latest ? new Date(s.latest.time).toLocaleTimeString() : '—'}</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5"><Countdown ms={ms} stamp={summary.data} /></span>
              <button className="rounded-full bg-white/10 p-2 transition hover:bg-white/20" onClick={refresh} aria-label="Refresh now"><RefreshCw size={14} className={busy ? 'animate-spin' : ''} /></button></div></div>
          <Tree tone={treeTone} className="h-44 w-44 sm:h-56 sm:w-56" /></div>
      </section>

      {summary.error && <ErrorBox msg={summary.error} retry={refresh} />}
      {s && !s.calibrated && <div className="rounded-xl bg-amber/20 p-3 text-sm">Soil moisture % uses placeholder calibration. <Link className="font-bold underline" to="/settings">Calibrate your sensor</Link> for accurate values.</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {summary.loading && !s ? [0, 1, 2, 3].map(i => <Skeleton key={i} className="h-40" />) : <>
          <Card onClick={() => toggle('soil')} active={focus === 'soil'} delay={0}><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold text-mute"><Chip c="bg-lime/40 text-forest dark:text-lime"><Sprout size={18} /></Chip>Soil Moisture</span>{s && <Pill s={s.status.soil} />}</div>
            <div className="mt-2 flex items-center gap-3"><Gauge pct={s?.latest?.soil_pct ?? null} />
              <div><p className="text-4xl font-extrabold"><CountUp value={s?.latest?.soil_pct} /><span className="text-lg text-mute">%</span></p><p className="text-xs text-mute">raw: {s?.latest?.soil_raw ?? '—'}</p></div></div>
            <Trend v={s?.trend.soil_pct} unit=" pts" /></Card>
          <Card onClick={() => toggle('temp')} active={focus === 'temp'} delay={80}><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold text-mute"><Chip c="bg-amber/25 text-[#8a5f10] dark:text-amber"><Thermometer size={18} /></Chip>Temperature</span>{s && <Pill s={s.status.temperature} />}</div>
            <p className="mt-3 text-4xl font-extrabold"><CountUp value={s?.latest?.temperature == null ? null : +fmtTemp(s.latest.temperature, u)} /><span className="text-lg text-mute">°{u}</span></p>
            <Spark data={pts.map(p => p.temperature)} color="#D9A441" />
            <Trend v={s?.trend.temperature == null ? null : +(u === 'F' ? s.trend.temperature * 1.8 : s.trend.temperature).toFixed(1)} unit={`°${u}`} /></Card>
          <Card onClick={() => toggle('hum')} active={focus === 'hum'} delay={160}><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold text-mute"><Chip c="bg-sage/40 text-forest dark:text-sage"><Droplets size={18} /></Chip>Air Humidity</span>{s && <Pill s={s.status.humidity} />}</div>
            <p className="mt-3 text-4xl font-extrabold"><CountUp value={s?.latest?.humidity} /><span className="text-lg text-mute">%</span></p>
            <Spark data={pts.map(p => p.humidity)} color="#244C3A" /><Trend v={s?.trend.humidity} unit=" pts" /></Card>
          <Card onClick={() => toggle('bat')} active={focus === 'bat'} delay={240}><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold text-mute"><Chip c={bat?.low ? 'bg-coral/20 text-coral' : 'bg-lime/40 text-forest dark:text-lime'}><BIcon size={18} /></Chip>Battery</span>{s && <Pill s={s.status.battery} />}</div>
            <p className="mt-3 text-4xl font-extrabold"><CountUp value={bat?.pct} decimals={0} /><span className="text-lg text-mute">%</span></p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-soft"><div className={`h-full rounded-full transition-all duration-700 ${bat?.low ? 'bg-coral' : 'bg-botanical'}`} style={{ width: `${bat?.pct ?? 0}%` }} /></div>
            <p className="mt-2 text-xs text-mute">{bat?.volts != null ? `${bat.volts.toFixed(2)} V · alert at ${bat.threshold}%` : 'No battery data from the ESP32 yet'}</p></Card>
          <Card delay={320}><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold text-mute"><Chip c="bg-soft text-forest dark:text-lime"><Wifi size={18} /></Chip>Device</span>
            {s && <Pill s={{ label: s.device.online ? 'Online' : 'Offline', tone: s.device.online ? 'good' : 'bad' }} />}</div>
            <p className="mt-3 text-2xl font-extrabold">ESP32 Garden</p><p className="text-xs text-mute">Last communication: {ago(s?.device.last_seen ?? null)}</p>
            <p className="mt-6 text-xs text-mute">Tip: click a metric card to focus its chart.</p></Card></>}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Time range">
        {Object.entries(RANGES).map(([k, l]) => <button key={k} onClick={() => setRange(k)} aria-pressed={range === k}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition active:scale-95 ${range === k ? 'bg-forest text-white shadow' : 'bg-soft text-mute hover:text-ink'}`}>{l}</button>)}
        {focus !== 'all' && <button className="btn-ghost ml-auto" onClick={() => setFocus('all')}>Show all charts</button>}
      </div>
      {hist.error ? <ErrorBox msg={hist.error} retry={hist.reload} /> : hist.loading && !hist.data ? <Skeleton className="h-72" /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {show('soil') && <div className={span('soil')}><Chart title="Soil Moisture" data={pts} k="soil_pct" unit="%" color="#477A55" fmtX={fmtX} /></div>}
          {show('temp') && <div className={span('temp')}><Chart title="Temperature" data={pts} k="temperature" unit={`°${u}`} color="#D9A441" fmtX={fmtX} /></div>}
          {show('bat') && <div className={span('bat')}><Chart title="Battery" data={pts} k="battery_pct" unit="%" color="#8DA84A" fmtX={fmtX} /></div>}
          {show('hum') && <div className={span('hum')}><Chart title="Air Humidity" data={pts} k="humidity" unit="%" color="#244C3A" fmtX={fmtX} /></div>}</div>)}

      <Card>
        <h3 className="mb-3 font-bold">Latest Readings</h3>
        {recent.error ? <ErrorBox msg={recent.error} retry={recent.reload} /> : recent.loading && !recent.data ? <Skeleton className="h-40" /> :
          !recent.data?.readings.length ? <p className="py-8 text-center text-sm text-mute">No readings in the last 24 hours.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-mute"><tr><th className="py-2">Timestamp</th><th>Soil Moisture</th><th>Temperature</th><th>Air Humidity</th></tr></thead>
              <tbody>{recent.data.readings.map(r => <tr key={r.time} className="border-t border-line transition hover:bg-soft">
                <td className="py-2">{new Date(r.time).toLocaleString()}</td><td>{r.soil_pct ?? '—'}%</td><td>{fmtTemp(r.temperature, u)}°{u}</td><td>{r.humidity ?? '—'}%</td></tr>)}</tbody></table></div>)}
      </Card>
    </div>)
}
