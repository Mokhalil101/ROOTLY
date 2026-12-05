# ROOTLY — Understand Your Soil.

ESP32 + DHT11 + soil sensor → InfluxDB Cloud → **FastAPI** (read-only, server-side token) → **React/Vite/Tailwind** dashboard.
The browser never talks to InfluxDB.

## Run
```bash
# backend
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # fill in INFLUXDB_* (or leave empty for Demo Mode)
uvicorn app.main:app --reload --port 8000

# frontend (second terminal)
cd frontend && npm install && npm run dev    # http://localhost:5173 (proxies /api to :8000)
```
Production: `npm run build`, serve `frontend/dist` and set `CORS_ORIGINS` accordingly.

## Connecting InfluxDB
In `backend/.env` set URL, org, bucket and a **read-only** token for that bucket.
Measurement `environment` and device `esp32-garden` are defaults. **Check your firmware's tag key** — if it isn't `device`, set `INFLUXDB_DEVICE_TAG`.
With any `INFLUXDB_*` empty, the app runs in Demo Mode: generated sample data, labelled "DEMO MODE" in the header, never presented as live.

## Soil calibration
`soil_raw` is never treated as a percentage. In **Settings**, record the raw value in dry air (dry) and in water (wet), then choose whether raw values decrease or increase with moisture. `pct = (raw − dry) / (wet − dry)`, clamped 0–100. Until you save, a banner warns that placeholder values are in use. Settings are stored in `backend/settings.json`.

## Notes
- Device status = age of the newest reading (live ≤ 90 s, delayed ≤ offline timeout, otherwise offline); it does not depend on InfluxDB merely being reachable.
- Charts use aggregated means (1 m / 10 m / 1 h / 6 h by span). Analytics min/max use raw data up to 7 days, 5-minute means beyond that. CSV export is raw.
- Endpoints: `/api/health`, `/dashboard/summary`, `/sensors/latest`, `/sensors/history`, `/device/status`, `/settings` (GET/PUT), `/analytics/summary`, `/export/csv`. Interactive docs at `/docs`.

## Battery monitoring (ESP32 firmware)
The ESP32 must send a `battery_v` field (volts) in the same `environment` measurement. Wire a 2×100 kΩ divider from battery+ → GPIO34 → GND (ADC1 pin; ADC2 conflicts with Wi-Fi), then:
```cpp
float readBatteryV() {
  uint32_t mv = 0;
  for (int i = 0; i < 16; i++) { mv += analogReadMilliVolts(34); delay(2); }
  return (mv / 16.0f) / 1000.0f * 2.0f;   // x2 = divider ratio; trim against a multimeter
}
// ... next to your other fields:
point.addField("battery_v", readBatteryV());
```
Percent = linear between *Empty* and *Full* voltage (Settings). The dashboard shows a banner, toast and optional browser notification when it reaches the alert level (default 10 %). Alerts only work while the dashboard is open.
