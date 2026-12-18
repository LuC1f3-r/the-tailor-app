import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Database, FolderOpen, RotateCcw, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, isElectron } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/formatting";
import type { BackupInfo, BackupKind } from "@/types";

const KIND_LABEL: Record<BackupKind, string> = { manual: "Manual", auto: "Daily", "before-restore": "Before restore" };

function size(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function unwrap<T>(p: Promise<{ success: boolean; data?: T; error?: string }>, fallback: string): Promise<T> {
  const res = await p;
  if (!res.success) throw new Error(res.error || fallback);
  return res.data as T;
}

// Backups are gzipped copies of the whole database in a folder the shop picks (a pen drive or
// a Google Drive / iCloud folder keeps a copy off this computer). One is made daily on launch.
export function BackupSection() {
  const queryClient = useQueryClient();
  const desktop = isElectron();
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<BackupInfo | null>(null);

  const { data: folder } = useQuery({ queryKey: ["backup", "folder"], queryFn: () => unwrap(api.backup.getFolder(), "Could not read the folder") });
  const { data: backups, isLoading } = useQuery({ queryKey: ["backup", "list"], queryFn: () => unwrap(api.backup.list(), "Could not list backups") });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["backup"] });

  const backupNow = useMutation({
    mutationFn: () => unwrap(api.backup.create(), "Backup failed"),
    onSuccess: (snap) => {
      setStatus({ tone: "ok", text: `Backup saved (${size(snap.size)})` });
      refresh();
    },
    onError: (e: Error) => setStatus({ tone: "error", text: e.message }),
  });

  const chooseFolder = async () => {
    const pick = await api.dialog.selectFolder();
    if (!pick.success || !pick.data) return;
    const res = await api.backup.setFolder(pick.data);
    if (!res.success) setStatus({ tone: "error", text: res.error || "Can't use that folder" });
    else {
      setStatus(null);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      refresh();
    }
  };

  const askRestore = async (path: string) => {
    setStatus(null);
    try {
      setConfirm(await unwrap(api.backup.inspect(path), "Could not read that backup"));
    } catch (e) {
      setStatus({ tone: "error", text: e instanceof Error ? e.message : "Could not read that backup" });
    }
  };

  const pickFile = async () => {
    const pick = await api.backup.pickFile();
    if (pick.success && pick.data) await askRestore(pick.data);
  };

  const restore = useMutation({
    mutationFn: (path: string) => unwrap(api.backup.restore(path), "Restore failed"),
    onSuccess: (res) => {
      setConfirm(null);
      setStatus({ tone: "ok", text: res.relaunching ? "Restoring… Darzi will restart in a moment." : "Restore staged; it applies the next time Darzi opens." });
    },
    onError: (e: Error) => {
      setConfirm(null);
      setStatus({ tone: "error", text: e.message });
    },
  });

  const name = (p: string) => p.split(/[\\/]/).pop() ?? p;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Backup & Restore</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <span className="block text-text-secondary text-sm font-medium mb-1.5">Backup folder</span>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 truncate rounded-md border border-border bg-surface-secondary px-3 py-2 text-xs" data-testid="backup-folder" title={folder}>
              {folder ?? "…"}
            </code>
            <Button variant="outline" onClick={chooseFolder} disabled={!desktop}>
              <FolderOpen className="w-4 h-4" />
              Change
            </Button>
          </div>
          <p className="text-text-muted text-xs mt-1">
            A backup is made automatically once a day when Darzi opens. Pick a Google Drive, iCloud or pen-drive folder to keep a copy off this computer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => backupNow.mutate()} disabled={backupNow.isPending}>
            <Database className="w-4 h-4" />
            {backupNow.isPending ? "Backing up…" : "Backup Now"}
          </Button>
          <Button variant="outline" onClick={pickFile} disabled={!desktop}>
            <FileUp className="w-4 h-4" />
            Restore from File…
          </Button>
        </div>

        {status && (
          <p role="status" className={`flex items-center gap-2 text-sm ${status.tone === "ok" ? "text-success-dark" : "text-error"}`}>
            {status.tone === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {status.text}
          </p>
        )}

        <div className="pt-4 border-t border-border">
          <h4 className="text-text-primary font-medium mb-2">Recent backups</h4>
          {isLoading ? (
            <p className="text-text-muted text-sm">Loading…</p>
          ) : !backups?.length ? (
            <p className="text-text-muted text-sm">No backups in this folder yet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border" data-testid="backup-list">
              {backups.slice(0, 8).map((b) => (
                <li key={b.path} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block text-text-primary">{formatDateTime(b.created_at)}</span>
                    <span className="block text-text-muted text-xs truncate" title={name(b.path)}>
                      {KIND_LABEL[b.kind]} · {size(b.size)}
                    </span>
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => askRestore(b.path)} aria-label={`Restore backup from ${formatDateTime(b.created_at)}`}>
                    <RotateCcw className="w-4 h-4" />
                    Restore
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {!desktop && <p className="text-text-muted text-xs mt-2">Browser preview: backups here are simulated. Restoring needs the desktop app.</p>}
        </div>
      </CardContent>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div role="dialog" aria-modal="true" aria-label="Restore backup" className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Replace all data with this backup?</h2>
            <p className="text-text-secondary text-sm" data-testid="restore-summary">
              {name(confirm.path)} has <strong>{confirm.customers}</strong> customers and <strong>{confirm.orders}</strong> orders
              {confirm.last_order_date ? `, latest order ${formatDate(confirm.last_order_date)}` : ""}.
            </p>
            <p className="text-text-secondary text-sm mt-2 mb-6">
              Anything added after that backup will be replaced. Today's data is backed up first, then Darzi restarts.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setConfirm(null)} disabled={restore.isPending}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={() => restore.mutate(confirm.path)} disabled={restore.isPending}>
                {restore.isPending ? "Restoring…" : "Restore and Restart"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
