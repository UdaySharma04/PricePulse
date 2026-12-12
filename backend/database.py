import os
import sqlite3
from pathlib import Path

if os.environ.get("VERCEL"):
    DB_PATH = Path("/tmp/price_pulse.db")
else:
    DB_PATH = Path(__file__).resolve().parent / "price_pulse.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT UNIQUE NOT NULL,
            product_name TEXT NOT NULL,
            category TEXT NOT NULL,
            pack_size REAL NOT NULL DEFAULT 100,
            unit TEXT NOT NULL DEFAULT 'g',
            cost_inr REAL NOT NULL,
            current_price_inr REAL NOT NULL,
            stock_units INTEGER NOT NULL DEFAULT 0,
            min_margin_pct REAL NOT NULL DEFAULT 20.0,
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sales_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL,
            month TEXT NOT NULL,
            units_sold INTEGER NOT NULL,
            price_inr REAL NOT NULL,
            UNIQUE(sku, month),
            FOREIGN KEY (sku) REFERENCES products(sku) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS competitor_listings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            competitor TEXT NOT NULL,
            listing_title TEXT NOT NULL,
            pack_size REAL NOT NULL DEFAULT 100,
            unit TEXT NOT NULL DEFAULT 'g',
            price_inr REAL NOT NULL,
            in_stock INTEGER NOT NULL DEFAULT 1,
            observed_date TEXT NOT NULL,
            source_type TEXT NOT NULL DEFAULT 'synthetic_demo',
            source_label TEXT NOT NULL DEFAULT 'Synthetic Demo Market Feed'
        );

        CREATE TABLE IF NOT EXISTS product_matches (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL,
            competitor_listing_id INTEGER NOT NULL,
            similarity_score REAL NOT NULL,
            match_status TEXT NOT NULL DEFAULT 'auto_matched',
            updated_at TEXT DEFAULT (datetime('now')),
            UNIQUE(sku, competitor_listing_id),
            FOREIGN KEY (sku) REFERENCES products(sku) ON DELETE CASCADE,
            FOREIGN KEY (competitor_listing_id) REFERENCES competitor_listings(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS recommendation_decisions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL UNIQUE,
            recommended_price REAL NOT NULL,
            action TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            decided_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (sku) REFERENCES products(sku) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS app_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )
    conn.commit()
    conn.close()

