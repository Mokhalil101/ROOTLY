import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { api, DEFAULTS, Settings, Summary } from './api'

export function usePoll<T>(fn: () => Promise<T>, ms: number, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const busy = useRef(false), token = useRef(0)
  const run = useCallback(async () => {
    if (busy.current) return // never run duplicate requests
    busy.current = true
    const t = ++token.current
    try { const d = await fn(); if (t === token.current) { setData(d); setError(null) } }
    catch (e: any) { if (t === token.current) setError(e.message) }
    finally { busy.current = false; if (t === token.current) setLoading(false) }
  }, deps)
  useEffect(() => {
    busy.current = false; setLoading(true); run()
    if (!ms) return
    const id = setInterval(run, ms)
    return () => clearInterval(id)
  }, [run, ms])
  return { data, error, loading, reload: run }
}

type Ctx = { settings: Settings; save: (s: Settings) => Promise<void>; toast: (m: string, err?: boolean) => void
  summary: any; ms: number }
const C = createContext<Ctx>(null as any)
export const useApp = () => useContext(C)

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [toasts, setToasts] = useState<{ id: number; msg: string; err: boolean }[]>([])
  const toast = (msg: string, err = false) => {
    const id = Math.random(); setToasts(t => [...t, { id, msg, err }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500)
  }
  useEffect(() => { api.settings().then(setSettings).catch(() => toast('Could not load settings', true)) }, [])
  useEffect(() => { document.documentElement.classList.toggle('dark', settings.theme === 'dark') }, [settings.theme])
  const ms = settings.refresh_seconds * 1000
  const summary = usePoll(api.summary, ms)
  const fired = useRef(false)
  useEffect(() => { // alert once when battery drops to the threshold; re-arm after it recovers
    const b = summary.data?.battery
    if (!b || b.pct == null) return
    if (b.low && !fired.current) {
      fired.current = true
      toast(`Battery low: ${b.pct}% — please charge the device`, true)
      if ('Notification' in window && Notification.permission === 'granted') new Notification('ROOTLY · Battery low', { body: `ESP32 Garden battery is at ${b.pct}%. Please charge it.` })
    }
    if (!b.low && b.pct > b.threshold + 5) fired.current = false
  }, [summary.data])
  const save = async (s: Settings) => { setSettings(await api.saveSettings(s)); toast('Settings saved') }
  return (
    <C.Provider value={{ settings, save, toast, summary, ms }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status" aria-live="polite">
        {toasts.map(t => <div key={t.id} className={`rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.err ? 'bg-coral text-white' : 'bg-forest text-white'}`}>{t.msg}</div>)}
      </div>
    </C.Provider>
  )
}
