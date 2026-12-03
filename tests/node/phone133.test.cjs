// 1.3.3 (the user, the night of 12/3: "The phone should be to view things and address items that need immediate
// attention only"; "one rule in place"; "ask baywise should be on the phone, but ... It shouldn't override the
// rules"): the phone rule is ONE list (lib/phoneRule.js), and the pages, the workflow card, Ask Baywise, the box
// "What you can do on a phone" and the manual all read it. Also here, asked with "start 1.3.3" (the user, 12/3):
// the Portfolio Picker is named "Working on:" everywhere, and the firm's name in the bar is in the mark's typeface.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };
const P = j(R + "/lib/phoneRule.js");
const CT = j(R + "/lib/chatTools.js");
const TALK = j(R + "/lib/chatTalk.js");
const page = read("app/page.jsx");

// ── The rule itself ──
check(P.PHONE_SENTENCE === "Sorry - that task is only allowed on a computer", "the sentence is the user's own words");
check(P.PHONE_MAX_WIDTH === 640 && P.PHONE_QUERY === "(max-width: 639px)" && P.isPhoneWidth(390) && P.isPhoneWidth(639) && !P.isPhoneWidth(640) && !P.isPhoneWidth(768) && !P.isPhoneWidth(0), "a phone is a screen under 640 wide; a tablet and a narrow computer window are not");
const yes = P.PHONE_RULE.filter((r) => r.phone).map((r) => r.id), no = P.PHONE_RULE.filter((r) => !r.phone).map((r) => r.id);
check(["home", "read", "pick", "open_document", "approve", "step", "mark_done", "ask", "report_problem"].every((id) => yes.includes(id)) && yes.length === 9, `what a phone can do is the agreed list (${yes.join(", ")})`);
check(["edit", "upload", "model", "setup", "save_report"].every((id) => no.includes(id)) && no.length === 5, `what needs a computer is the agreed list (${no.join(", ")})`);
check(new Set(P.PHONE_RULE.map((r) => r.id)).size === P.PHONE_RULE.length && P.PHONE_RULE.every((r) => r.label && typeof r.phone === "boolean"), "each line of the rule has its own id, words and a yes or a no");
check(P.phoneAllows("approve") && !P.phoneAllows("edit") && !P.phoneAllows("something new") && !P.phoneAllows(undefined), "an action that is not on the list is not allowed on a phone");
check(P.allowedHere("edit", false) && !P.allowedHere("edit", true) && P.allowedHere("step", true), "on a computer the rule says nothing; on a phone it decides");
check(P.phoneYes().length === 9 && P.phoneComputer().length === 5, "the two lists shown to people are the rule's own lines");

// ── Ask Baywise follows the same rule ──
check(CT.TOOL_NAMES.every((t) => P.CHAT_TOOL_RULE[t] && P.PHONE_RULE.some((r) => r.id === P.CHAT_TOOL_RULE[t])), "every tool Ask Baywise has is placed under a line of the rule (a new tool cannot run on a phone until it is)");
const ctx = { todayISO: "2026-11-27", funds: {}, deals: [], valuations: {}, pipeline: [], documents: [], scopeName: "" };
{
  const onPhone = CT.runTool("propose_draft", { kind: "other", title: "x", text: "y" }, { ...ctx, phone: true });
  const onComputer = CT.runTool("propose_draft", { kind: "other", title: "x", text: "y" }, ctx);
  check(onPhone.isError && onPhone.result.error === `${P.PHONE_SENTENCE}.` && onComputer.result.shown === true && !onComputer.isError, "on a phone a draft is refused in the user's sentence; on a computer it is written as before");
  const list = CT.runTool("list_documents", {}, { ...ctx, phone: true });
  check(!list.isError && !JSON.stringify(list.result).includes(P.PHONE_SENTENCE), "on a phone Ask Baywise still answers: it lists the documents");
  check(CT.runTool("PROPOSE_DRAFT", { text: "y" }, { ...ctx, phone: true }).isError, "a tool name in other letters is held to the rule too");
}
{
  const note = CT.contextNote({ ...ctx, email: "a@example.com", phone: true }), plain = CT.contextNote({ ...ctx, email: "a@example.com" });
  check(note.includes(P.PHONE_SENTENCE) && P.phoneYes().every((l) => note.includes(l)) && P.phoneComputer().every((l) => note.includes(l)) && !plain.includes(P.PHONE_SENTENCE), "on a phone Ask Baywise is told the sentence and both lists; on a computer it is told nothing of it");
  const started = TALK.startMessages(ctx, "What is the DSCR?");
  const later = TALK.addQuestion(started, "And the LTV?", { phone: true });
  const again = TALK.addQuestion([...later, { role: "assistant", content: [{ type: "text", text: "58%" }] }], "Change it", { phone: true });
  const count = (list) => list.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).filter((b) => b.type === "text" && b.text.includes(P.PHONE_SENTENCE)).length;
  check(count(started) === 0 && count(later) === 1 && count(again) === 1, "a chat begun on a computer and carried on from a phone is told the rule, once");
  check(TALK.viewOf(later).filter((x) => x.kind === "me").every((x) => !x.text.includes("baywise_context")), "the note to Ask Baywise is never drawn as something the person said");
}

