import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Settings } from '../api'
import { useApp } from '../context'
import { Card, Head } from '../ui'

export default function SettingsPage() {
  const { settings, save, toast, summary } = useApp()
  const [f, setF] = useState<Settings>(settings)
  const [busy, setBusy] = useState(false)
  useEffect(() => setF(settings), [settings])
  const set = (p: Partial<Settings>) => setF(v => ({ ...v, ...p }))
  const raw = summary.data?.latest?.soil_raw
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    const changed = f.soil_dry !== settings.soil_dry || f.soil_wet !== settings.soil_wet || f.soil_direction !== settings.soil_direction
    try { await save({ ...f, calibrated: f.calibrated || changed }) } catch (err: any) { toast(err.message, true) } finally { setBusy(false) }
  }
  const L = ({ t, children }: any) => <label className="block text-sm font-semibold">{t}<div className="mt-1">{children}</div></label>
  return (
    <form onSubmit={submit} className="max-w-2xl space-y-6">
      <Head title="Settings" sub="Calibration, battery alerts and display preferences." />
      <Card className="space-y-4"><h3 className="font-bold">Soil sensor calibration</h3>
        <p className="text-sm text-mute">Raw readings are converted to a 0–100 % moisture value. Put the sensor in dry air for the dry value and in water for the wet value.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <L t="Dry value (raw)"><input className="input" type="number" required value={f.soil_dry} onChange={e => set({ soil_dry: +e.target.value })} />
            {raw != null && <button type="button" className="mt-1 text-xs font-semibold underline" onClick={() => set({ soil_dry: raw })}>Use current reading ({raw})</button>}</L>
          <L t="Wet value (raw)"><input className="input" type="number" required value={f.soil_wet} onChange={e => set({ soil_wet: +e.target.value })} />
            {raw != null && <button type="button" className="mt-1 text-xs font-semibold underline" onClick={() => set({ soil_wet: raw })}>Use current reading ({raw})</button>}</L></div>
        <L t="Raw value as soil gets wetter"><select className="input" value={f.soil_direction} onChange={e => set({ soil_direction: e.target.value as any })}>
          <option value="decreasing">Decreases (typical capacitive sensor)</option><option value="increasing">Increases</option></select></L>
        <p className="text-xs text-mute">Status: {f.calibrated ? 'custom calibration saved' : 'placeholder defaults — not calibrated yet'}</p></Card>
      <Card className="space-y-4"><h3 className="font-bold">Battery</h3>
        <p className="text-sm text-mute">The ESP32 sends its battery voltage (<code>battery_v</code>). The percentage is calculated linearly between the empty and full voltages (Li-ion: 3.3–4.2 V).</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <L t="Alert at (%)"><input className="input" type="number" min={1} max={50} value={f.battery_alert_pct} onChange={e => set({ battery_alert_pct: +e.target.value })} /></L>
          <L t="Empty (V)"><input className="input" type="number" step="0.01" value={f.battery_empty_v} onChange={e => set({ battery_empty_v: +e.target.value })} /></L>
          <L t="Full (V)"><input className="input" type="number" step="0.01" value={f.battery_full_v} onChange={e => set({ battery_full_v: +e.target.value })} /></L></div>
        <button type="button" className="btn-ghost" onClick={async () => { if (!('Notification' in window)) return toast('Browser notifications are not supported', true)
          const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Browser notifications enabled' : 'Notifications are blocked', p !== 'granted') }}>Enable browser notifications</button></Card>
      <Card className="space-y-4"><h3 className="font-bold">Display & data</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <L t="Temperature unit"><select className="input" value={f.temp_unit} onChange={e => set({ temp_unit: e.target.value as any })}><option value="C">Celsius (°C)</option><option value="F">Fahrenheit (°F)</option></select></L>
          <L t="Theme"><select className="input" value={f.theme} onChange={e => set({ theme: e.target.value as any })}><option value="light">Light</option><option value="dark">Dark</option></select></L>
          <L t="Refresh interval (seconds)"><input className="input" type="number" min={10} max={600} value={f.refresh_seconds} onChange={e => set({ refresh_seconds: +e.target.value })} /></L>
          <L t="Offline after (seconds)"><input className="input" type="number" min={60} max={3600} value={f.offline_after_seconds} onChange={e => set({ offline_after_seconds: +e.target.value })} /></L></div></Card>
      <button className="btn" disabled={busy}><Save size={16} />{busy ? 'Saving…' : 'Save settings'}</button>
    </form>)
}
