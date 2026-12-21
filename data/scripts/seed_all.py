"""Seed the complete relational dataset in one transaction."""
from __future__ import annotations

import argparse
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from config import DB_PATH, DEFAULT_ACCIDENT_COUNT, DEFAULT_SEED, DEFAULT_VEHICLE_COUNT
from database.create_db import create_database
from generators.related_data import generate_related_data
from generators.vehicles import generate_vehicles

TABLES = (
    "vehicles", "accidents", "accident_vehicles", "system_conditions",
    "fault_codes", "warnings_before_crash", "history_events",
)


def _insert_rows(
    connection: sqlite3.Connection, table_name: str, rows: list[dict],
) -> None:
    if not rows:
        return
    columns = tuple(rows[0])
    column_sql = ", ".join(f'"{column}"' for column in columns)
    placeholders = ", ".join(f":{column}" for column in columns)
    connection.executemany(
        f'INSERT INTO "{table_name}" ({column_sql}) VALUES ({placeholders})',
        rows,
    )


def seed_database(
    *, count: int = DEFAULT_VEHICLE_COUNT,
    accident_count: int = DEFAULT_ACCIDENT_COUNT,
    seed: int = DEFAULT_SEED,
    db_path: Path = DB_PATH,
    reset: bool = False,
) -> dict[str, int]:
    """Create and populate all tables, reusing only a vehicles-only database."""
    if count < 1:
        raise ValueError("vehicle count must be at least 1")
    if accident_count < 0 or accident_count > count:
        raise ValueError("accident count must be between 0 and vehicle count")

    db_path = Path(db_path)
    if reset:
        create_database(overwrite=True, db_path=db_path)
    elif not db_path.exists():
        create_database(db_path=db_path)

    connection = sqlite3.connect(db_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        existing_tables = {
            row["name"] for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' "
                "AND name NOT LIKE 'sqlite_%'"
            )
        }
        missing_tables = set(TABLES) - existing_tables
        if missing_tables:
            if not existing_tables:
                connection.close()
                create_database(overwrite=True, db_path=db_path)
                connection = sqlite3.connect(db_path)
                connection.row_factory = sqlite3.Row
                connection.execute("PRAGMA foreign_keys = ON")
            else:
                raise RuntimeError(
                    "Database schema is incomplete; use --reset to recreate it. "
                    f"Missing tables: {', '.join(sorted(missing_tables))}"
                )

        counts = {
            table: connection.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
            for table in TABLES
        }
        non_vehicle_data = {name: value for name, value in counts.items()
                            if name != "vehicles" and value}
        if non_vehicle_data:
            raise RuntimeError(
                "Database already contains related records; refusing to duplicate data. "
                "Use --reset to regenerate it."
            )
        has_existing_vehicles = counts["vehicles"] > 0
        if has_existing_vehicles and counts["vehicles"] != count:
            raise RuntimeError(
                f"Database already contains {counts['vehicles']} vehicles, but --count "
                f"is {count}. Match the existing count or use --reset."
            )

        vehicles = (
            [dict(row) for row in connection.execute(
                "SELECT * FROM vehicles ORDER BY vehicle_id"
            )]
            if has_existing_vehicles else generate_vehicles(count, seed)
        )
        generated = generate_related_data(vehicles, accident_count, seed)

        if not has_existing_vehicles:
            _insert_rows(connection, "vehicles", vehicles)
        for table in TABLES[1:]:
            _insert_rows(connection, table, generated[table])

        violations = connection.execute("PRAGMA foreign_key_check").fetchall()
        if violations:
            raise RuntimeError(f"Foreign key validation failed: {violations[:3]}")
        with connection:
            pass
        return {
            "vehicles": len(vehicles),
            **{table: len(generated[table]) for table in TABLES[1:]},
        }
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Generate fictional vehicle, accident, condition and history data."
    )
    parser.add_argument("--count", type=int, default=DEFAULT_VEHICLE_COUNT)
    parser.add_argument("--accidents", type=int, default=DEFAULT_ACCIDENT_COUNT)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    parser.add_argument("--database", type=Path, default=DB_PATH)
    parser.add_argument(
        "--reset", action="store_true",
        help="Replace the target database and regenerate vehicles too.",
    )
    args = parser.parse_args(argv)

    try:
        counts = seed_database(
            count=args.count,
            accident_count=args.accidents,
            seed=args.seed,
            db_path=args.database,
            reset=args.reset,
        )
    except (FileNotFoundError, FileExistsError, RuntimeError, ValueError) as error:
        parser.error(str(error))
    print(f"Database populated: {args.database}")
    for table, row_count in counts.items():
        print(f"  {table}: {row_count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
