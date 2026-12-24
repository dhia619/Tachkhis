# Tachkhis — Vehicle Pre-Accident Condition App (Team 3)

Standalone web application presenting the pre-accident technical condition of vehicles (mechanical anomalies, OBD-II fault codes, inspection/maintenance history, pre-crash warning lights, statistical analyses, and one-click PDF/CSV reporting).

> **Fictional Data & Ethics Notice**  
> All data in this application is **fictional** and generated deterministically by script (`server/scripts/generate_data.mjs`). Observed associations do **not** prove a causal link with an accident; automated statuses are an aid for the human analyst. VINs and plate numbers are fictional personal data.  
> **Scope (Team 3):** vehicle state before the accident only (no driver behavior, media/sound, or cross-team data merging).

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **3D Explorer:** Three.js via React Three Fiber & `@react-three/drei` (procedural transparent wireframe CAD vehicle with 17 individually named, clickable zones)
- **Charts:** Recharts
- **Backend:** Node.js (Express) with built-in SQLite (`node:sqlite`, `data/tachkhis.db`)
- **Reports:** `jsPDF` + `jspdf-autotable` (10-section PDF) & UTF-8 BOM CSV exports

## Getting Started

1. **Install dependencies** (already installed if `node_modules` exists):
   ```bash
   npm install
   ```

2. **Generate or enlarge the fictional 6-table SQLite dataset:**
   ```bash
   npm run seed
   # or generate a larger dataset:
   node --no-warnings server/scripts/generate_data.mjs --vehicles 80 --accidents 55
   ```

3. **Run in development mode** (API on `:3001`, Vite frontend on `:5173`):
   ```bash
   npm run dev
   ```

4. **Build and run in production mode** (serves both API and built UI on `:3001`):
   ```bash
   npm run build
   npm run server
   ```

## The Six Database Tables (`data/tachkhis.db`)

- `vehicles` — technical specifications, VIN, plate, mileage, engine type
- `accidents` — case reference, date, location, severity, linked `vehicle_id`
- `system_conditions` — 17 mapped 3D zones (`brake_front_left`, `tire_rear_right`, `engine_bay`, `electronics_abs`, etc.) across 3 historical inspection snapshots
- `fault_codes` — OBD-II diagnostic trouble codes with plain-language FR/EN explanations
- `warnings_before_crash` — vehicle-health warning signals prior to the event (ABS, ESC, tire pressure, engine, brake, battery)
- `history_events` — inspections, maintenance, repairs, recalls

## The Eight Pages

1. **Accidents (Home)** — searchable/filterable accident cases with red part counts; standalone vehicles tab
2. **Vehicle Explorer (3D)** — glowing transparent wireframe car, orbit/zoom, preset views (`Front`, `Rear`, `Top`, `Underside`, `Interior`), X-ray switch, layer filters, `"Show only problems"` mode, time slider, pulsing red parts, and accessible detail panel (bottom sheet on mobile/tablet)
3. **Fleet Overview** — 6 KPIs, 6 multi-filters (including Make → e.g. Peugeot), 6 Recharts visualizations
4. **Diagnostics** — OBD-II fault codes grouped by system with plain-language detail card and direct jump to 3D zone
5. **Vehicle History** — inspections, maintenance, repairs, recalls, and pre-crash alerts
6. **Analysis** — 6 statistical questions with live charts and non-causal interpretations
7. **Data Sources** — provenance explorer (origin, date, reliability label) across all 6 tables
8. **Reports** — one-click 10-section PDF report per accident/vehicle + CSV table exports

## API Endpoints

- `GET /api/health`
- `GET /api/accidents`
- `GET /api/vehicles` & `GET /api/vehicles/:id`
- `GET /api/fleet/stats`
- `GET /api/diagnostics`
- `GET /api/history`
- `GET /api/analysis`
- `GET /api/sources`
- `GET /api/reports/:type/:id` (`accident` | `vehicle`)
- `GET /api/export/csv/:table`
