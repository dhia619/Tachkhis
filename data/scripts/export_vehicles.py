"""Export vehicles table to CSV."""
import csv
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "storage" / "tachkhis.db"
OUT = ROOT / "storage" / "exports" / "vehicles.csv"

if not DB.exists():
    raise SystemExit("Database not found. Create and seed it first.")
OUT.parent.mkdir(parents=True, exist_ok=True)
with sqlite3.connect(DB) as con, OUT.open("w", newline="", encoding="utf-8") as f:
    cur = con.execute("SELECT vehicle_id, vin, make, model, year, fuel_type, engine_type, transmission, mileage_km, power_kw, displacement_cc, weight_kg FROM vehicles ORDER BY vehicle_id")
    writer = csv.writer(f)
    writer.writerow([c[0] for c in cur.description])
    writer.writerows(cur.fetchall())
print(f"Exported to {OUT}")
