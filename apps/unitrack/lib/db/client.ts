import Database from "@tauri-apps/plugin-sql";

// Connection string — must match DB_URL in src-tauri/src/lib.rs.
const DB_URL = "sqlite:unitrack.db";

let dbPromise: Promise<Database> | null = null;

/**
 * Lazily open the shared SQLite connection.
 *
 * Opening is deferred to first call (never at import time) so that static
 * export / SSG — which runs in plain Node without the Tauri runtime — does
 * not attempt to load the plugin. All callers must therefore run inside an
 * effect or event handler, never during render.
 */
export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load(DB_URL);
  }
  return dbPromise;
}

/** SQLite stores booleans as integers; normalise to a real boolean. */
export function toBool(value: unknown): boolean {
  return value === 1 || value === true || value === "1";
}
