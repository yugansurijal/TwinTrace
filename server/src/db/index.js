import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * Small data-access wrapper around node:sqlite (SQLite built into Node.js).
 * The exposed surface mirrors better-sqlite3 so the storage layer can later
 * be swapped for PostgreSQL by reimplementing only this adapter plus SQL.
 */
export function openDatabase(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  return {
    raw: db,
    exec(sql) {
      db.exec(sql);
    },
    run(sql, ...params) {
      return db.prepare(sql).run(...params);
    },
    get(sql, ...params) {
      return db.prepare(sql).get(...params) ?? null;
    },
    all(sql, ...params) {
      return db.prepare(sql).all(...params);
    },
    transaction(fn) {
      db.exec("BEGIN");
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    close() {
      db.close();
    }
  };
}

const MIGRATION_RE = /^(\d+)_[a-z0-9_]+\.sql$/;

export function migrate(database, migrationsDir) {
  database.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name TEXT PRIMARY KEY,
       applied_at INTEGER NOT NULL
     );`
  );
  const applied = new Set(
    database.all("SELECT name FROM schema_migrations").map((row) => row.name)
  );

  const files = fs
    .readdirSync(migrationsDir)
    .filter((name) => MIGRATION_RE.test(name))
    .sort();

  for (const name of files) {
    if (applied.has(name)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, name), "utf8");
    database.transaction(() => {
      database.exec(sql);
      database.run(
        "INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)",
        name,
        Date.now()
      );
    });
  }

  return files.length - applied.size;
}
