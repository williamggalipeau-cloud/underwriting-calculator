// 1.3.3.1 (the user, 12/3: "ok. Do that"; scoped the afternoon of 12/3: "Same asset or portfolio", "Ask before
// saving", "Yes, one script"): who else of the firm is on the same asset or portfolio (lib/presence.js), the question
// before a save, and the script that keeps the firm's channel to the firm's own people.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };
const P = j(R + "/lib/presence.js");
const T = j(R + "/lib/tabs.js");

// ── A person's place ──
check(P.placeOf({ tab: "units", dealId: "d1", fund: "Fund I" }).key === "asset:d1" && P.placeOf({ tab: "units", dealId: "d1" }).page === "Rent Roll", "an asset page's place is the asset, with the page's name");
check(P.placeOf({ tab: "fund", dealId: "d1", fund: "Fund I" }).key === "portfolio:Fund I" && P.placeOf({ tab: "fund", fund: "Fund I" }).page === "Portfolio Return", "a portfolio page's place is the portfolio");
check(P.placeOf({ tab: "home", dealId: "d1", fund: "Fund I" }) === null && P.placeOf({ tab: "pipeline", dealId: "d1" }) === null && P.placeOf({ tab: "setup" }) === null, "Home, Pipeline and Setup have no place");
check(P.placeOf({ tab: "units" }) === null && P.placeOf({ tab: "fund", fund: "" }) === null, "no asset or no portfolio chosen: no place");
// Every tab of the app is one of: an asset page, a one-portfolio page, or a page with no place. No tab is both.
const both = T.TABS.filter((t) => T.DEAL_TABS.has(t.id) && T.ONE_PORTFOLIO_TABS.has(t.id)).map((t) => t.id);
check(both.length === 0, `no tab is both an asset page and a portfolio page (${both.join(", ")})`);
check(T.TABS.every((t) => { const p = P.placeOf({ tab: t.id, dealId: "d1", fund: "F" }); return p === null || (p.page === t.label && /^(asset:d1|portfolio:F)$/.test(p.key)); }), "every tab gives a place with its own label, or none");

// ── What is sent ──
const sent = P.presenceState({ email: "Ed@Example.com", name: " Ed Example ", tab: "debt", dealId: "d1", fund: "Fund I" });
check(JSON.stringify(Object.keys(sent).sort()) === '["email","key","name","page"]' && sent.email === "ed@example.com" && sent.name === "Ed Example" && sent.key === "asset:d1" && sent.page === "Debt", "a person sends who they are and where, and nothing else");
check(P.presenceState({ email: "a@example.com", tab: "home" }).key === "", "on a page with no place, an empty place is sent");

// ── Who else is here ──
const me = P.presenceState({ email: "me@example.com", name: "Me", tab: "units", dealId: "d1" });
const states = [
  me,
  { email: "me@example.com", name: "Me", key: "asset:d1", page: "Debt" }, // my other window
  { email: "ed@example.com", name: "Ed Example", key: "asset:d1", page: "Rent Roll" },
  { email: "ed@example.com", name: "Ed Example", key: "asset:d1", page: "Debt" }, // Ed's second window
  { email: "zoe@example.com", name: "", key: "asset:d1", page: "Cash Flow" },
  { email: "al@example.com", name: "Al", key: "asset:d2", page: "Rent Roll" },
  { email: "pat@example.com", name: "Pat", key: "portfolio:Fund I", page: "Portfolio Return" },
  { email: "", name: "Nobody", key: "asset:d1", page: "Debt" },
  null,
];
const others = P.othersOn(states, me);
check(others.length === 2 && others[0].name === "Ed Example" && others[0].page === "Rent Roll" && others[1].name === "zoe@example.com", `the others on my asset: not me, not another asset or a portfolio, each person once, by name (${JSON.stringify(others)})`);
check(P.othersOn(states, P.presenceState({ email: "me@example.com", tab: "home" })).length === 0 && P.othersOn(null, me).length === 0 && P.othersOn(states, null).length === 0, "with no place, or nobody there, nobody is listed");
check(P.othersOn(states, P.presenceState({ email: "me@example.com", tab: "fund", fund: "Fund I" })).map((o) => o.name).join() === "Pat", "on a portfolio page, the others on that portfolio");

