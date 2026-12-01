// 1.2.7: a sold asset is locked (user, 12/1: "yes to all your questions").
//   - The lock starts by itself when the sale is closed with its closing date
//     (lib/dispositions.js closeSale sets inputs.realizedSaleDate for a whole
//     sale; a partial sale closes with its own units).
//   - A partial sale locks only the units sold; the rest of the asset stays
//     open. A closed sale's own record is locked either way.
//   - An administrator can unlock for 24 hours with a reason; every unlock and
//     lock is kept in the asset's history (inputs.soldLock).
// Nothing here knows the screen: app/page.jsx passes every change to the
// assets through guardDeals, and supabase/release_1_2_7.sql holds the same
// rule in the database.
import { isSold, saleDateOf } from "./assetStatus.js";

export const UNLOCK_HOURS = 24;
const HOUR = 3600000;
const dayOf = (iso) => String(iso ?? "").slice(0, 10);

export const closedSales = (inputs) => (inputs?.dispositions ?? []).filter((s) => s.stage === "closed" && s.closing);
const wholeSale = (inputs) => closedSales(inputs).find((s) => s.scope !== "partial") ?? null;
// Units sold in a closed partial sale.
export function soldUnitIds(inputs) {
  const ids = new Set();
  for (const s of closedSales(inputs)) if (s.scope === "partial") for (const id of s.unitIds ?? []) ids.add(id);
  return [...ids];
}

// Where the lock stands at a moment (nowISO: a full timestamp).
export function lockInfo(inputs, nowISO = new Date().toISOString()) {
  const today = dayOf(nowISO);
  const whole = isSold(inputs, today);
  const units = soldUnitIds(inputs);
  const sale = wholeSale(inputs);
  const until = inputs?.soldLock?.unlockedUntil ?? "";
  const open = !!until && until > nowISO;
  return {
    sold: whole, soldDate: whole ? saleDateOf(inputs) : "", price: whole ? Number(inputs.realizedSalePrice) || null : null,
    buyer: sale ? (sale.offers ?? []).find((o) => o.selected)?.buyer ?? "" : "",
    soldUnits: units, applies: whole || units.length > 0, open, unlockedUntil: open ? until : "",
    locked: whole && !open, // the whole asset cannot be changed
    unitsLocked: !whole && units.length > 0 && !open ? units : [], // only these units cannot be changed
    closedLocked: (whole || units.length > 0) && !open, // the closed sales' own records
  };
}

// Unlock for a correction after closing. A reason is required.
export function unlockAsset(inputs, { by = "", reason = "", nowISO = new Date().toISOString(), hours = UNLOCK_HOURS } = {}) {
  const why = String(reason).trim();
  const info = lockInfo(inputs, nowISO);
  if (!info.applies || info.open || !why) return inputs;
  const until = new Date(Date.parse(nowISO) + hours * HOUR).toISOString();
  const history = [...(inputs.soldLock?.history ?? []), { action: "unlock", at: nowISO, by, reason: why, until }];
  return { ...inputs, soldLock: { unlockedUntil: until, history } };
}

// "Lock now", before the 24 hours are up.
export function relockAsset(inputs, { by = "", nowISO = new Date().toISOString() } = {}) {
  if (!lockInfo(inputs, nowISO).open) return inputs;
  const history = [...(inputs.soldLock?.history ?? []), { action: "lock", at: nowISO, by }];
  return { ...inputs, soldLock: { unlockedUntil: "", history } };
}

// The history as the screen shows it: the lock at closing, then each unlock
// and lock. An unlock that ran its 24 hours shows the lock that followed.
export function lockHistory(inputs, nowISO = new Date().toISOString()) {
  const rows = [];
  for (const s of closedSales(inputs)) rows.push({ action: "closed", at: s.closing.date, by: "", partial: s.scope === "partial", units: s.scope === "partial" ? (s.unitIds ?? []).length : 0 });
  rows.sort((a, b) => (a.at < b.at ? -1 : 1));
  const h = inputs?.soldLock?.history ?? [];
  h.forEach((e, i) => {
    rows.push({ ...e });
    if (e.action === "unlock" && h[i + 1]?.action !== "lock" && e.until && e.until <= nowISO) rows.push({ action: "lock", at: e.until, by: "", auto: true });
  });
  return rows;
}

const sameBut = (a, b, skip) => {
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) if (!skip.includes(k) && a?.[k] !== b?.[k]) return false;
  return true;
};

