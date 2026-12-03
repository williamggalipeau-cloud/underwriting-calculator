"use client";

// 1.3.1 (mockup picture A): Setup → People, for Admins. Everyone at the firm
// with one role each; add a person, change a role, remove a person. The last
// Admin cannot be removed or changed (the database refuses as well).
import { useCallback, useEffect, useState } from "react";
import { addMember, changeMemberRole, listMembers, removeMember } from "@/lib/cloud";
import { GIVABLE_ROLES, isLastAdmin, roleLabel, roleOf } from "@/lib/roles";

const card = "rounded-xl border border-gray-200 bg-white";
const btn = "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40";
const chip = { developer: "bg-slate-900 text-white", owner: "bg-slate-900 text-white", editor: "bg-blue-50 text-blue-700", viewer: "bg-gray-100 text-gray-600" };
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "numeric", day: "numeric" }) : "");

export default function SetupPeople({ workspaceId = null, myEmail = "", onMembers }) {
  const [people, setPeople] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ email: "", role: "editor" });
  const [changing, setChanging] = useState(null); // the email whose role is being changed

  const load = useCallback(async () => {
    if (!workspaceId) return;
    try { const r = await listMembers(workspaceId); setPeople(r); onMembers?.(r.members); } catch (e) { setMsg({ ok: false, text: e.message || String(e) }); }
  }, [workspaceId, onMembers]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, ok) => {
    setBusy(true); setMsg(null);
    try { const r = await fn(); await load(); setMsg({ ok: true, text: typeof ok === "function" ? ok(r) : ok }); }
    catch (e) { setMsg({ ok: false, text: /at least one owner/.test(e.message || "") ? "Your firm needs at least one Admin, so the last Admin cannot be removed or changed." : (e.message || String(e)) }); }
    finally { setBusy(false); }
  };

  if (!workspaceId) return <section className={`${card} px-4 py-3 text-sm text-gray-700`} data-testid="setup-people"><h3 className="text-sm font-semibold text-gray-900">People</h3><p className="mt-1 text-xs text-gray-500">Sign in to see and add the people at your firm. What is on screen now is kept in this browser only.</p></section>;
  if (!people) return <section className={`${card} px-4 py-3`} data-testid="setup-people"><h3 className="text-sm font-semibold text-gray-900">People</h3><p className="mt-1 text-xs text-gray-500">Reading the list of people…</p>{msg && <p className="mt-2 text-xs text-red-700">{msg.text}</p>}</section>;

  const me = String(myEmail).toLowerCase();
  return (
    <section className={card} data-testid="setup-people">
      <h3 className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">People <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Admins only</span></h3>
      {msg && <p className={`mx-4 mt-3 rounded-lg border px-3 py-2 text-xs ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} data-testid="setup-people-msg">{msg.text}</p>}
      <ul className="divide-y divide-gray-100">
        {people.members.map((m) => {
          const last = isLastAdmin(people.members, m.email);
          const dev = roleOf(m) === "developer";
          return (
            <li key={m.email} className="px-4 py-3" data-testid="person" data-email={m.email} data-role={roleOf(m)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-all text-sm font-semibold text-gray-900">{m.email}{String(m.email).toLowerCase() === me ? <span className="ml-1 font-normal text-gray-500">(you)</span> : null}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${chip[roleOf(m)]}`} data-testid="person-role">{roleLabel(roleOf(m))}</span>
              </div>
              <p className="text-xs text-gray-500">Added {day(m.added_at)}{last ? " · the only Admin: cannot be removed or changed" : dev ? " · the Developer role is set by Baywise" : ""}</p>
              {changing === m.email ? (
                <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="person-change">
                  {GIVABLE_ROLES.map((r) => <button key={r} type="button" disabled={busy || r === m.role} onClick={() => { setChanging(null); act(() => changeMemberRole(workspaceId, m.email, r), `${m.email} is now ${roleLabel(r)}.`); }} className={btn} data-testid={`person-make-${r}`}>{roleLabel(r)}</button>)}
                  <button type="button" onClick={() => setChanging(null)} className={btn}>Cancel</button>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={busy || last || dev} onClick={() => setChanging(m.email)} className={btn} data-testid="person-change-role">Change role</button>
                  <button type="button" disabled={busy || last || dev} onClick={() => { if (confirm(`Remove ${m.email}? They will no longer be able to open your firm's data.`)) act(() => removeMember(workspaceId, m.email), `${m.email} was removed.`); }} className={btn} data-testid="person-remove">Remove</button>
                </div>
              )}
            </li>
          );
        })}
        {people.invites.map((m) => (
          <li key={m.email} className="px-4 py-3" data-testid="person-invited" data-email={m.email}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-all text-sm font-semibold text-gray-900">{m.email}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${chip[m.role]}`}>{roleLabel(m.role)}</span>
            </div>
            <p className="text-xs text-amber-700">Added {day(m.invited_at)}, not yet signed in. They get access the first time they sign in with this email.</p>
            <div className="mt-2"><button type="button" disabled={busy} onClick={() => act(() => removeMember(workspaceId, m.email), `${m.email} was removed.`)} className={btn}>Remove</button></div>
          </li>
        ))}
      </ul>
      <div className="border-t border-gray-100 px-4 py-3">
        {adding ? (
          <form className="flex flex-wrap items-end gap-2" data-testid="person-add-form" onSubmit={(e) => { e.preventDefault(); const f = form; setAdding(false); setForm({ email: "", role: "editor" }); act(() => addMember(workspaceId, f.email, f.role), (r) => (r === "invited" ? `${f.email} was added as ${roleLabel(f.role)}. They get access the first time they sign in with that email.` : `${f.email} was added as ${roleLabel(f.role)}.`)); }}>
            <label className="min-w-0 flex-1 text-xs text-gray-500">Email<input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="mt-0.5 block w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-gray-900" data-testid="person-add-email" /></label>
            <label className="text-xs text-gray-500">Role<select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className="mt-0.5 block rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900" data-testid="person-add-role">{GIVABLE_ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}</select></label>
            <button type="submit" disabled={busy} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40">Add</button>
            <button type="button" onClick={() => setAdding(false)} className={btn}>Cancel</button>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700" data-testid="person-add">Add a person</button>
        )}
      </div>
    </section>
  );
}
