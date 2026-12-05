import { useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Activity, BatteryWarning, BarChart3, Cpu, LayoutDashboard, Menu, Settings as Cog, X } from 'lucide-react'
import { Forest, Logo } from './ui'
import { useApp } from './context'
import Dashboard from './pages/Dashboard'
import Analytics from './pages/Analytics'
import Device from './pages/Device'
import SettingsPage from './pages/Settings'

const nav = [['/', 'Dashboard', LayoutDashboard], ['/analytics', 'Analytics', BarChart3], ['/device', 'Device', Cpu], ['/settings', 'Settings', Cog]] as const

export default function App() {
  const [open, setOpen] = useState(false)
  const { summary } = useApp()
  const loc = useLocation()
  const st = summary.error ? 'unavailable' : summary.data?.device.state ?? '…'
  const dot: any = { live: 'bg-lime', delayed: 'bg-amber', offline: 'bg-coral', unavailable: 'bg-coral' }
  return (
    <div className="min-h-screen lg:flex">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-forest p-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 overflow-hidden ${open ? '' : '-translate-x-full'}`}>
        <div className="mb-8 flex items-center justify-between"><Logo light /><button className="text-white lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X /></button></div>
        <nav className="space-y-1">{nav.map(([to, label, I]) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-botanical text-white shadow-lg shadow-black/20' : 'text-sage hover:bg-white/10'}`}><I size={18} />{label}</NavLink>))}</nav>
        <Forest /><p className="absolute bottom-28 left-5 text-xs font-semibold tracking-wide text-sage">Understand Your Soil.</p>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:px-8">
          <button className="btn-ghost lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <div className="ml-auto flex items-center gap-3">
            {summary.data?.demo && <span className="rounded-full bg-amber/25 px-3 py-1 text-xs font-bold text-[#7a5510] dark:text-amber">DEMO MODE · sample data</span>}
            <span className="flex items-center gap-2 text-sm font-semibold capitalize"><span className={`h-2.5 w-2.5 rounded-full ${dot[st] ?? 'bg-sage'}`} /><Activity size={15} />{st}</span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4 lg:p-8">
          {summary.data?.battery?.low && <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-coral px-4 py-3 text-sm font-bold text-white"><BatteryWarning size={18} />Battery at {summary.data.battery.pct}% — please charge the ESP32.</div>}
          <div key={loc.pathname} className="rise"><Routes><Route path="/" element={<Dashboard />} /><Route path="/analytics" element={<Analytics />} />
            <Route path="/device" element={<Device />} /><Route path="/settings" element={<SettingsPage />} /></Routes></div>
        </main>
      </div>
    </div>)
}
