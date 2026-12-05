import { ReactNode, useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Leaf, Minus } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Status, Tone } from './api'

export const Mark = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="ROOTLY"><rect width="32" height="32" rx="9" fill="#244C3A" />
    <path d="M16 4c6 3 8 9 0 15C8 13 10 7 16 4Z" fill="#C5DC75" /><path d="M16 8v11" stroke="#244C3A" strokeWidth="1.2" />
    <path d="M16 19v7m0-3-5 3m5-3 5 3" stroke="#A8B99A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    <circle cx="11" cy="26.5" r="1.5" fill="#C5DC75" /><circle cx="21" cy="26.5" r="1.5" fill="#C5DC75" /><circle cx="16" cy="27.5" r="1.5" fill="#C5DC75" /></svg>)
export const Logo = ({ light }: { light?: boolean }) => (
  <span className={`flex items-center gap-2.5 ${light ? 'text-white' : 'text-forest dark:text-ink'}`}><Mark />
    <span className="text-lg font-extrabold tracking-[0.16em]">ROOTLY</span></span>)

export const Card = ({ children, className = '', onClick, active, delay = 0 }: any) => (
  <div onClick={onClick} onKeyDown={onClick ? (e: any) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick()) : undefined}
    role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} aria-pressed={onClick ? !!active : undefined} style={{ animationDelay: `${delay}ms` }}
    className={`rise lift rounded-2xl bg-card p-5 shadow-sm ring-1 ${active ? 'ring-2 ring-botanical' : 'ring-line'} ${onClick ? 'cursor-pointer active:scale-[0.99]' : ''} ${className}`}>{children}</div>)

export function CountUp({ value, decimals = 1 }: { value: number | null | undefined; decimals?: number }) {
  const [v, setV] = useState(0); const from = useRef(0)
  useEffect(() => {
    if (value == null) return
    const a = from.current, t0 = performance.now(); let r = 0
    const f = (t: number) => { const p = Math.min(1, (t - t0) / 700), x = a + (value - a) * (1 - Math.pow(1 - p, 3)); setV(x); from.current = x; if (p < 1) r = requestAnimationFrame(f) }
    r = requestAnimationFrame(f); return () => cancelAnimationFrame(r)
  }, [value])
  return <>{value == null ? '—' : v.toFixed(decimals)}</>
}
export const Gauge = ({ pct }: { pct: number | null }) => {
  const c = 2 * Math.PI * 36
  return <svg width="84" height="84" viewBox="0 0 88 88" className="shrink-0" aria-hidden><circle cx="44" cy="44" r="36" fill="none" stroke="var(--line)" strokeWidth="9" />
    <circle cx="44" cy="44" r="36" fill="none" stroke="#477A55" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (pct ?? 0) / 100)} transform="rotate(-90 44 44)" style={{ transition: 'stroke-dashoffset .9s ease' }} /></svg>
}
export const Spark = ({ data, color }: { data: (number | null)[]; color: string }) => {
  const d = data.filter((x): x is number => x != null); if (d.length < 2) return null
  const mn = Math.min(...d), r = Math.max(...d) - mn || 1
  const pts = d.map((y, i) => `${(i / (d.length - 1)) * 100},${27 - ((y - mn) / r) * 25}`).join(' ')
  return <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="mt-3 h-8 w-full" aria-hidden><polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>
}
export function Countdown({ ms, stamp }: { ms: number; stamp: any }) {
  const [n, setN] = useState(ms / 1000)
  useEffect(() => { const t0 = Date.now(); setN(ms / 1000)
    const i = setInterval(() => setN(Math.max(0, Math.round(ms / 1000 - (Date.now() - t0) / 1000))), 1000); return () => clearInterval(i) }, [stamp, ms])
  return <span>Next update in {n}s</span>
}

export const Skeleton = ({ className = '' }: { className?: string }) => <div className={`animate-pulse rounded-lg bg-sage/30 ${className}`} />
export const ErrorBox = ({ msg, retry }: { msg: string; retry?: () => void }) => (
  <div className="rounded-xl bg-coral/15 p-4 text-sm text-ink" role="alert">{msg} {retry && <button className="ml-2 font-semibold underline" onClick={retry}>Retry</button>}</div>)
export const Empty = ({ text }: { text: string }) => <div className="grid h-40 place-items-center text-sm text-mute">{text}</div>

