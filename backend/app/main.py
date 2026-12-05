"""ROOTLY API - reads ESP32 data from InfluxDB Cloud (read-only) and serves it to the dashboard."""
import csv, io, json, math, os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, model_validator

load_dotenv()
URL, ORG, BUCKET, TOKEN = (os.getenv(k) for k in ("INFLUXDB_URL", "INFLUXDB_ORG", "INFLUXDB_BUCKET", "INFLUXDB_TOKEN"))
MEAS = os.getenv("INFLUXDB_MEASUREMENT", "environment")
DEVICE = os.getenv("DEVICE_ID", "esp32-garden")
DEVICE_TAG = os.getenv("INFLUXDB_DEVICE_TAG", "device")
DEMO = not all([URL, ORG, BUCKET, TOKEN])
SETTINGS_FILE = Path(os.getenv("SETTINGS_FILE", "settings.json"))
FIELDS = ("temperature", "humidity", "soil_raw", "battery_v")
EVERY_SEC = {"30s": 30, "1m": 60, "5m": 300, "10m": 600, "1h": 3600, "6h": 21600}
RANGES = {"1h": timedelta(hours=1), "24h": timedelta(hours=24), "7d": timedelta(days=7), "30d": timedelta(days=30)}

app = FastAPI(title="ROOTLY API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["GET", "PUT"], allow_headers=["*"])


# ---------- schemas ----------
class Settings(BaseModel):
    soil_dry: float = 3200      # raw value in dry air
    soil_wet: float = 1400      # raw value submerged in water
    soil_direction: Literal["decreasing", "increasing"] = "decreasing"  # how raw changes as soil gets wetter
    calibrated: bool = False    # false until the user saves their own calibration
    temp_unit: Literal["C", "F"] = "C"
    refresh_seconds: int = Field(30, ge=10, le=600)
    offline_after_seconds: int = Field(120, ge=60, le=3600)
    theme: Literal["light", "dark"] = "light"
    battery_alert_pct: int = Field(10, ge=1, le=50)
    battery_empty_v: float = 3.3   # Li-ion cut-off
    battery_full_v: float = 4.2

    @model_validator(mode="after")
    def _check(self):
        if self.soil_dry == self.soil_wet:
            raise ValueError("Dry and wet calibration values must differ")
        if (self.soil_direction == "decreasing") != (self.soil_dry > self.soil_wet):
            raise ValueError("For 'decreasing' sensors dry must be higher than wet; for 'increasing' dry must be lower")
        if self.battery_empty_v >= self.battery_full_v:
            raise ValueError("Battery empty voltage must be lower than full voltage")
        return self


class Point(BaseModel):
    time: datetime
    soil_raw: Optional[float] = None
    soil_pct: Optional[float] = None
    temperature: Optional[float] = None
    humidity: Optional[float] = None
    battery_v: Optional[float] = None
    battery_pct: Optional[float] = None


class HistoryOut(BaseModel):
    demo: bool
    every: Optional[str]
    points: list[Point]


class LatestOut(BaseModel):
    demo: bool
    latest: Optional[Point]
    readings: list[Point]


def load_settings() -> Settings:
    try:
        return Settings(**json.loads(SETTINGS_FILE.read_text()))
    except Exception:
        return Settings()


# ---------- data access ----------
def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(d: datetime) -> str:
    return d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def every_for(span: timedelta) -> str:
    s = span.total_seconds()
    return "1m" if s <= 7200 else "10m" if s <= 172800 else "1h" if s <= 864000 else "6h"


def demo_rows(start, end, every):
    step, end, out = EVERY_SEC[every or "30s"], min(end, now()), []
    t = int(start.timestamp()) // step * step
    while t <= end.timestamp():
        h = t / 3600
        out.append({"time": datetime.fromtimestamp(t, timezone.utc),
                    "temperature": round(23 + 5 * math.sin((h - 9) / 24 * 2 * math.pi), 1),
                    "humidity": round(55 - 12 * math.sin((h - 9) / 24 * 2 * math.pi) + 4 * math.sin(h), 1),
                    "soil_raw": round(2400 + 450 * math.sin(h / 9)),
                    "battery_v": round(3.75 + 0.45 * math.sin(h / 30), 2)})
        t += step
    return out


def influx_rows(start, end, every, last=False):
    from influxdb_client import InfluxDBClient
    flt = " or ".join(f'r._field=="{f}"' for f in FIELDS)
    flux = (f'from(bucket:"{BUCKET}") |> range(start:{iso(start)}, stop:{iso(end)}) '
            f'|> filter(fn:(r)=> r._measurement=="{MEAS}" and r["{DEVICE_TAG}"]=="{DEVICE}" and ({flt})) ')
    if last:
        flux += "|> last() "
    elif every:
        flux += f"|> aggregateWindow(every:{every}, fn:mean, createEmpty:false) "
    flux += '|> pivot(rowKey:["_time"], columnKey:["_field"], valueColumn:"_value")'
    try:
        with InfluxDBClient(url=URL, token=TOKEN, org=ORG, timeout=10_000) as c:
            tables = c.query_api().query(flux)
    except Exception as e:  # never leak credentials
        raise HTTPException(503, f"InfluxDB unavailable ({type(e).__name__})")
    rows = []
    for t in tables:
        for r in t.records:
            rows.append({"time": r.get_time(), **{f: (None if r.values.get(f) is None else float(r.values[f])) for f in FIELDS}})
    return sorted(rows, key=lambda r: r["time"])


def pct(raw, s: Settings):
    if raw is None:
        return None
    return round(max(0.0, min(100.0, (raw - s.soil_dry) / (s.soil_wet - s.soil_dry) * 100)), 1)


def bat_pct(v, s: Settings):
    if v is None:
        return None
    return round(max(0.0, min(100.0, (v - s.battery_empty_v) / (s.battery_full_v - s.battery_empty_v) * 100)), 0)


def to_points(rows, s):
    return [Point(time=r["time"], soil_raw=r["soil_raw"], soil_pct=pct(r["soil_raw"], s),
                  temperature=r["temperature"], humidity=r["humidity"],
                  battery_v=r["battery_v"], battery_pct=bat_pct(r["battery_v"], s)) for r in rows]


def query(start, end, every=None):
    return demo_rows(start, end, every) if DEMO else influx_rows(start, end, every)


def latest_point(s) -> Optional[Point]:
    if DEMO:
        rows = demo_rows(now() - timedelta(minutes=2), now(), "30s")
        return to_points(rows[-1:], s)[0]
    rows = influx_rows(now() - timedelta(days=30), now(), None, last=True)
    if not rows:
        return None
    merged = {"time": max(r["time"] for r in rows)}
    for f in FIELDS:
        merged[f] = next((r[f] for r in reversed(rows) if r[f] is not None), None)
    return to_points([merged], s)[0]


# ---------- status helpers ----------
def band(v, edges, labels):
    if v is None:
        return {"label": "No data", "tone": "none"}
    for e, (lab, tone) in zip(edges, labels):
        if v < e:
            return {"label": lab, "tone": tone}
    return {"label": labels[-1][0], "tone": labels[-1][1]}


def statuses(p: Optional[Point], s: Settings):
    g = lambda k: getattr(p, k) if p else None
    return {
        "soil": band(g("soil_pct"), [30, 50, 75], [("Dry", "bad"), ("Moderate", "warn"), ("Optimal", "good"), ("Wet", "warn")]),
        "temperature": band(g("temperature"), [12, 28.01, 35], [("Cold", "warn"), ("Comfortable", "good"), ("Warm", "warn"), ("Hot", "bad")]),
        "battery": band(g("battery_pct"), [s.battery_alert_pct, max(25, s.battery_alert_pct + 10), 101], [("Critical", "bad"), ("Low", "warn"), ("Good", "good")]),
        "humidity": band(g("humidity"), [30, 60.01, 80], [("Dry air", "warn"), ("Comfortable", "good"), ("Humid", "warn"), ("Very humid", "bad")]),
    }


def battery_info(p: Optional[Point], s: Settings):
    pc = p.battery_pct if p else None
    return {"pct": pc, "volts": p.battery_v if p else None, "threshold": s.battery_alert_pct,
            "low": pc is not None and pc <= s.battery_alert_pct}


def device_state(p: Optional[Point], s: Settings):
    if not p:
        return {"state": "offline", "online": False, "last_seen": None, "age_seconds": None}
    age = (now() - p.time).total_seconds()
    state = "live" if age <= 90 else "delayed" if age <= s.offline_after_seconds else "offline"
    return {"state": state, "online": state != "offline", "last_seen": p.time, "age_seconds": int(age)}


def stats(points, key):
    v = [getattr(p, key) for p in points if getattr(p, key) is not None]
    return {"count": len(v), "min": min(v) if v else None, "max": max(v) if v else None,
            "avg": round(sum(v) / len(v), 2) if v else None}


def window(start, end):
    if end <= start:
        raise HTTPException(422, "'end' must be after 'start'")
    if end - start > timedelta(days=90):
        raise HTTPException(422, "Maximum range is 90 days")


# ---------- routes ----------
@app.get("/api/health")
def health():
    return {"status": "ok", "demo": DEMO, "influx_configured": not DEMO}


@app.get("/api/sensors/latest", response_model=LatestOut)
def sensors_latest(limit: int = Query(10, ge=1, le=100)):
    s = load_settings()
    rows = query(now() - timedelta(hours=24), now())[-limit:]
    return LatestOut(demo=DEMO, latest=latest_point(s), readings=list(reversed(to_points(rows, s))))


@app.get("/api/sensors/history", response_model=HistoryOut)
def history(range: Optional[Literal["1h", "24h", "7d", "30d"]] = None,
            start: Optional[datetime] = None, end: Optional[datetime] = None):
    s = load_settings()
    if start and end:
        window(start, end)
    else:
        end, start = now(), now() - RANGES[range or "24h"]
    every = every_for(end - start)
    return HistoryOut(demo=DEMO, every=every, points=to_points(query(start, end, every), s))


@app.get("/api/device/status")
def device_status():
    s = load_settings()
    p = latest_point(s)
    st = device_state(p, s)
    fresh = st["online"]
    return {"demo": DEMO, "name": "ESP32 Garden", "device_id": DEVICE, "interval_seconds": 30,
            "offline_after_seconds": s.offline_after_seconds, **st,
            "sensors": {"dht11_temperature": fresh and p.temperature is not None,
                        "dht11_humidity": fresh and p.humidity is not None,
                        "soil_moisture": fresh and p.soil_raw is not None,
                        "battery": fresh and p.battery_v is not None}}


@app.get("/api/dashboard/summary")
def dashboard_summary():
    s = load_settings()
    p = latest_point(s)
    hour = to_points(query(now() - timedelta(hours=1), now(), "1m"), s)
    trend = {}
    for k in ("soil_pct", "temperature", "humidity"):
        v = [getattr(x, k) for x in hour if getattr(x, k) is not None]
        trend[k] = round(v[-1] - v[0], 1) if len(v) > 1 else None
    return {"demo": DEMO, "latest": p, "status": statuses(p, s), "battery": battery_info(p, s), "trend": trend, "device": device_state(p, s),
            "calibrated": s.calibrated}


@app.get("/api/settings", response_model=Settings)
def get_settings():
    return load_settings()


@app.put("/api/settings", response_model=Settings)
def put_settings(s: Settings):
    try:
        SETTINGS_FILE.write_text(s.model_dump_json(indent=2))
    except OSError:
        raise HTTPException(500, "Could not persist settings")
    return s


@app.get("/api/analytics/summary")
def analytics(start: datetime, end: datetime, compare: bool = False):
    window(start, end)
    s = load_settings()

    def period(a, b):
        every = None if b - a <= timedelta(days=7) else "5m"  # raw data for min/max where practical
        pts = to_points(query(a, b, every), s)
        return {"start": a, "end": b, "stats": {k: stats(pts, k) for k in ("soil_pct", "temperature", "humidity")}}

    span = end - start
    return {"demo": DEMO, "current": period(start, end), "previous": period(start - span, start) if compare else None}


@app.get("/api/export/csv")
def export_csv(start: datetime, end: datetime):
    window(start, end)
    s = load_settings()
    pts = to_points(query(start, end), s)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["timestamp_utc", "soil_raw", "soil_moisture_pct", "temperature_c", "humidity_pct", "battery_v", "battery_pct"])
    for p in pts:
        w.writerow([iso(p.time), p.soil_raw, p.soil_pct, p.temperature, p.humidity, p.battery_v, p.battery_pct])
    buf.seek(0)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="rootly-{DEVICE}.csv"'})
