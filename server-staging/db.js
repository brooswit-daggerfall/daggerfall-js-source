// DFO-93: the staging backend's one SQLite database. Keeps the host's signing key and a row per character so a
// restart restores the world instead of forgetting it (DFO-7's exit gate: "restart and tested restore preserve
// state"). No invented tables - just enough to reconnect a character where it left off.
//
// OWNERSHIP (Jira DFO-93 comment 56938): a character's row is created once, with a server-generated id and a
// hash of a server-generated recovery secret - `characterCreate` fails (UNIQUE) rather than overwrite if that
// id is somehow already taken, and nothing here ever lets a later call change `recovery_hash`. Resuming an
// existing id is a read (`characterGet`) plus the caller's own recovery-secret check (identity.js), not
// anything this file does for you.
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
      recovery_hash TEXT NOT NULL,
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

/** The character's row (including `recovery_hash`), or null for one never seen. */
export function characterGet(db, id) {
  return db.query('SELECT * FROM characters WHERE id = ?').get(id) ?? null;
}

/** Creates a brand-new character row with its recovery hash sealed in. Throws (SQLite UNIQUE constraint) if
 *  `id` already exists - callers mint `id` randomly (identity.js) so this is a safety net, not a real path. */
export function characterCreate(db, { id, name, recoveryHash, x, y, z, yaw, pitch }) {
  db.query(`
    INSERT INTO characters (id, name, recovery_hash, x, y, z, yaw, pitch, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, recoveryHash, x, y, z, yaw, pitch, Date.now());
}

/** Updates a character's name and pose. Never touches `recovery_hash`. Call only for an id `characterCreate`
 *  already sealed - this does nothing (no error) for an id with no row, by design: it must never silently
 *  create one and skip the recovery seal. */
export function characterPut(db, { id, name, x, y, z, yaw, pitch }) {
  db.query(`
    UPDATE characters SET name = ?, x = ?, y = ?, z = ?, yaw = ?, pitch = ?, updated_at = ? WHERE id = ?
  `).run(name, x, y, z, yaw, pitch, Date.now(), id);
}