// ── The badge and the question ──
check(P.badgeText(others.slice(0, 1), "asset:d1") === "Ed Example is also on this asset (Rent Roll)", "one person: their name, the asset, their page");
check(P.badgeText(others, "asset:d1") === "Ed Example and 1 other are also on this asset" && P.badgeText([...others, { name: "X", email: "x@example.com" }], "portfolio:F") === "Ed Example and 2 others are also on this portfolio", "more than one: the first and how many others");
check(P.badgeText([], "asset:d1") === "" && P.saveQuestion([], "asset:d1") === "", "nobody: no badge, no question");
check(P.saveQuestion(others.slice(0, 1), "asset:d1") === "Ed Example is also on this asset. Save anyway?" && P.saveQuestion(others, "portfolio:F") === "Ed Example and 1 other are also on this portfolio. Save anyway?", "the question names who and what");
const k1 = P.askKey(others.slice(0, 1), "asset:d1");
check(P.mustAsk(others.slice(0, 1), "asset:d1", "") && !P.mustAsk(others.slice(0, 1), "asset:d1", k1), "asked once; the answer holds while the same people are on the same asset");
check(P.mustAsk(others, "asset:d1", k1) && P.mustAsk(others.slice(0, 1), "asset:d2", k1) && !P.mustAsk([], "asset:d1", ""), "asked again when someone else arrives or on another asset; never when alone");
check(P.presenceTopic("w1") === "presence-firm-w1", "the firm's channel is named after the firm");

// ── The channel is private, and the page asks before a save it starts itself ──
const ch = read("lib/presenceChannel.js"), page = read("app/page.jsx"), sql = read("supabase/release_1_3_3_1.sql");
check(/config: \{ private: true/.test(ch) && /presenceTopic\(wsId\)/.test(ch) && !/postgres_changes|\.from\(/.test(ch), "the channel is private, named by lib/presence.js, and writes to no table");
check(/async function saveToDbNow\(force = false, confirmed = false\)/.test(page) && /mustAsk\(here\.others, here\.key, saveAnswered\.current\)/.test(page), "a save the app starts itself checks who else is here first");
check((page.match(/saveToDbNow\(true, true\)/g) || []).length === 4 && /saveRef\.current = \(\) => saveToDbNow\(\)/.test(page), "the four Save buttons a person presses are the answer; autosave is not");
check(/data-testid="presence-badge"/.test(page) && /badgeText\(alsoHere, myPresence\.key\)/.test(page), "the badge is drawn from lib/presence.js");

// ── The script ──
check(/create or replace function public\.presence_ws\(topic text\)/.test(sql) && (sql.match(/drop policy if exists/g) || []).length === 2 && (sql.match(/create policy/g) || []).length === 2, "the script can be run more than once: one function, two policies");
check((sql.match(/realtime\.messages\.extension = 'presence'/g) || []).length === 2 && (sql.match(/public\.ws_can\(public\.presence_ws\(\(select realtime\.topic\(\)\)\), array\['owner', 'editor', 'viewer'\]\)/g) || []).length === 2, "both policies: presence only, and only the firm's own people");
check(/for select to authenticated/.test(sql) && /for insert to authenticated/.test(sql) && !/service_role|to anon|to public/.test(sql), "for signed-in people only; no service key, nothing for the public");
check(`presence-firm-`.length === 14 && /left\(topic, 14\) <> 'presence-firm-'/.test(sql) && /substring\(topic from 15\)::uuid/.test(sql), "the script reads the firm's id from the same channel name the app uses");

console.log(fail ? `${fail} FAILED, ${pass} passed` : `All ${pass} passed`);
process.exit(fail ? 1 : 0);