// ── The pages read the rule ──
check(/const phoneLock = onPhone === true;\s*\n\s*const locked = roleLocked \|\| phoneLock;/.test(page) && /window\.matchMedia\(PHONE_QUERY\)/.test(page), "on a phone every page is locked for editing, from the rule's own width");
check(/lockedRef\.current = roleLocked;\s*\n\s*phoneRef\.current = phoneLock;/.test(page) && /if \(!lockedRef\.current && \(!phoneRef\.current \|\| systemRef\.current\)\) return true;/.test(page), "a change a person starts is refused on a phone; the app's own sample load is not");
{
  const edits = [...page.matchAll(/canEdit[=:]\s*\{?([^}\n]*)/g)].map((m) => m[1]);
  const loose = edits.filter((e) => !/locked|lockedHere|phoneLock/.test(e));
  check(edits.length >= 30 && loose.length === 0, `every page's edit switch reads the lock, so the phone rule reaches it (${edits.length} switches; not reading it: ${loose.join(" | ").slice(0, 200)})`);
}
check((page.match(/onMarkDone=\{roleLocked \? null :/g) ?? []).length === 2 && !/onMarkDone=\{locked/.test(page), "marking an action done asks the person's role only, so it works on a phone");
check(/phone: phoneLock \}\), \[session, appRole, firmMembers, scope, phoneLock\]/.test(page), "the workflow card is told when it is on a phone");
{
  const card = read("components/WorkflowCard.jsx");
  check(/const canEdit = who\.role && who\.role !== "viewer" && !who\.phone;/.test(card) && /&& !who\.phone && <button[^\n]*workflow-stop/.test(card), "on a phone a workflow is not started, reopened or stopped");
  check(/\{cur && \(may\.approve \|\| may\.tick\) && \(/.test(card) && !/may\.(approve|tick)[^\n]{0,40}who\.phone/.test(card) && /maxLength=\{280\}/.test(card), "on a phone a step is completed and an approval given or refused, with a short note");
}
check(/canSeeRisk: !roleLocked, phone: phoneLock/.test(page), "Ask Baywise is told when it is on a phone");
check(/data-testid="phone-menu-link"[^\n]*\{PHONE_LINK\}/.test(page) && /data-testid="phone-first"/.test(page) && /data-testid="phone-first-dismiss"/.test(page) && /localStorage\.setItem\("baywise-phone-line", "seen"\)/.test(page), "the phone menu has the link to the list, and the first-visit line has Dismiss and is remembered");
check(/data-testid="phone-line"/.test(page) && /\{PHONE_SENTENCE\}\./.test(page) && !/only allowed on a computer/.test(page.replace(/\/\/[^\n]*|\{\/\*[\s\S]*?\*\/\}/g, "")), "the grey line on a page is the rule's sentence, written in one place only");
{
  const box = read("components/PhoneOnly.jsx"), setup = read("components/SetupPage.jsx");
  check(/PHONE_RULE\.map/.test(box) && /\{PHONE_SENTENCE\}\./.test(box) && /PHONE_ROLE_NOTE/.test(box), "the box \"What you can do on a phone\" draws the rule's own lines");
  check(/if \(phone\) \{/.test(setup) && /data-phone="yes"/.test(setup), "Setup on a phone says it is done on a computer");
  for (const f of ["components", "lib", "app"]) for (const name of fs.readdirSync(path.join(R, f)).filter((n) => /\.(js|jsx)$/.test(n))) {
    const src = read(`${f}/${name}`);
    if (name !== "phoneRule.js" && /only allowed on a computer/.test(src)) { check(false, `${f}/${name} writes the sentence itself instead of reading lib/phoneRule.js`); }
  }
  pass++;
}

// ── "Working on:" everywhere (the user, 12/3) ──
check(/data-testid="picker-label">Working on:<\/span>/.test(page) && /<select data-view aria-label="Working on" data-testid="working-on"/.test(page) && /How &quot;Working on:&quot; works\./.test(page), "the list of portfolios is labelled \"Working on:\", and its \"How this works\" says so");
{
  const strip = (s) => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");
  const left = [];
  for (const f of ["components", "lib", "app"]) for (const name of fs.readdirSync(path.join(R, f)).filter((n) => /\.(js|jsx)$/.test(n))) if (/portfolio picker/i.test(strip(read(`${f}/${name}`)))) left.push(`${f}/${name}`);
  check(left.length === 0, `no screen says "Portfolio Picker" any more (${left.join(", ")})`);
  const manual = read("docs/USER_MANUAL.md");
  const lines = manual.split("\n").filter((l) => /portfolio picker/i.test(l) && !/until 1\.3\.3|was (called|named) (the )?\*{0,2}Portfolio Picker|renamed/i.test(l));
  check(/Working on:/.test(manual) && lines.length === 0, `the manual calls it "Working on:" (${lines.length} line(s) still say Portfolio Picker: ${lines.map((l) => l.slice(0, 60)).join(" | ")})`);
}

// ── The firm's name in the mark's typeface (the user, 12/3) ──
{
  const mark = read("components/FirmMark.jsx");
  check(/export const FIRM_FONT = "Georgia, 'Times New Roman', serif";/.test(mark) && /fontFamily=\{FIRM_FONT\}/.test(mark), "the firm's mark draws its initials in Georgia, from one named typeface");
  check(/import FirmMark, \{ FIRM_FONT \} from "@\/components\/FirmMark";/.test(page) && /style=\{\{ fontFamily: FIRM_FONT \}\} data-testid="firm-name-text">\{dbLink\.name\}/.test(page), "the firm's name in the bar is set in that same typeface");
}

// ── The manual has the same list ──
{
  const manual = read("docs/USER_MANUAL.md");
  check(manual.includes(P.PHONE_SENTENCE) && P.PHONE_RULE.every((r) => manual.includes(r.label)) && manual.includes(P.PHONE_LINK), "the manual has the sentence, the link's name and every line of the rule, word for word");
}

console.log(`phone133: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
