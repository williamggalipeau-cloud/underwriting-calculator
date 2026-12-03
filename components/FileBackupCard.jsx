"use client";

// 1.3.1.2 (the user, 12/3: Supabase's backups do not include the uploaded files; "do it in supabase"): the two rows
// in Setup → Firm, for Admins. The first says how many of the firm's uploaded files are in the backup folder and
// when, and has "Back up now" (the copy runs every night by itself, supabase/functions/backup-files). The second
// is "Download all files": a zip of every file, the copy the firm keeps outside Supabase.
import { useState } from "react";
import { backupNow, backupSummary, backupWarning, browserIo, downloadAllFiles, downloadReminder, downloadSummary } from "@/lib/fileBackup";
import { downloadBlob } from "@/lib/fundTerms";
import { todayLocalISO } from "@/lib/today";

const btn = "rounded-lg border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

export default function FileBackupCard({ workspaceId = null, firmName = "", status = null, onRefresh = null }) {
  const [busy, setBusy] = useState("");
  const [said, setSaid] = useState("");
  const [dlSaid, setDlSaid] = useState("");
  const warn = backupWarning(status);
  const remind = downloadReminder(status);
  const run = async () => {
    setBusy("copy"); setSaid("");
    const r = await backupNow(workspaceId);
    setSaid(r.error ? r.error : r.copied ? `${r.copied} file${r.copied === 1 ? "" : "s"} copied.${r.remaining ? ` ${r.remaining} still to copy: press again.` : ""}` : "Everything is already copied.");
    await onRefresh?.();
    setBusy("");
  };
  const download = async () => {
    setBusy("download"); setDlSaid("Reading the list of files…");
    const r = await downloadAllFiles({ firmName, dayISO: todayLocalISO(), io: browserIo(workspaceId, downloadBlob), onProgress: (n, of) => setDlSaid(`Reading file ${n} of ${of}…`) });
    setDlSaid(r.error ? r.error : r.files ? `${r.files} file${r.files === 1 ? "" : "s"} downloaded in ${r.zips} zip file${r.zips === 1 ? "" : "s"}. Keep ${r.zips === 1 ? "it" : "them"} somewhere outside Supabase.` : "There are no uploaded files yet.");
    await onRefresh?.();
    setBusy("");
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" data-testid="file-backup">
        <p className="min-w-0 flex-1 text-sm text-gray-700">Backup of uploaded files
          <span className="block text-xs text-gray-500" data-testid="file-backup-summary">{status ? `${backupSummary(status)}. Copied every night; a file deleted in Baywise stays in the copy.` : "Not set up yet. The steps are in the manual, §12 (Backups)."}</span>
          {warn && warn !== remind && <span className="mt-1 block text-xs font-medium text-red-700" data-testid="file-backup-warning">{warn}</span>}
          {said && <span className="mt-1 block text-xs text-gray-700" role="status" data-testid="file-backup-said">{said}</span>}
        </p>
        <button type="button" onClick={run} disabled={!!busy || !status} title={status ? "Copy any file not yet in the backup folder now" : "Set the backup up first (the manual, §12)"} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`} data-testid="file-backup-now">{busy === "copy" ? "Backing up…" : "Back up now"}</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" data-testid="file-download">
        <p className="min-w-0 flex-1 text-sm text-gray-700">Download all files
          <span className="block text-xs text-gray-500" data-testid="file-download-summary">{status ? `${downloadSummary(status)}. A zip of every uploaded document and photo, to keep outside Supabase; once a month is enough.` : "Not set up yet. The steps are in the manual, §12 (Backups)."}</span>
          {remind && <span className="mt-1 block text-xs font-medium text-red-700" data-testid="file-download-warning">{remind}</span>}
          {dlSaid && <span className="mt-1 block text-xs text-gray-700" role="status" data-testid="file-download-said">{dlSaid}</span>}
        </p>
        <button type="button" onClick={download} disabled={!!busy || !status} title={status ? "Download every uploaded file of the firm as a zip" : "Set the backup up first (the manual, §12)"} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`} data-testid="file-download-all">{busy === "download" ? "Downloading…" : "Download all files"}</button>
      </div>
    </>
  );
}
