// 1.2.41: a lease read in the app (Leases, "Read this lease"; mockup docs/mockups/leaseread_1241_*, confirmed by
// the user on 12/3). The request goes to the function that answers Chat (supabase/functions/chat, mode
// "read_document", doc_type "lease"), with the person's own sign-in: the function fetches the lease's files as that
// person, in order, so an amendment overrides the lease. The lease is read in three parts (each comes back inside
// the time a function may run): part 1 first, then parts 2 and 3 together, which read the same pages from the
// function's cache at a fraction of the price. The parts are joined here into the abstract the app already keeps
// (lib/leaseAbstract.js), checked by parseAbstract, and shown for the person to save. Nothing is saved here.
// The cost counts under the firm's Chat spending limit; it is open to the people Chat is turned on for, never a viewer.
import { SUPABASE_KEY, getSession } from "@/lib/cloud";
import { CHAT_URL } from "@/lib/chatClient";
import { TEMPLATE_KEYS, TEMPLATE_NAME, fieldOf, parseAbstract } from "@/lib/leaseAbstract";

export const LEASE_PARTS = 3;
export const LEASE_MAX_FILES = 6; // supabase/functions/chat/readDoc.ts LEASE_MAX_FILES
export const VIEWER_LINE = "Viewers can't use this. Ask an owner for edit access.";
export const READ_WORDS = {
  not_signed_in: "Sign in to have a document read.",
  not_member: "Reading documents is for people in a firm on Baywise.",
  viewer: VIEWER_LINE,
  not_on_list: "Reading documents in the app uses Chat, which has not been turned on for you. An administrator can add you on the Setup page. You can still use the other way below.",
  limit_reached: "This month's Chat spending limit has been reached, so the document cannot be read in the app until next month. You can still use the other way below.",
  not_set_up: "Reading this kind of document in the app is not set up yet for your firm: the Chat function in Supabase needs its update. You can still use the other way below.",
  not_read: "The document could not be read. Check that every file is a PDF of the lease, then try again.",
};

// The three parts, joined into one abstract. parts: what the function returned for part 1, 2 and 3.
export function joinLease(parts, lease = {}) {
  const [p1, p2, p3] = parts;
  const seen = new Set();
  const fields = parts.flatMap((p) => p?.fields ?? []).filter((f) => f && TEMPLATE_KEYS.includes(f.key) && !seen.has(f.key) && seen.add(f.key));
  fields.sort((a, b) => TEMPLATE_KEYS.indexOf(a.key) - TEMPLATE_KEYS.indexOf(b.key));
  const abs = {
    title: p1?.title || lease.title || "", summary: p1?.summary || "", property_type: "industrial",
    fields, rent_schedule: p1?.rent_schedule ?? [], critical_dates: p1?.critical_dates ?? [], risks: p3?.risks ?? [],
  };
  const biz = fieldOf(abs, "tenant_business"), sic = fieldOf(abs, "sic_code");
  abs.app = {
    ...(biz && biz.status !== "not_in_lease" ? { tenant_business: biz.value } : {}),
    ...(sic && /\d{4}/.test(sic.value) ? { sic_code: sic.value.match(/\d{4}/)[0] } : {}),
    files: (lease.files ?? []).map((f) => f.name), made_with: "Baywise (read in the app)", template: TEMPLATE_NAME, validated: false, draft_id: "",
  };
  return abs;
}

// What the review shows before saving: how much was read and what to check.
export function readSummary(abs) {
  const f = abs?.fields ?? [];
  return {
    terms: f.filter((x) => x.status === "found" || x.status === "calculated").length,
    toCheck: f.filter((x) => x.status === "unclear").length,
    notInLease: f.filter((x) => x.status === "not_in_lease").length,
    missing: TEMPLATE_KEYS.filter((k) => !fieldOf(abs, k)).length,
    rentRows: (abs?.rent_schedule ?? []).length, dates: (abs?.critical_dates ?? []).length, risks: (abs?.risks ?? []).length,
  };
}

async function post(payload, token) {
  let res;
  try {
    res = await fetch(CHAT_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: SUPABASE_KEY }, body: JSON.stringify(payload) });
  } catch { throw { code: "busy", message: "The lease could not be sent for reading. Check your connection and try again." }; }
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  if (res.ok && body?.abstract) return body;
  // A copy of the function from before 1.2.41 does not know a lease (it answers "doc_type").
  if (res.status === 404 || (body?.error === "bad_request" && /no messages|doc_type|part/i.test(body?.detail ?? ""))) throw { code: "not_set_up", message: READ_WORDS.not_set_up };
  if (body?.error) throw { code: body.error, message: READ_WORDS[body.error] ?? body.message ?? "The lease could not be read just now. Try again." };
  throw { code: "failed", message: "The lease could not be read just now. Try again." };
}

// lease: a row of the firm's leases (id, title, tenant, files). onPart(n): called as each part comes back (1, 2, 3).
// Returns { abstract, errors, usage }; throws { code, message }.
export async function readLease(workspaceId, lease, { onPart = () => {} } = {}) {
  const files = lease?.files ?? [];
  if (!files.length) throw { code: "bad_request", message: "This lease has no file yet. Add its PDF first." };
  if (files.length > LEASE_MAX_FILES) throw { code: "bad_request", message: `A lease can be read from up to ${LEASE_MAX_FILES} files. This one has ${files.length}: use the other way below.` };
  const sess = await getSession();
  if (!sess?.access_token) throw { code: "not_signed_in", message: READ_WORDS.not_signed_in };
  const name = lease.tenant || lease.title || "Lease";
  const documents = files.map((f, i) => ({ type: "baywise_document", source: "storage", bucket: "leases", path: f.path, title: files.length > 1 ? `${name} (file ${i + 1}: ${f.name})` : `${name}: ${f.name}` }));
  const ask = async (part) => { const b = await post({ mode: "read_document", workspace_id: workspaceId, doc_type: "lease", part, documents }, sess.access_token); onPart(part); return b; };
  const b1 = await ask(1); // first, so that parts 2 and 3 read the pages from the function's cache
  const [b2, b3] = await Promise.all([ask(2), ask(3)]);
  const { abstract, errors } = parseAbstract(joinLease([b1.abstract, b2.abstract, b3.abstract], lease));
  if (!abstract) throw { code: "not_read", message: READ_WORDS.not_read };
  return { abstract, errors, usage: b3.usage ?? b2.usage ?? b1.usage ?? null };
}
