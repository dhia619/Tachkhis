import csv
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
DATA_ROOT = REPOSITORY_ROOT / "data"
sys.path.insert(0, str(DATA_ROOT))

from database.create_db import create_database
from generators.vehicles import generate_vehicles

PIPELINE = REPOSITORY_ROOT / "data" / "scripts" / "run_pipeline.py"
SEEDER = REPOSITORY_ROOT / "data" / "scripts" / "seed_all.py"
TABLES = (
    "vehicles", "accidents", "accident_vehicles", "system_conditions",
    "fault_codes", "warnings_before_crash", "history_events",
)


class DataPipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.root = Path(self.temp_dir.name)
        self.database = self.root / "demo.db"
        self.exports = self.root / "exports"
        result = subprocess.run(
            [
                sys.executable, str(PIPELINE), "--count", "24", "--accidents", "15",
                "--seed", "42", "--database", str(self.database),
                "--output-dir", str(self.exports),
            ],
            cwd=REPOSITORY_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_pipeline_populates_related_tables_and_exports_each_table(self):
        connection = sqlite3.connect(self.database)
        try:
            counts = {
                table: connection.execute(
                    f'SELECT COUNT(*) FROM "{table}"'
                ).fetchone()[0]
                for table in TABLES
            }
            self.assertEqual(counts["vehicles"], 24)
            self.assertEqual(counts["accidents"], 15)
            self.assertGreaterEqual(counts["accident_vehicles"], 15)
            self.assertEqual(counts["system_conditions"], 24 * 20 * 3)
            self.assertGreater(counts["fault_codes"], 0)
            self.assertGreater(counts["warnings_before_crash"], 0)
            self.assertEqual(connection.execute("PRAGMA foreign_key_check").fetchall(), [])
            self.assertEqual(
                connection.execute(
                    "SELECT COUNT(*) FROM warnings_before_crash w "
                    "JOIN accidents a USING (accident_id) "
                    "WHERE w.warning_datetime > a.accident_datetime"
                ).fetchone()[0],
                0,
            )
            self.assertEqual(
                connection.execute(
                    "SELECT COUNT(*) FROM system_conditions c "
                    "JOIN accident_vehicles av USING (vehicle_id) "
                    "JOIN accidents a USING (accident_id) "
                    "WHERE c.inspection_datetime > a.accident_datetime"
                ).fetchone()[0],
                0,
            )
            self.assertEqual(
                connection.execute(
                    "SELECT COUNT(*) FROM history_events h "
                    "JOIN accident_vehicles av USING (vehicle_id) "
                    "JOIN accidents a USING (accident_id) "
                    "WHERE h.event_datetime > a.accident_datetime"
                ).fetchone()[0],
                0,
            )
            self.assertEqual(
                connection.execute(
                    "SELECT COUNT(*) FROM fault_codes f "
                    "JOIN vehicles v USING (vehicle_id) "
                    "WHERE substr(f.recorded_at, 1, 4) < CAST(v.year AS TEXT)"
                ).fetchone()[0],
                0,
            )
        finally:
            connection.close()

        for table in TABLES:
            with self.subTest(table=table):
                with (self.exports / f"{table}.csv").open(
                    newline="", encoding="utf-8",
                ) as stream:
                    self.assertEqual(
                        len(list(csv.DictReader(stream))), counts[table],
                    )

    def test_seed_refuses_to_duplicate_existing_related_data(self):
        connection = sqlite3.connect(self.database)
        before = connection.execute(
            "SELECT COUNT(*) FROM system_conditions"
        ).fetchone()[0]
        connection.close()
        result = subprocess.run(
            [
                sys.executable, str(SEEDER), "--count", "24", "--accidents", "15",
                "--database", str(self.database),
            ],
            cwd=REPOSITORY_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--reset", result.stderr)
        connection = sqlite3.connect(self.database)
        after = connection.execute(
            "SELECT COUNT(*) FROM system_conditions"
        ).fetchone()[0]
        connection.close()
        self.assertEqual(before, after)

    def test_seed_completes_a_vehicles_only_database_without_replacing_vehicles(self):
        partial_database = self.root / "vehicles-only.db"
        create_database(db_path=partial_database)
        vehicles = generate_vehicles(12, 42)
        columns = tuple(vehicles[0])
        connection = sqlite3.connect(partial_database)
        try:
            connection.executemany(
                "INSERT INTO vehicles (" + ", ".join(columns) + ") VALUES ("
                + ", ".join("?" for _ in columns) + ")",
                [tuple(row[column] for column in columns) for row in vehicles],
            )
            connection.commit()
        finally:
            connection.close()

        result = subprocess.run(
            [
                sys.executable, str(SEEDER), "--count", "12", "--accidents", "5",
                "--database", str(partial_database),
            ],
            cwd=REPOSITORY_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        connection = sqlite3.connect(partial_database)
        try:
            self.assertEqual(
                connection.execute("SELECT COUNT(*) FROM vehicles").fetchone()[0], 12,
            )
            self.assertEqual(
                connection.execute("SELECT COUNT(*) FROM accidents").fetchone()[0], 5,
            )
            self.assertEqual(
                connection.execute("SELECT COUNT(*) FROM system_conditions").fetchone()[0],
                12 * 20 * 3,
            )
        finally:
            connection.close()

    def test_vehicle_catalogue_uses_tunisia_oriented_models(self):
        from generators.vehicles import PROFILES
        models = {(make, model) for make, model, *_ in PROFILES}
        self.assertIn(("Dacia", "Dokker"), models)
        self.assertNotIn(("Dacia", "Lodgy"), models)
        self.assertIn(("Kia", "Picanto"), models)
        self.assertIn(("Hyundai", "Grand i10"), models)
        self.assertIn(("Suzuki", "Celerio"), models)


if __name__ == "__main__":
    unittest.main()
