"""Create the Tachkhis SQLite database from database/schema.sql."""
from pathlib import Path
import sqlite3
import sys

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from config import DB_PATH, SCHEMA_PATH


def create_database(
    *, overwrite: bool = False, db_path: Path = DB_PATH,
) -> Path:
    """Create the database; preserve an existing DB unless overwrite=True."""
    if not SCHEMA_PATH.exists():
        raise FileNotFoundError(f"Schema file not found: {SCHEMA_PATH}")

    db_path = Path(db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        if not overwrite:
            raise FileExistsError(
                f"Database already exists: {db_path}. "
                "Back it up and use create_database(overwrite=True) to recreate it."
            )
        db_path.unlink()

    connection = sqlite3.connect(db_path)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        connection.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        connection.commit()
    except Exception:
        connection.rollback()
        connection.close()
        db_path.unlink(missing_ok=True)
        raise
    else:
        connection.close()
    return db_path


if __name__ == "__main__":
    print(f"Database created: {create_database()}")