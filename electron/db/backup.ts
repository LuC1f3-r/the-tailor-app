import fs from "fs";
import os from "os";
import path from "path";
import zlib from "zlib";
import Database from "better-sqlite3";
import { randomUUID } from "crypto";
import { db } from "./index.js";
import { pendingRestorePath } from "./restore.js";
import type { BackupInfo, BackupKind, BackupSnapshot } from "../../shared/types/index.js";

// darzi-backup-2026-10-30_153012[-auto|-before-restore].db.gz  (local time)
const NAME = /^darzi-backup-(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})(?:-(auto|before-restore))?\.db\.gz$/;
const pad = (n: number) => String(n).padStart(2, "0");

export function backupFileName(ts: number, kind: BackupKind): string {
  const d = new Date(ts);
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `darzi-backup-${stamp}${kind === "manual" ? "" : `-${kind}`}.db.gz`;
}

const tmpFile = (ext: string) => path.join(os.tmpdir(), `darzi-${randomUUID()}${ext}`);

// A consistent copy of the live database (VACUUM INTO also compacts it), gzipped into the folder.
// Written to a .partial file first, so a crash never leaves a half-written backup that looks real.
export function createBackupFile(folder: string, kind: BackupKind = "manual", now: number = Date.now()): BackupSnapshot {
  fs.mkdirSync(folder, { recursive: true });
  let ts = now;
  while (fs.existsSync(path.join(folder, backupFileName(ts, kind)))) ts += 1000;
  const dest = path.join(folder, backupFileName(ts, kind));
  const raw = tmpFile(".db");
  try {
    db.prepare("VACUUM INTO ?").run(raw);
    fs.writeFileSync(`${dest}.partial`, zlib.gzipSync(fs.readFileSync(raw), { level: 9 }));
    fs.renameSync(`${dest}.partial`, dest);
  } finally {
    fs.rmSync(raw, { force: true });
  }
  return { path: dest, size: fs.statSync(dest).size, created_at: ts, kind };
}

function parseName(file: string): { created_at: number; kind: BackupKind } | null {
  const m = NAME.exec(file);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, kind] = m;
  return {
    created_at: new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime(),
    kind: (kind as BackupKind | undefined) ?? "manual",
  };
}

// Newest first. Only our own backup files; anything else in the folder is ignored.
export function listBackupFiles(folder: string): BackupSnapshot[] {
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .map((file) => {
      const parsed = parseName(file);
      if (!parsed) return null;
      const full = path.join(folder, file);
      return { path: full, size: fs.statSync(full).size, ...parsed };
    })
    .filter((b): b is BackupSnapshot => b !== null)
    .sort((a, b) => b.created_at - a.created_at);
}

// Keeps the newest `keep` regular backups, and the newest 3 safety copies taken before restores.
export function pruneBackups(folder: string, keep: number): string[] {
  const all = listBackupFiles(folder);
  const regular = all.filter((b) => b.kind !== "before-restore").slice(keep);
  const safety = all.filter((b) => b.kind === "before-restore").slice(3);
  const removed = [...regular, ...safety].map((b) => b.path);
  for (const file of removed) fs.rmSync(file, { force: true });
  return removed;
}

// Unpacks a backup (.db.gz or a plain .db) to a temp file and checks it's a sound Darzi database
// this version can open. The caller deletes the returned temp file.
function openChecked(file: string, maxSchemaVersion: number): { tmp: string; info: BackupInfo } {
  if (!fs.existsSync(file)) throw new Error("Backup file not found");
  const tmp = tmpFile(".db");
  try {
    const bytes = fs.readFileSync(file);
    const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
    try {
      fs.writeFileSync(tmp, isGzip ? zlib.gunzipSync(bytes) : bytes);
    } catch {
      throw new Error("This backup file is damaged");
    }
    let check: Database.Database | null = null;
    try {
      check = new Database(tmp, { readonly: true, fileMustExist: true });
      const ok = check.pragma("integrity_check", { simple: true });
      if (ok !== "ok") throw new Error("This backup file is damaged");
      const tables = new Set((check.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((t) => t.name));
      if (!["schema_version", "customers", "orders"].every((t) => tables.has(t))) throw new Error("This isn't a Darzi backup");
      const version = (check.prepare("SELECT MAX(version) AS v FROM schema_version").get() as { v: number | null }).v ?? 0;
      if (version > maxSchemaVersion) throw new Error("This backup was made by a newer version of Darzi. Update the app first.");
      const count = (sql: string) => (check!.prepare(sql).get() as { n: number }).n;
      const info: BackupInfo = {
        path: file,
        schema_version: version,
        customers: count("SELECT COUNT(*) AS n FROM customers WHERE deleted_at IS NULL"),
        orders: count("SELECT COUNT(*) AS n FROM orders WHERE deleted_at IS NULL"),
        last_order_date: (check.prepare("SELECT MAX(order_date) AS d FROM orders WHERE deleted_at IS NULL").get() as { d: number | null }).d,
      };
      return { tmp, info };
    } catch (error) {
      // SQLite's own "file is not a database" etc.
      if (error instanceof Error && /damaged|Darzi|newer/.test(error.message)) throw error;
      throw new Error("This isn't a Darzi backup");
    } finally {
      check?.close();
    }
  } catch (error) {
    fs.rmSync(tmp, { force: true });
    throw error;
  }
}

export function inspectBackup(file: string, maxSchemaVersion: number): BackupInfo {
  const { tmp, info } = openChecked(file, maxSchemaVersion);
  fs.rmSync(tmp, { force: true });
  return info;
}

// Checks the backup and stages it to replace `dbPath` on the next launch (see restore.ts).
export function stageRestore(file: string, dbPath: string, maxSchemaVersion: number): BackupInfo {
  const { tmp, info } = openChecked(file, maxSchemaVersion);
  try {
    const staged = pendingRestorePath(dbPath);
    fs.copyFileSync(tmp, `${staged}.partial`);
    fs.renameSync(`${staged}.partial`, staged);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return info;
}

export function currentSchemaVersion(): number {
  return (db.prepare("SELECT MAX(version) AS v FROM schema_version").get() as { v: number | null }).v ?? 0;
}
