// DFO-93: the staging backend's one SQLite database. Keeps the host's signing key and a row per character so a
// restart restores the world instead of forgetting it (DFO-7's exit gate: "restart and tested restore preserve
// state"). No invented tables - just enough to reconnect a character where it left off.
import { Database } from 'bun:sqlite';

/** Opens (or creates) the database at `file` and its two tables. */
export function openDb(file) {
  const db = new Database(file, { create: true });
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      x REAL NOT NULL DEFAULT 0,
      y REAL NOT NULL DEFAULT 0,
      z REAL NOT NULL DEFAULT 0,
      yaw REAL NOT NULL DEFAULT 0,
      pitch REAL NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );
  `);
  return db;
}

export function kvGet(db, key) {
  const row = db.query('SELECT value FROM kv WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function kvSet(db, key, value) {
  db.query('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

/** The character's last-known row, or null for one never seen. */
export function characterGet(db, id) {
  return db.query('SELECT * FROM characters WHERE id = ?').get(id) ?? null;
}

/** Upserts a character's name and pose. */
export function characterPut(db, { id, name, x, y, z, yaw, pitch }) {
  db.query(`
    INSERT INTO characters (id, name, x, y, z, yaw, pitch, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, x = excluded.x, y = excluded.y, z = excluded.z,
      yaw = excluded.yaw, pitch = excluded.pitch, updated_at = excluded.updated_at
  `).run(id, name, x, y, z, yaw, pitch, Date.now());
}
