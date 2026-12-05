# ROOTLY — Understand Your Soil.

ROOTLY is an ESP32-based soil and environmental monitoring system. It collects sensor readings and sends them to InfluxDB Cloud, while a FastAPI backend processes the data and provides it to a React dashboard.

## System Architecture

```text
ESP32 + Sensors
      |
      | Wi-Fi (every 30 seconds)
      v
InfluxDB Cloud
      |
      | Read-only API access
      v
FastAPI Backend
      |
      | REST API
      v
React + TypeScript Dashboard
```

The browser communicates only with the ROOTLY backend. InfluxDB credentials remain server-side.

## Features

- Live environmental monitoring.
- Soil moisture readings and configurable calibration.
- Temperature and humidity monitoring.
- Device connection status: Live, Delayed, or Offline.
- Historical sensor readings and charts.
- Analytics with minimum, maximum, and average values.
- CSV data export.
- Configurable dashboard settings.
- Battery voltage monitoring support.
- Demo Mode with generated sample data when InfluxDB credentials are not configured.

## Hardware

| Component | ESP32 Pin |
|---|---|
| DHT11 data | GPIO 4 |
| Soil moisture analog output | GPIO 34 |
| Soil sensor power control | GPIO 27 |
| Battery voltage analog input | GPIO 35 |

**Hardware notes:**
- The soil sensor is powered only during measurement to reduce unnecessary power consumption.
- Battery monitoring is optional and currently disabled in the firmware.
- The firmware uses a voltage divider for battery voltage measurement. Verify the divider wiring and ADC readings before enabling battery monitoring.

## Technology Stack

### Firmware
- ESP32
- Arduino framework
- Wi-Fi
- DHT sensor library
- InfluxDB Client

### Backend
- Python
- FastAPI
- Uvicorn
- Pydantic
- InfluxDB Python Client
- python-dotenv

### Frontend
- React 18
- TypeScript
- Vite
- React Router
- Recharts
- Tailwind CSS
- Lucide React

## Project Structure

```text
ROOTLY/
│
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py
│   ├── requirements.txt
│   ├── .env.example
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Analytics.tsx
│   │   │   ├── Device.tsx
│   │   │   └── Settings.tsx
│   │   ├── api.ts
│   │   ├── App.tsx
│   │   ├── context.tsx
│   │   ├── index.css
│   │   ├── main.tsx
│   │   └── ui.tsx
│   └── package.json
│
├── firmware/
│   └── rootly_esp32/
│       └── rootly_esp32.ino
│
├── start-backend.bat
├── start-frontend.bat
├── README.md
└── ROOTLY Documentation.html
```

## Getting Started

### Requirements

- Python installed.
- Node.js and npm installed.
- InfluxDB Cloud account for live sensor data.
- Arduino IDE and a compatible ESP32 board for firmware deployment.

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd ROOTLY
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```bash
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your environment file using `.env.example` as a template:

```bash
copy .env.example .env
```

Configure the required InfluxDB values in `backend/.env`:

```env
INFLUXDB_URL=YOUR_INFLUXDB_URL
INFLUXDB_ORG=YOUR_INFLUXDB_ORG
INFLUXDB_BUCKET=YOUR_INFLUXDB_BUCKET
INFLUXDB_TOKEN=YOUR_READ_ONLY_TOKEN
```

The backend uses a read-only InfluxDB token.

Start the backend:

```bash
uvicorn app.main:app --reload --port 8000
```

Backend API documentation:

```text
http://localhost:8000/docs
```

### 3. Start the Frontend

Open a second terminal in the project root:

```bash
cd frontend
npm install
npm run dev
```

Open the dashboard:

```text
http://localhost:5173
```

### Windows Quick Start

You can also use the included batch files:

- `start-backend.bat` — creates the Python virtual environment if needed, installs dependencies, and starts FastAPI.
- `start-frontend.bat` — installs frontend dependencies if needed and starts the Vite development server.

Run each file in a separate terminal.

## Connecting InfluxDB Cloud

ROOTLY uses InfluxDB Cloud to store sensor measurements.

The default configuration is:

| Setting | Default |
|---|---|
| Measurement | `environment` |
| Device ID | `esp32-garden` |
| Device tag key | `device` |
| Data interval | 30 seconds |

The ESP32 firmware writes sensor measurements to InfluxDB using a write token.

The backend reads the measurements using a separate read-only token configured in its `.env` file.

Keep both tokens private.

If the required backend InfluxDB settings are missing, ROOTLY automatically switches to Demo Mode and generates sample readings. Demo data is clearly identified in the dashboard and must not be interpreted as real sensor measurements.

## Sensor Data

The firmware sends the following fields:

| Field | Description |
|---|---|
| `temperature` | Temperature in Celsius |
| `humidity` | Relative humidity |
| `soil_raw` | Raw analog soil sensor reading |
| `battery_v` | Battery voltage, when enabled |

## Soil Moisture Calibration

Raw soil sensor readings are not treated as percentages directly.

Calibration is configured from the Settings page:

1. Record the sensor's raw value in dry conditions.
2. Record its raw value in wet conditions.
3. Select whether raw readings increase or decrease as moisture increases.
4. Save the calibration.

The backend converts raw readings into a percentage using:

```text
soil_percentage =
    (soil_raw - soil_dry)
    / (soil_wet - soil_dry)
    * 100
```

The result is clamped between 0% and 100%.

Settings are persisted in `backend/settings.json`.

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Backend health and configuration status |
| `/api/dashboard/summary` | GET | Dashboard summary |
| `/api/sensors/latest` | GET | Latest sensor readings |
| `/api/sensors/history` | GET | Historical readings |
| `/api/device/status` | GET | Device connection status |
| `/api/settings` | GET | Retrieve settings |
| `/api/settings` | PUT | Update settings |
| `/api/analytics/summary` | GET | Analytics and period comparison |
| `/api/export/csv` | GET | Export readings as CSV |

Interactive API documentation is available at `/docs`.

## Battery Monitoring

The firmware includes optional battery voltage measurement support through GPIO 35.

Battery monitoring is currently disabled by default:

```cpp
const bool HAS_BATTERY = false;
```

Enable it only after correctly wiring and testing the battery voltage divider.

The backend calculates battery percentage using configurable empty and full voltage values. Battery alerts are configurable through dashboard settings.

## Production Build

Build the frontend:

```bash
cd frontend
npm install
npm run build
```

The production output is generated in:

```text
frontend/dist/
```

For production deployment, configure the frontend hosting, backend hosting, API routing, and `CORS_ORIGINS` according to your deployment environment.

## Security

- Never commit `.env` files.
- Never expose InfluxDB tokens or Wi-Fi passwords.
- Use a read-only InfluxDB token for the backend.
- Use a separate write token for the ESP32 firmware.
- Keep private credentials outside the public repository.

## Project Identity

**ROOTLY — Understand Your Soil.**

An IoT-based environmental monitoring system designed to make soil and environmental data easier to understand through connected sensors and a web dashboard.
