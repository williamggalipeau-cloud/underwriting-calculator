"use client";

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

// chat (1.2.10): the Chat card, for administrators of a firm (components/ChatSetup.jsx).
export default function SetupPage({ actions = [], isAdmin = false, signedIn = false, hasFirm = false, onDatabase, onBackup, onRestore, children = null, chat = null }) {
  const first = actions.filter((a) => a.section !== "records");
  const records = actions.filter((a) => a.section === "records");
  return (
    <div className="space-y-5" data-testid="setup-page">
      <div>
        <h2 className="text-base font-semibold text-gray-900">Setup</h2>
        <p className="mt-0.5 text-xs text-gray-500">Set up and edit assets and portfolios, find where each upload is made{isAdmin ? ", and look after the firm's data and the people who can open it" : ""}.</p>
      </div>
      <div className="space-y-5" role="group" aria-label="Setup & Maintenance" data-testid="setup-maintenance">
        <div data-testid="setup-buttons"><div data-testid="quick-actions" className="space-y-5">
          <section className={card} data-testid="setup-assets">
            <h3 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Assets and portfolios</h3>
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">{first.map((a) => <Action key={a.label} a={a} />)}</div>
          </section>
          <section className={card} data-testid="setup-records">
            <h3 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Uploads and records</h3>
            <p className="px-4 pt-3 text-xs text-gray-500">Each of these opens the tab where it is done.</p>
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">{records.map((a) => <Action key={a.label} a={a} />)}</div>
          </section>
        </div></div>
      </div>
      {isAdmin && (
        <section className={card} data-testid="setup-firm">
          <h3 className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Firm data and people <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Administrators only</span></h3>
          <div className="divide-y divide-gray-100">
            {hasFirm && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="min-w-0 flex-1 text-sm text-gray-700">Database and people<span className="block text-xs text-gray-500">Who can open your firm&apos;s data, and what each person can do.</span></p>
                <button type="button" onClick={onDatabase} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`}>Database and people…</button>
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
            {children ? <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><p className="min-w-0 flex-1 text-sm text-gray-700">Sample data<span className="block text-xs text-gray-500">The fictional sample portfolios and test deals, for demos and testing.</span></p>{children}</div> : null}
          </div>
        </section>
      )}
      {isAdmin && hasFirm && chat}
      {!isAdmin && signedIn && <p className="text-xs text-gray-500" data-testid="setup-not-admin">The firm&apos;s database, its people, backups and restores are looked after by your firm&apos;s administrators.</p>}
    </div>
  );
}
