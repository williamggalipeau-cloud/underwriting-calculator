// 1.3.3.1 (the user, 12/3: "ok. Do that"; scoped 12/3 afternoon: "Same asset or portfolio", "Ask before saving",
// "Yes, one script"): who else of the firm is on the same asset or portfolio.
//
// A person's place is the asset or the portfolio whose record their page changes, with the page's name. Two people
// are "on the same thing" when both are on pages of the same asset, or both on pages of the same portfolio. A page
// that belongs to neither (Home, Pipeline, Setup) has no place and never matches.
import { DEAL_TABS, ONE_PORTFOLIO_TABS, TABS } from "./tabs";

const LABEL = new Map(TABS.map((t) => [t.id, t.label]));

// Where this person is: { kind: "asset" | "portfolio", key, page } or null.
export function placeOf({ tab, dealId, fund } = {}) {
  const page = LABEL.get(tab) ?? "";
  if (DEAL_TABS.has(tab) && dealId) return { kind: "asset", key: `asset:${dealId}`, page };
  if (ONE_PORTFOLIO_TABS.has(tab) && fund) return { kind: "portfolio", key: `portfolio:${fund}`, page };
  return null;
}

// What a person sends to the firm's channel. Nothing but who they are and where.
export function presenceState({ email, name, tab, dealId, fund } = {}) {
  const place = placeOf({ tab, dealId, fund });
  return { email: String(email ?? "").toLowerCase(), name: String(name ?? "").trim(), key: place?.key ?? "", page: place?.page ?? "" };
}

// The other people on my place, one line each (a person with two windows open counts once), by name.
export function othersOn(states, me) {
  if (!me?.key) return [];
  const seen = new Map();
  for (const s of states ?? []) {
    const email = String(s?.email ?? "").toLowerCase();
    if (!email || email === me.email || s.key !== me.key || seen.has(email)) continue;
    seen.set(email, { email, name: String(s.name ?? "").trim() || email, page: String(s.page ?? "") });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const thing = (key) => (String(key).startsWith("portfolio:") ? "portfolio" : "asset");

// "Ed Example is also on this asset (Rent Roll)" · "Ed Example and 2 others are also on this asset"
export function badgeText(others, key) {
  if (!others?.length) return "";
  const [a] = others;
  if (others.length === 1) return `${a.name} is also on this ${thing(key)}${a.page ? ` (${a.page})` : ""}`;
  const n = others.length - 1;
  return `${a.name} and ${n} other${n === 1 ? "" : "s"} are also on this ${thing(key)}`;
}

// The question before a save while someone else is on the same asset or portfolio.
export function saveQuestion(others, key) {
  if (!others?.length) return "";
  const who = others.length === 1 ? `${others[0].name} is` : `${others[0].name} and ${others.length - 1} other${others.length === 2 ? "" : "s"} are`;
  return `${who} also on this ${thing(key)}. Save anyway?`;
}

// An answer of "Save" holds for this asset or portfolio while the same people are on it: a colleague who arrives
// later, or another asset, is asked about again.
export const askKey = (others, key) => (others?.length ? `${key}|${others.map((o) => o.email).join(",")}` : "");
export const mustAsk = (others, key, answered) => !!others?.length && askKey(others, key) !== answered;

export const presenceTopic = (wsId) => `presence-firm-${wsId}`;
