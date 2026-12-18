import { app, BrowserWindow, dialog, ipcMain } from "electron";
import fs from "fs";
import path from "path";
import { db, dbPath } from "../db/index.js";
import {
  createBackupFile,
  currentSchemaVersion,
  inspectBackup,
  listBackupFiles,
  pruneBackups,
  stageRestore,
} from "../db/backup.js";

const AUTO_BACKUP_EVERY_MS = 20 * 60 * 60 * 1000; // about once a day, whenever the app is opened

function setting(key: string): string {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? "";
}

export function defaultBackupFolder(): string {
  return path.join(app.getPath("documents"), "Darzi Backups");
}

export function backupFolder(): string {
  return setting("backup_folder") || defaultBackupFolder();
}

function retention(): number {
  const n = parseInt(setting("backup_retention_count") || "20", 10);
  return Number.isFinite(n) && n >= 1 ? n : 20;
}

function backupNow(kind: "manual" | "auto" | "before-restore") {
  const folder = backupFolder();
  const snapshot = createBackupFile(folder, kind);
  pruneBackups(folder, retention());
  return snapshot;
}

function message(error: unknown, fallback: string): string {
  if (error instanceof Error && /damaged|Darzi|newer|not found/.test(error.message)) return error.message;
  if (error instanceof Error && /EACCES|EPERM|ENOENT|EROFS/.test(error.message)) return "Can't write to the backup folder. Choose another folder in Settings.";
  return fallback;
}

// Safety copy of today's data, stage the backup, then restart onto it (see db/restore.ts).
function restoreFrom(file: string): { relaunching: boolean } {
  stageRestore(file, dbPath, currentSchemaVersion()); // validates first; throws if unusable
  try {
    backupNow("before-restore");
  } catch (error) {
    fs.rmSync(`${dbPath}.restore`, { force: true });
    throw error;
  }
  // Tests stop here and check the staged file instead of restarting.
  if (process.env.DARZI_NO_RELAUNCH) return { relaunching: false };
  setTimeout(() => {
    db.pragma("wal_checkpoint(TRUNCATE)");
    db.close();
    app.relaunch();
    app.exit(0);
  }, 400);
  return { relaunching: true };
}

export function registerBackupHandlers() {
  ipcMain.handle("backup:create", async () => {
    try {
      return { success: true, data: backupNow("manual") };
    } catch (error) {
      console.error("[backup:create]", error);
      return { success: false, error: message(error, "Backup failed") };
    }
  });

  ipcMain.handle("backup:list", async () => {
    try {
      return { success: true, data: listBackupFiles(backupFolder()) };
    } catch (error) {
      console.error("[backup:list]", error);
      return { success: false, error: "Could not read the backup folder" };
    }
  });

  ipcMain.handle("backup:inspect", async (_event, file: string) => {
    try {
      return { success: true, data: inspectBackup(String(file), currentSchemaVersion()) };
    } catch (error) {
      console.error("[backup:inspect]", error);
      return { success: false, error: message(error, "Could not read that backup") };
    }
  });

  ipcMain.handle("backup:restore", async (_event, file: string) => {
    try {
      return { success: true, data: restoreFrom(String(file)) };
    } catch (error) {
      console.error("[backup:restore]", error);
      return { success: false, error: message(error, "Restore failed") };
    }
  });

  ipcMain.handle("backup:pickFile", async () => {
    const result = await dialog.showOpenDialog({
      title: "Choose a Darzi backup",
      defaultPath: backupFolder(),
      properties: ["openFile"],
      filters: [{ name: "Darzi backup", extensions: ["gz", "db"] }],
    });
    return { success: !result.canceled && !!result.filePaths[0], data: result.filePaths[0] };
  });

  ipcMain.handle("backup:getFolder", async () => ({ success: true, data: backupFolder() }));

  ipcMain.handle("backup:setFolder", async (_event, folder: string) => {
    try {
      fs.mkdirSync(String(folder), { recursive: true });
      fs.accessSync(String(folder), fs.constants.W_OK);
      db.prepare("INSERT INTO settings (key, value) VALUES ('backup_folder', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(folder));
      return { success: true };
    } catch {
      return { success: false, error: "Can't write to that folder. Choose another one." };
    }
  });

  ipcMain.handle("files:savePdf", async (event, fileName: string, bytes: Uint8Array) => {
    try {
      const data = Buffer.from(bytes);
      if (data.subarray(0, 5).toString("latin1") !== "%PDF-") return { success: false, error: "Not a PDF" };
      const safeName = String(fileName).replace(/[\\/:*?"<>|]+/g, "-").slice(0, 120) || "invoice.pdf";
      // Tests save straight into a temp folder instead of showing the dialog.
      if (process.env.DARZI_SAVE_DIR) {
        const out = path.join(process.env.DARZI_SAVE_DIR, safeName);
        fs.writeFileSync(out, data);
        return { success: true, data: out };
      }
      const win = BrowserWindow.fromWebContents(event.sender);
      const options = {
        title: "Save invoice",
        defaultPath: path.join(app.getPath("downloads"), safeName),
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      };
      const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
      if (result.canceled || !result.filePath) return { success: false, error: "cancelled" };
      fs.writeFileSync(result.filePath, data);
      return { success: true, data: result.filePath };
    } catch (error) {
      console.error("[files:savePdf]", error);
      return { success: false, error: "Could not save the PDF" };
    }
  });
}

// Daily safety net: a backup when the app opens if the last one is older than ~a day.
export function scheduleAutoBackup() {
  if (process.env.DARZI_NO_AUTO_BACKUP) return;
  setTimeout(() => {
    try {
      const hasData = (db.prepare("SELECT COUNT(*) AS n FROM customers").get() as { n: number }).n > 0;
      const last = listBackupFiles(backupFolder()).find((b) => b.kind !== "before-restore");
      if (hasData && (!last || Date.now() - last.created_at > AUTO_BACKUP_EVERY_MS)) {
        const snap = backupNow("auto");
        console.log("[backup] Daily backup saved to", snap.path);
      }
    } catch (error) {
      console.error("[backup] Daily backup failed", error);
    }
  }, 5000);
}

// File menu → Backup Now / Restore…, without opening Settings.
export async function menuBackup(win: BrowserWindow | null) {
  try {
    const snap = backupNow("manual");
    const opts = { type: "info" as const, message: "Backup saved", detail: snap.path };
    if (win) await dialog.showMessageBox(win, opts);
    else await dialog.showMessageBox(opts);
  } catch (error) {
    dialog.showErrorBox("Backup failed", message(error, "Backup failed"));
  }
}

export async function menuRestore(win: BrowserWindow | null) {
  const pick = await dialog.showOpenDialog({
    title: "Choose a Darzi backup",
    defaultPath: backupFolder(),
    properties: ["openFile"],
    filters: [{ name: "Darzi backup", extensions: ["gz", "db"] }],
  });
  const file = pick.filePaths[0];
  if (pick.canceled || !file) return;
  try {
    const info = inspectBackup(file, currentSchemaVersion());
    const opts = {
      type: "warning" as const,
      buttons: ["Cancel", "Restore and Restart"],
      defaultId: 0,
      cancelId: 0,
      message: "Replace all current data with this backup?",
      detail: `${path.basename(file)}\n${info.customers} customers, ${info.orders} orders.\nToday's data is backed up first, then Darzi restarts.`,
    };
    const answer = win ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
    if (answer.response === 1) restoreFrom(file);
  } catch (error) {
    dialog.showErrorBox("Can't restore", message(error, "Restore failed"));
  }
}
