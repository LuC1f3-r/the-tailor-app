import Database from "better-sqlite3";
import { app } from "electron";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";
import { applyPendingRestore } from "./restore.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const dbPath = path.join(app.getPath("userData"), "darzi.db");

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// A restore chosen last session is swapped in before the database opens.
const setAside = applyPendingRestore(dbPath);
if (setAside) console.log("[db] Restored a backup; previous data kept at", setAside);

export const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

// New rows get UUIDs. Built-in templates seeded before this change keep their older
// "<timestamp>-<random>" ids, so shared schemas validate ids as non-empty strings, not UUIDs.
export function generateId(): string {
  return randomUUID();
}

export function now(): number {
  return Date.now();
}

function runMigrations() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);

  const current = db.prepare("SELECT MAX(version) as v FROM schema_version").get() as { v: number | null };
  const currentVersion = current.v ?? 0;

  // The Electron build copies migrations alongside this module in every environment.
  const baseDir = path.join(__dirname, "migrations");
  const files = fs.readdirSync(baseDir)
    .filter(f => f.endsWith(".sql"))
    .sort();
  if (files.length === 0) throw new Error(`No database migrations found in ${baseDir}`);

  for (const file of files) {
    const version = parseInt(file.split("_")[0], 10);
    if (version > currentVersion) {
      const sql = fs.readFileSync(path.join(baseDir, file), "utf-8");
      try {
        db.exec(sql);
      } catch (error) {
        // Table-rebuild migrations open their own transaction with foreign keys off; undo both.
        if (db.inTransaction) db.exec("ROLLBACK");
        db.pragma("foreign_keys = ON");
        throw error;
      }
      const broken = db.pragma("foreign_key_check") as unknown[];
      if (broken.length > 0) console.warn(`[db] ${file} left ${broken.length} foreign key violations`);
      db.prepare("INSERT INTO schema_version (version, applied_at) VALUES (?, ?)")
        .run(version, Date.now());
      console.log(`[db] Applied migration ${file}`);
    }
  }
}

runMigrations();

console.log("[db] Database initialized at", dbPath);
