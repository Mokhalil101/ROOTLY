import { api, ago } from '../api'
import { useApp, usePoll } from '../context'
import { Card, ErrorBox, Head, Pill, Skeleton } from '../ui'

export default function Device() {
  const { ms } = useApp()
  const d = usePoll(api.device, ms)
  const x = d.data
  const row = (k: string, v: any) => <div className="flex justify-between border-t border-line py-3 text-sm first:border-0"><dt className="text-mute">{k}</dt><dd className="font-semibold">{v}</dd></div>
  return (
    <div className="space-y-6">
      <Head title="Device" sub="Connection health and sensor availability." />
      {d.error ? <ErrorBox msg={d.error} retry={d.reload} /> : d.loading && !x ? <Skeleton className="h-64" /> : x && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><h3 className="mb-2 font-bold">Overview</h3><dl>
            {row('Device name', x.name)}{row('Device ID', x.device_id)}
            {row('Connection', <Pill s={{ label: x.state === 'live' ? 'Online · Live' : x.state === 'delayed' ? 'Online · Delayed' : 'Offline', tone: x.state === 'live' ? 'good' : x.state === 'delayed' ? 'warn' : 'bad' }} />)}
            {row('Last seen', x.last_seen ? `${new Date(x.last_seen).toLocaleString()} (${ago(x.last_seen)})` : 'Never')}
            {row('Reporting interval', `${x.interval_seconds} seconds`)}{row('Offline after', `${x.offline_after_seconds} s without data`)}</dl>
            {x.demo && <p className="mt-3 text-xs text-mute">Demo Mode: sample data, not a real device.</p>}</Card>
          <Card><h3 className="mb-2 font-bold">Sensors</h3><dl>
            {row('DHT11 · Temperature', <Pill s={x.sensors.dht11_temperature ? { label: 'Reporting', tone: 'good' } : { label: 'No data', tone: 'bad' }} />)}
            {row('DHT11 · Air humidity', <Pill s={x.sensors.dht11_humidity ? { label: 'Reporting', tone: 'good' } : { label: 'No data', tone: 'bad' }} />)}
            {row('Battery monitor', <Pill s={x.sensors.battery ? { label: 'Reporting', tone: 'good' } : { label: 'No data', tone: 'bad' }} />)}
            {row('Soil moisture sensor', <Pill s={x.sensors.soil_moisture ? { label: 'Reporting', tone: 'good' } : { label: 'No data', tone: 'bad' }} />)}</dl></Card></div>)}
    </div>)
}
