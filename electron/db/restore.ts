import fs from "fs";

// A restore can't swap the database file while it's open, so the checked backup is staged
// next to it as `darzi.db.restore` and the app restarts. On the next launch, before the
// database opens, this moves the current files aside (kept as `.before-restore-<time>`) and
// puts the backup in place. No imports of the live db here: it runs before that exists.
export const pendingRestorePath = (dbPath: string) => `${dbPath}.restore`;

const SIDE_FILES = ["", "-wal", "-shm"];

export function applyPendingRestore(dbPath: string, now: number = Date.now()): string | null {
  const staged = pendingRestorePath(dbPath);
  if (!fs.existsSync(staged)) return null;
  const aside = `${dbPath}.before-restore-${now}`;
  for (const suffix of SIDE_FILES) {
    if (fs.existsSync(dbPath + suffix)) fs.renameSync(dbPath + suffix, aside + suffix);
  }
  fs.renameSync(staged, dbPath);
  return aside;
}
