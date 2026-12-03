"use client";

// 1.3.1.2 (the user, 12/3: "can we back it up to google cloud"): the row in Setup → Firm, for Admins. It says how
// many of the firm's uploaded files are copied to Google Cloud and when, warns when the copy is late or failed, and
// has "Back up now". The copy itself runs every night by itself (supabase/functions/backup-files).
import { useState } from "react";
import { backupNow, backupSummary, backupWarning } from "@/lib/fileBackup";

const btn = "rounded-lg border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

export default function FileBackupCard({ workspaceId = null, status = null, onRefresh = null }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const warn = backupWarning(status);
  const run = async () => {
    setBusy(true); setSaid("");
    const r = await backupNow(workspaceId);
    setSaid(r.error ? r.error : r.copied ? `${r.copied} file${r.copied === 1 ? "" : "s"} copied.${r.remaining ? ` ${r.remaining} still to copy: press again.` : ""}` : "Everything is already copied.");
    await onRefresh?.();
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" data-testid="file-backup">
      <p className="min-w-0 flex-1 text-sm text-gray-700">Backup of uploaded files
        <span className="block text-xs text-gray-500" data-testid="file-backup-summary">{status ? `${backupSummary(status)}. Copied every night; a file deleted in Baywise stays in the copy.` : "Not set up yet. The steps are in the manual, §12 (Backups)."}</span>
        {warn && <span className="mt-1 block text-xs font-medium text-red-700" data-testid="file-backup-warning">{warn}</span>}
        {said && <span className="mt-1 block text-xs text-gray-700" role="status" data-testid="file-backup-said">{said}</span>}
      </p>
      <button type="button" onClick={run} disabled={busy || !status} title={status ? "Copy any file not yet in Google Cloud now" : "Set the backup up first (the manual, §12)"} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`} data-testid="file-backup-now">{busy ? "Backing up…" : "Back up now"}</button>
    </div>
  );
}
