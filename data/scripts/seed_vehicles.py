"""Insert generated vehicles into the project's SQLite database."""
import argparse
import sqlite3
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from generators.vehicles import generate_vehicles, PROFILES
DB_PATH = ROOT / "storage" / "tachkhis.db"

SQL = """INSERT INTO vehicles
(vehicle_id, vin, make, model, year, fuel_type, engine_type, transmission,
 mileage_km, power_kw, displacement_cc, weight_kg)
VALUES (:vehicle_id, :vin, :make, :model, :year, :fuel_type, :engine_type,
 :transmission, :mileage_km, :power_kw, :displacement_cc, :weight_kg)"""

def main():
    parser = argparse.ArgumentParser(description="Generate vehicle records")
    parser.add_argument("--count", type=int, default=500)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    if not DB_PATH.exists():
        raise SystemExit(f"Database not found: {DB_PATH}. Run database/create_db.py first.")
    records = generate_vehicles(args.count, args.seed)
    con = sqlite3.connect(DB_PATH)
    try:
        existing = con.execute("SELECT COUNT(*) FROM vehicles").fetchone()[0]
        if existing:
            raise SystemExit(f"vehicles already contains {existing} rows; refusing to append duplicates.")
        with con:
            con.executemany(SQL, records)
    finally:
        con.close()
    print(f"Inserted {len(records)} vehicles from {len(PROFILES)} model profiles.")

if __name__ == "__main__":
    main()
