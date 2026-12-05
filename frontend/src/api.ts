export type Tone = 'good' | 'warn' | 'bad' | 'none'
export type Pt = { time: string; soil_raw: number | null; soil_pct: number | null; temperature: number | null; humidity: number | null; battery_v: number | null; battery_pct: number | null }
export type Status = { label: string; tone: Tone }
export type DeviceState = { state: 'live' | 'delayed' | 'offline'; online: boolean; last_seen: string | null; age_seconds: number | null }
export type Summary = { demo: boolean; latest: Pt | null; calibrated: boolean; device: DeviceState
  status: { soil: Status; temperature: Status; humidity: Status; battery: Status }
  battery: { pct: number | null; volts: number | null; threshold: number; low: boolean }; trend: { soil_pct: number | null; temperature: number | null; humidity: number | null } }
export type Settings = { soil_dry: number; soil_wet: number; soil_direction: 'decreasing' | 'increasing'; calibrated: boolean
  temp_unit: 'C' | 'F'; refresh_seconds: number; offline_after_seconds: number; theme: 'light' | 'dark'
  battery_alert_pct: number; battery_empty_v: number; battery_full_v: number }
export type Stat = { count: number; min: number | null; max: number | null; avg: number | null }
export type Period = { start: string; end: string; stats: { soil_pct: Stat; temperature: Stat; humidity: Stat } }
export const DEFAULTS: Settings = { soil_dry: 3200, soil_wet: 1400, soil_direction: 'decreasing', calibrated: false, temp_unit: 'C', refresh_seconds: 30, offline_after_seconds: 120, theme: 'light', battery_alert_pct: 10, battery_empty_v: 3.3, battery_full_v: 4.2 }

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response
  try { r = await fetch('/api' + path, init) } catch { throw new Error('Cannot reach the ROOTLY backend') }
  if (!r.ok) {
    let d: any = 'Request failed'
    try { d = (await r.json()).detail } catch {}
    throw new Error(typeof d === 'string' ? d : Array.isArray(d) ? d.map((x: any) => x.msg).join('; ') : 'Request failed')
  }
  return r.json()
}
export const api = {
  summary: () => req<Summary>('/dashboard/summary'),
  latest: (n: number) => req<{ demo: boolean; latest: Pt | null; readings: Pt[] }>('/sensors/latest?limit=' + n),
  history: (q: string) => req<{ demo: boolean; points: Pt[] }>('/sensors/history?' + q),
  device: () => req<any>('/device/status'),
  settings: () => req<Settings>('/settings'),
  saveSettings: (s: Settings) => req<Settings>('/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) }),
  analytics: (q: string) => req<{ demo: boolean; current: Period; previous: Period | null }>('/analytics/summary?' + q),
  csvUrl: (q: string) => '/api/export/csv?' + q,
}
export const fmtTemp = (c: number | null | undefined, u: 'C' | 'F', d = 1) =>
  c == null ? '—' : (u === 'F' ? c * 9 / 5 + 32 : c).toFixed(d)
export const ago = (iso: string | null) => {
  if (!iso) return 'never'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  return s < 60 ? `${Math.round(s)}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`
}
