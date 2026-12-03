"use client";

import { useState } from "react";
import SetupPeople from "@/components/SetupPeople";
import SetupRoles from "@/components/SetupRoles";

// 1.2.4 (user, 11/30): Setup as its own page. It used to be a strip of
// buttons that opened above whatever tab was showing ("the setup button now
// just displays the change log"). Three sections:
//   1. Assets and portfolios: new and edit.
//   2. Uploads and records: where each upload and record is made.
//   3. Firm data and people, for administrators only ("only site
//      administrators should have access to those 3 functions - not users"):
//      Database and people, Download a backup, Restore from a backup. They
//      were behind the ⋯ button in the bar, which is gone ("it is confusing").
// The sample data menu (administrators, as before) is passed in as children.
const card = "rounded-xl border border-gray-200 bg-white";
const btn = "rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-40";

function Action({ a }) {
  if (a.kind === "select") {
    return (
      <select aria-label={a.label} value="" onChange={(e) => e.target.value && a.run(e.target.value)} className="max-w-full rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-700">
        <option value="">{a.placeholder}</option>
        {a.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  return <button type="button" onClick={a.run} disabled={a.disabled} title={a.title} className={`${btn} ${a.primary ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}>{a.label}</button>;
}

// chat (1.2.10): the Chat card, for Admins of a firm (components/ChatSetup.jsx).
// 1.3.1 (docs/mockups/setup_131_mockup.html, confirmed by the user 12/3): the page in tabs. Setup (assets,
// portfolios and where each upload is made) and Roles are for everyone; People, Workflows, Chat and Firm are
// for Admins. `workflows` is the Workflows tab (components/SetupWorkflows.jsx), passed in by the page.
export default function SetupPage({ actions = [], isAdmin = false, signedIn = false, hasFirm = false, onDatabase, onBackup, onRestore, children = null, chat = null, fileBackup = null, reports = null, phone = null, role = "viewer", workspaceId = null, myEmail = "", onMembers, workflows = null, startTab = "setup" }) {
  const first = actions.filter((a) => a.section !== "records");
  const records = actions.filter((a) => a.section === "records");
  const tabs = [
    { id: "setup", label: "Setup" },
    ...(isAdmin ? [{ id: "people", label: "People" }] : []),
    { id: "roles", label: "Roles" },
    ...(isAdmin && workflows ? [{ id: "workflows", label: "Workflows" }] : []),
    ...(isAdmin && hasFirm && chat ? [{ id: "chat", label: "Chat" }] : []),
    ...(isAdmin ? [{ id: "firm", label: "Firm" }] : []),
  ];
  const [picked, setPicked] = useState(startTab);
  const tab = tabs.some((t) => t.id === picked) ? picked : "setup";
  // 1.3.3, the phone rule (lib/phoneRule.js): Setup is done on a computer. On a phone the page says so; an Admin
  // still has the list of problems reported, which is read and marked done like any urgent item.
  if (phone) {
    return (
      <div className="space-y-4" data-testid="setup-page" data-phone="yes">
        <h2 className="text-base font-semibold text-gray-900">Setup</h2>
        {phone}
        {isAdmin && reports && <section className={card} data-testid="setup-firm">{reports}</section>}
      </div>
    );
  }
  return (
    <div className="space-y-5" data-testid="setup-page">
      <div>
        <h2 className="text-base font-semibold text-gray-900">Setup</h2>
        <p className="mt-0.5 text-xs text-gray-500">Set up and edit assets and portfolios, find where each upload is made{isAdmin ? ", and look after the firm's people, workflows and data" : ""}.</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Setup" data-testid="setup-tabs">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setPicked(t.id)} data-testid={`setup-tab-${t.id}`}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium ${tab === t.id ? "border-slate-900 bg-slate-900 text-white" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"}`}>{t.label}</button>
        ))}
      </div>
      {tab === "setup" && (
        <div className="space-y-5" role="group" aria-label="Setup & Maintenance" data-testid="setup-maintenance">
          <div data-testid="setup-buttons"><div data-testid="quick-actions" className="space-y-5">
            <section className={card} data-testid="setup-assets">
              <h3 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Assets and portfolios</h3>
              <div className="flex flex-wrap items-center gap-2 px-4 py-3">{first.map((a) => <Action key={a.label} a={a} />)}</div>
              {first.filter((a) => a.reason).map((a) => <p key={a.label} className="px-4 pb-3 text-xs text-gray-500" data-testid="setup-reason">{a.reason}</p>)}
            </section>
            <section className={card} data-testid="setup-records">
              <h3 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Uploads and records</h3>
              <p className="px-4 pt-3 text-xs text-gray-500">Each of these opens the tab where it is done.</p>
              <div className="flex flex-wrap items-center gap-2 px-4 py-3">{records.map((a) => <Action key={a.label} a={a} />)}</div>
            </section>
          </div></div>
          {!isAdmin && signedIn && <p className="text-xs text-gray-500" data-testid="setup-not-admin">The firm&apos;s people, workflows, backups and restores are looked after by your firm&apos;s Admins.</p>}
        </div>
      )}
      {tab === "people" && <SetupPeople workspaceId={hasFirm ? workspaceId : null} myEmail={myEmail} onMembers={onMembers} />}
      {tab === "roles" && <SetupRoles role={role} />}
      {tab === "workflows" && workflows}
      {tab === "chat" && chat}
      {tab === "firm" && (
        <section className={card} data-testid="setup-firm">
          <h3 className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Firm data <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Admins only</span></h3>
          <div className="divide-y divide-gray-100">
            {hasFirm && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="min-w-0 flex-1 text-sm text-gray-700">Database<span className="block text-xs text-gray-500">Where your firm&apos;s data is saved, and the ways you sign in.</span></p>
                <button type="button" onClick={onDatabase} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`}>Database…</button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <p className="min-w-0 flex-1 text-sm text-gray-700">Download a backup<span className="block text-xs text-gray-500">A copy of all your firm&apos;s data (deals, portfolios, capital activity, valuations, comps, the curve and the change log) to keep.</span></p>
              <button type="button" onClick={onBackup} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`}>Download backup</button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <p className="min-w-0 flex-1 text-sm text-gray-700">Restore from a backup<span className="block text-xs text-red-700">Replaces all of your firm&apos;s data with a backup file, for everyone. A backup of the current data downloads first.</span></p>
              <button type="button" onClick={onRestore} className={`${btn} border-red-300 bg-white text-red-700 hover:bg-red-50`}>Restore from backup…</button>
            </div>
            {/* 1.3.1.2: the backup of uploaded files and Download all files (components/FileBackupCard.jsx). */}
            {hasFirm && fileBackup}
            {/* 1.3.3: the problems colleagues have reported (components/ReportProblem.jsx). */}
            {hasFirm && reports}
            {children ? <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><p className="min-w-0 flex-1 text-sm text-gray-700">Sample data <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Developers only</span><span className="block text-xs text-gray-500">The fictional sample portfolios and test deals, for demos and testing.</span></p>{children}</div> : null}
          </div>
        </section>
      )}
    </div>
  );
}