const tones: Record<Tone, string> = { good: 'bg-lime/50 text-forest dark:text-lime dark:bg-lime/15', warn: 'bg-amber/25 text-[#7a5510] dark:text-amber', bad: 'bg-coral/20 text-[#a04526] dark:text-coral', none: 'bg-soft text-mute' }
export const Pill = ({ s }: { s: Status }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tones[s.tone]}`}>{s.label}</span>

export const Trend = ({ v, unit }: { v: number | null | undefined; unit: string }) => {
  if (v == null) return <span className="text-xs text-mute">no trend yet</span>
  const I = Math.abs(v) < 0.1 ? Minus : v > 0 ? ArrowUpRight : ArrowDownRight
  return <span className="inline-flex items-center gap-1 text-xs text-mute"><I size={14} />{v > 0 ? '+' : ''}{v}{unit} past hour</span>
}

export function Chart({ title, data, k, unit, color, fmtX }: { title: string; data: any[]; k: string; unit: string; color: string; fmtX: (t: number) => string }) {
  const rows = data.map(p => ({ ...p, t: new Date(p.time).getTime() }))
  return (
    <Card>
      <h3 className="mb-3 font-bold">{title}</h3>
      {rows.filter(r => r[k] != null).length === 0 ? <Empty text="No data in this period" /> : (
        <div className="h-64"><ResponsiveContainer>
          <AreaChart data={rows} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
            <defs><linearGradient id={'g' + k} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={fmtX} tick={{ fontSize: 11, fill: 'var(--mute)' }} minTickGap={40} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--mute)' }} width={44} unit={unit} domain={['auto', 'auto']} />
            <Tooltip cursor={{ stroke: color, strokeDasharray: '4 4' }} labelFormatter={(t: number) => new Date(t).toLocaleString()} formatter={(v: number) => [`${v}${unit}`, title]}
              contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,.12)' }} />
            <Legend />
            <Area name={title} type="monotone" dataKey={k} stroke={color} strokeWidth={2.4} fill={`url(#g${k})`} activeDot={{ r: 6, strokeWidth: 3, stroke: 'var(--card)' }} dot={false} connectNulls={false} isAnimationActive={false} />
          </AreaChart></ResponsiveContainer></div>)}
    </Card>)
}

export const Chip = ({ c, children }: { c: string; children: ReactNode }) => <span className={`grid h-9 w-9 place-items-center rounded-xl ${c}`}>{children}</span>
export const Head = ({ title, sub }: { title: string; sub: string }) => (
  <div className="rise flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest text-lime"><Leaf size={20} /></span>
    <div><h1 className="text-2xl font-extrabold">{title}</h1><p className="text-sm text-mute">{sub}</p></div></div>)

const TREE: Record<string, [string, string, string, number]> = {
  good: ['#477A55', '#5E9468', '#C5DC75', 1], warn: ['#6F8A4A', '#8DA05A', '#D9A441', 0.93],
  bad: ['#8A8450', '#A59A58', '#D97757', 0.8], none: ['#3F6B4D', '#4F7C5C', '#A8B99A', 0.9] }
export function Tree({ tone = 'none', className = '' }: { tone?: string; className?: string }) {
  const [a, b, c, k] = TREE[tone] ?? TREE.none
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="Plant health illustration">
      <ellipse cx="100" cy="186" rx="74" ry="9" fill="#fff" opacity=".08" />
      <path d="M100 186c-12 4-24 10-34 12M100 186c10 5 22 10 36 12M100 186v12" stroke="#A8B99A" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".8" />
      <circle cx="66" cy="197" r="2.4" fill="#C5DC75" /><circle cx="136" cy="197" r="2.4" fill="#C5DC75" /><circle cx="100" cy="197" r="2.4" fill="#C5DC75" />
      <path d="M94 186C96 156 95 134 91 108L109 108C105 134 104 156 106 186Z" fill="#9A7B58" />
      <path d="M99 140L76 114M101 128L128 104" stroke="#9A7B58" strokeWidth="6" strokeLinecap="round" />
      <g transform={`translate(100 120) scale(${k}) translate(-100 -120)`}><g className="sway">
        <circle cx="100" cy="66" r="42" fill={a} /><circle cx="66" cy="92" r="30" fill={a} /><circle cx="134" cy="92" r="30" fill={a} />
        <circle cx="100" cy="96" r="34" fill={b} /><circle cx="78" cy="62" r="24" fill={b} /><circle cx="124" cy="60" r="22" fill={b} />
        <g fill={c} opacity=".85"><circle cx="88" cy="52" r="5" /><circle cx="118" cy="76" r="4" /><circle cx="70" cy="96" r="4" /><circle cx="132" cy="100" r="5" /><circle cx="104" cy="38" r="4" /></g></g></g>
      <ellipse className="fall" cx="70" cy="110" rx="5" ry="2.6" fill={c} /><ellipse className="fall" style={{ animationDelay: '3s' }} cx="136" cy="104" rx="5" ry="2.6" fill={c} />
    </svg>)
}
export const Forest = () => (
  <svg viewBox="0 0 256 90" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full" aria-hidden>
    <g fill="#A8B99A" opacity=".25"><path d="M60 90L78 44 96 90Z" /><path d="M170 90L190 50 210 90Z" /></g>
    <g fill="#477A55" opacity=".5"><path d="M10 90L32 30 54 90Z" /><path d="M120 90L146 24 172 90Z" /><path d="M205 90L225 38 245 90Z" /></g>
    <rect y="85" width="256" height="5" fill="#1B3A2C" /></svg>)
