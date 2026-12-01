// 1.2.20 (user, 12/1: "If a deal is added to the aquisition pipelline in a new
// submarket the app should load the corresponding market data"; "ok. then keep
// all markets"): a data service's files kept whole, in a table of their own
// (public.service_files, supabase/release_1_2_20.sql), one row per part of a
// file, so a new market is brought in from what is held with no second upload.
// The firm's settings still hold only the matched markets (lib/dataService.js),
// so every screen reads as before.
import { supabase } from "@/lib/cloud";
import { importServiceFile, servicesOf } from "@/lib/dataService";

export const PART_BYTES = 700_000; // a call carries about this much; a larger part is sent alone
export const NOT_SET_UP = "not-set-up";

// parsed (readServiceFile) → [{ part, data }]: the description, then each series and each table.
export function splitParsed(parsed) {
  const { series = [], tables = [], ...rest } = parsed;
  return [
    { part: "meta", data: { ...rest, seriesParts: series.length, tableParts: tables.length } },
    ...series.map((s, i) => ({ part: `series:${String(i).padStart(3, "0")}`, data: s })),
    ...tables.map((t, i) => ({ part: `table:${String(i).padStart(3, "0")}`, data: t })),
  ];
}
// rows of one file ([{ part, data }]) → parsed, or null when a part is missing (an upload that did not finish).
export function joinParts(rows) {
  const meta = rows.find((r) => r.part === "meta")?.data;
  if (!meta) return null;
  const pick = (kind) => rows.filter((r) => r.part.startsWith(`${kind}:`)).sort((a, b) => (a.part < b.part ? -1 : 1)).map((r) => r.data);
  const series = pick("series"), tables = pick("table");
  if (series.length !== (meta.seriesParts ?? 0) || tables.length !== (meta.tableParts ?? 0)) return null;
  const { seriesParts, tableParts, ...rest } = meta; // eslint-disable-line no-unused-vars
  return { ...rest, series, tables };
}
// Parts grouped into calls of about PART_BYTES each.
export function batches(parts, limit = PART_BYTES) {
  const out = [];
  let cur = [], size = 0;
  for (const p of parts) {
    const n = JSON.stringify(p).length;
    if (cur.length && size + n > limit) { out.push(cur); cur = []; size = 0; }
    cur.push(p); size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

const missing = (error) => !!error && (/service_files|save_service_parts|remove_service_files/.test(`${error.message} ${error.details ?? ""}`) && (error.code === "42P01" || error.code === "PGRST202" || error.code === "PGRST205" || error.code === "42883" || /does not exist|could not find|not find the/i.test(error.message)));

// Keeps one file whole. Returns { ok, parts } or { ok: false, reason: NOT_SET_UP | message }. The meta part goes last,
// so a file is only seen as held once every part has arrived.
export async function saveServiceFile(wsId, parsed) {
  const parts = splitParsed(parsed), body = [...parts.slice(1), parts[0]];
  let first = true, n = 0;
  for (const b of batches(body)) {
    const { error } = await supabase().rpc("save_service_parts", { ws: wsId, file_name: parsed.fileName, parts: b, fresh: first });
    if (error) return { ok: false, reason: missing(error) ? NOT_SET_UP : error.message };
    first = false; n += b.length;
  }
  return { ok: true, parts: n };
}
// What the firm holds: { ok, files: [parsed], names } (whole files only), or { ok: false, reason }.
export async function loadServiceFiles(wsId, { only = null } = {}) {
  let q = supabase().from("service_files").select("file, part, data").eq("workspace_id", wsId);
  if (only) q = q.eq("file", only);
  const { data, error } = await q;
  if (error) return { ok: false, reason: missing(error) ? NOT_SET_UP : error.message, files: [], names: [] };
  const by = new Map();
  for (const r of data ?? []) { if (!by.has(r.file)) by.set(r.file, []); by.get(r.file).push(r); }
  const files = [...by.values()].map(joinParts).filter(Boolean);
  return { ok: true, files, names: files.map((f) => f.fileName) };
}
// The names held, without the figures (one small row per file).
export async function listServiceFiles(wsId) {
  const { data, error } = await supabase().from("service_files").select("file, data").eq("workspace_id", wsId).eq("part", "meta");
  if (error) return { ok: false, reason: missing(error) ? NOT_SET_UP : error.message, files: [] };
  return { ok: true, files: (data ?? []).map((r) => ({ name: r.file, service: r.data?.service ?? "", asOf: r.data?.asOf ?? "", markets: (r.data?.markets ?? []).length, marketNames: (r.data?.markets ?? []).filter((m) => !/average/i.test(m) && m !== "-"), kind: r.data?.kind ?? "" })) };
}
export async function removeServiceFiles(wsId, names = null) {
  const { data, error } = await supabase().rpc("remove_service_files", { ws: wsId, files: names });
  if (error) return { ok: false, reason: missing(error) ? NOT_SET_UP : error.message };
  return { ok: true, removed: data ?? 0 };
}

// A new match: every held file is brought in again with the fuller list of matches, so the new market's figures
// arrive from what is held. A file's own record (who brought it in, when) is kept.
export function extendServices(market, files, mapping) {
  let next = market;
  const before = servicesOf(market).files;
  for (const parsed of files) {
    const was = before.find((f) => f.name === parsed.fileName);
    next = importServiceFile(next, parsed, mapping, { by: was?.by ?? "", at: was?.at ?? "" });
  }
  return next;
}
// Everything a data service brought in, out of the firm's settings (the files held are removed separately).
export function withoutServices(market) {
  if (!market?.services) return market;
  const { services, ...rest } = market; // eslint-disable-line no-unused-vars
  return rest;
}

// ── A deal in a new market (the Underwriter) ──
const slug = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
// The firm's submarket of that name, or a new one added to Market Data: { market, submarket, added }.
export function ensureSubmarket(market, name, { metro = "", propertyType = "Industrial" } = {}) {
  const clean = String(name ?? "").trim();
  const base = market ?? { submarkets: [], stats: [] };
  if (!clean) return { market: base, submarket: null, added: false };
  const have = (base.submarkets ?? []).find((s) => s.name.trim().toLowerCase() === clean.toLowerCase());
  if (have) return { market: base, submarket: have, added: false };
  let id = `sm-${slug(clean) || "new"}`;
  for (let n = 2; (base.submarkets ?? []).some((s) => s.id === id); n++) id = `sm-${slug(clean) || "new"}-${n}`;
  const submarket = { id, name: clean, metro: String(metro ?? "").trim(), propertyType };
  return { market: { ...base, submarkets: [...(base.submarkets ?? []), submarket] }, submarket, added: true };
}
// Brings a market in for one submarket from the files held: { ok, market, files } or { ok: false, reason }.
export async function matchFromHeld(wsId, market, submarketId, name) {
  const r = await loadServiceFiles(wsId);
  if (!r.ok) return { ok: false, reason: r.reason };
  return { ok: true, files: r.files.length, market: extendServices(market, r.files, { ...servicesOf(market).mapping, [submarketId]: name }) };
}
