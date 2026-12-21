"""Seed the complete database and export every table with one command."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import DB_PATH, DEFAULT_ACCIDENT_COUNT, DEFAULT_SEED, DEFAULT_VEHICLE_COUNT, EXPORTS_DIR
from export_all import export_tables
from seed_all import seed_database


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Generate the fictional dataset and export its tables to CSV."
    )
    parser.add_argument("--count", type=int, default=DEFAULT_VEHICLE_COUNT)
    parser.add_argument("--accidents", type=int, default=DEFAULT_ACCIDENT_COUNT)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    parser.add_argument("--database", type=Path, default=DB_PATH)
    parser.add_argument("--output-dir", type=Path, default=EXPORTS_DIR)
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
        paths = export_tables(args.database, args.output_dir, seed=args.seed)
    except (FileNotFoundError, FileExistsError, RuntimeError, ValueError) as error:
        parser.error(str(error))

    print(f"Database populated: {args.database}")
    for table, row_count in counts.items():
        print(f"  {table}: {row_count}")
    print(f"CSV files exported to: {args.output_dir}")
    for path in paths:
        print(f"  {path.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