// Every change to the assets passes through here. `prev` is the list before,
// `next` the list the change asks for. What a lock covers is put back as it
// was; the only change a locked asset accepts is the lock record itself
// (unlocking). Returns `next` untouched when no lock is in the way.
export function guardDeals(prev, next, nowISO = new Date().toISOString()) {
  if (!Array.isArray(prev) || !Array.isArray(next) || prev === next) return next;
  const byId = new Map(next.map((d) => [d.id, d]));
  let changed = false;
  const out = next.map((d) => d);
  for (const p of prev) {
    const info = lockInfo(p.inputs, nowISO);
    if (!info.applies || info.open) continue;
    const n = byId.get(p.id);
    if (!n) { // a locked asset is not deleted
      if (info.locked) { out.push(p); changed = true; }
      continue;
    }
    if (n === p) continue;
    const i = out.indexOf(n);
    if (info.locked) {
      // Only the lock record may differ.
      const lockOnly = n.inputs?.soldLock !== p.inputs?.soldLock && sameBut(n.inputs, p.inputs, ["soldLock"]);
      out[i] = lockOnly ? { ...p, inputs: { ...p.inputs, soldLock: n.inputs.soldLock } } : p;
      if (out[i] !== n) changed = true;
      continue;
    }
    // A partial sale: the sold units and the closed sales' records go back.
    const lockedIds = new Set(info.unitsLocked);
    const prevUnits = new Map((p.inputs.units ?? []).map((u) => [u.id, u]));
    let units = (n.inputs?.units ?? []).map((u) => (lockedIds.has(u.id) ? prevUnits.get(u.id) ?? u : u));
    for (const id of lockedIds) if (!units.some((u) => u.id === id) && prevUnits.has(id)) units = [...units, prevUnits.get(id)];
    const prevSales = new Map(closedSales(p.inputs).map((s) => [s.id, s]));
    let sales = (n.inputs?.dispositions ?? []).map((s) => prevSales.get(s.id) ?? s);
    for (const [id, s] of prevSales) if (!sales.some((x) => x.id === id)) sales = [...sales, s];
    const unitsSame = units.length === (n.inputs?.units ?? []).length && units.every((u, k) => u === n.inputs.units[k]);
    const salesSame = sales.length === (n.inputs?.dispositions ?? []).length && sales.every((s, k) => s === n.inputs.dispositions[k]);
    if (unitsSame && salesSame) continue;
    out[i] = { ...n, inputs: { ...n.inputs, units, dispositions: sales } };
    changed = true;
  }
  return changed ? out : next;
}

// Assets in a picker: those held first, the sold ones last (user, 12/1).
export function soldLast(deals, todayISO) {
  const held = [], sold = [];
  for (const d of deals ?? []) (isSold(d.inputs, todayISO) ? sold : held).push(d);
  return { held, sold };
}

// ── 1.2.20: a sold asset's valuations, uploaded files and lease documents are locked too ──
// (left over from 1.2.7, which locked the asset's own record). The same lock, the same unlock for a correction.

// Valuation marks: a locked asset's marks go back to what they were.
export function guardValuations(prev, next, deals, nowISO = new Date().toISOString()) {
  if (!prev || !next || prev === next) return next;
  let out = next, changed = false;
  for (const d of deals ?? []) {
    if (!lockInfo(d.inputs, nowISO).locked) continue;
    if (JSON.stringify(next[d.id] ?? null) === JSON.stringify(prev[d.id] ?? null)) continue;
    if (!changed) { out = { ...next }; changed = true; }
    if (prev[d.id] === undefined) delete out[d.id]; else out[d.id] = prev[d.id];
  }
  return out;
}

// Files and lease documents live in tables of their own, so the functions that add, replace or delete them ask here.
// The page keeps the list of locked assets current; the app's own sample load runs with the check off.
let LOCKED_ASSETS = new Set();
let bypass = 0;
export const LOCKED_MESSAGE = "This asset is sold and locked: its files and lease documents cannot be added, replaced or deleted. An administrator can unlock it for a correction from the lock bar.";
export const lockedAssetIds = (deals, nowISO = new Date().toISOString()) => (deals ?? []).filter((d) => lockInfo(d.inputs, nowISO).locked).map((d) => d.id);
export function setLockedAssets(ids) { LOCKED_ASSETS = new Set(ids ?? []); }
export const assetIsLocked = (dealId) => !!dealId && bypass === 0 && LOCKED_ASSETS.has(dealId);
export function assertUnlocked(dealId) {
  if (!assetIsLocked(dealId)) return;
  const e = new Error(LOCKED_MESSAGE);
  e.soldLock = true;
  throw e;
}
export async function runUnlocked(fn) { bypass++; try { return await fn(); } finally { bypass--; } }
