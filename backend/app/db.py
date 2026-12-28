"""SQLite-backed local recipe catalog with seed upgrades."""
import json
import sqlite3
from contextlib import closing
from pathlib import Path

DEFAULT_DB = Path(__file__).parent.parent / "data" / "recipes.sqlite3"
SEED_FILE = Path(__file__).with_name("recipes.json")


def connect(path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


def initialize(path: Path) -> None:
    """Create or upgrade the read-only bundled catalog without deleting user data."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as conn, conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS recipes (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            minutes INTEGER NOT NULL CHECK(minutes > 0),
            ingredients TEXT NOT NULL,
            steps TEXT NOT NULL,
            equipment TEXT NOT NULL DEFAULT 'Stovetop'
        )""")
        columns = {r["name"] for r in conn.execute("PRAGMA table_info(recipes)")}
        if "equipment" not in columns:
            conn.execute("ALTER TABLE recipes ADD COLUMN equipment TEXT NOT NULL DEFAULT 'Stovetop'")
        seeds = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        conn.executemany(
            """INSERT INTO recipes (id, name, category, minutes, ingredients, steps, equipment)
               VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET name=excluded.name, category=excluded.category,
                 minutes=excluded.minutes, ingredients=excluded.ingredients,
                 steps=excluded.steps, equipment=excluded.equipment""",
            [(r["id"], r["name"], r["category"], r["minutes"],
              json.dumps(r["ingredients"]), json.dumps(r["steps"]), r["equipment"]) for r in seeds],
        )


def list_recipes(path: Path) -> list[dict]:
    with closing(connect(path)) as conn:
        rows = conn.execute("SELECT * FROM recipes ORDER BY name COLLATE NOCASE, id").fetchall()
    return [{**dict(row), "ingredients": json.loads(row["ingredients"]),
             "steps": json.loads(row["steps"])} for row in rows]
