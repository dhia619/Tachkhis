"""Central configuration for the Tachkhis data pipeline."""
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
DATABASE_DIR = PROJECT_ROOT / "database"
SCHEMA_PATH = DATABASE_DIR / "schema.sql"
STORAGE_DIR = PROJECT_ROOT / "storage"
DB_PATH = STORAGE_DIR / "tachkhis.db"
EXPORTS_DIR = STORAGE_DIR / "exports"
DOCS_DIR = PROJECT_ROOT / "docs"

# Default generation parameters
DEFAULT_SEED = 42
DEFAULT_VEHICLE_COUNT = 500
DEFAULT_ACCIDENT_COUNT = 300