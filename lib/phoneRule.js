// 1.3.3 (the user, the night of 12/3: "Users are almost always on a computer. The phone should be to view things
// and address items that need immediate attention only."; "one rule in place"; mockup docs/mockups/phone_rule_*.png,
// "yes to all questions... Approvals should be allowed in addition to what we defined"): THE phone rule.
//
// One list, in one place, decides what a phone can do. The pages (app/page.jsx turns every page's editing off from
// it), the buttons, Ask Baywise (lib/chatTools.js), the "What you can do on a phone" box and the manual all read
// this file, so they cannot disagree. A person's role still applies: Read Only stays read only on a computer too.

// A phone is a screen under 640 wide. Tablets and narrow computer windows keep editing.
export const PHONE_MAX_WIDTH = 640;
export const PHONE_QUERY = `(max-width: ${PHONE_MAX_WIDTH - 1}px)`;
export const isPhoneWidth = (width) => Number.isFinite(Number(width)) && Number(width) > 0 && Number(width) < PHONE_MAX_WIDTH;

// The user's own words (12/3), used wherever a phone cannot do something, and by Ask Baywise.
export const PHONE_SENTENCE = "Sorry - that task is only allowed on a computer";
export const PHONE_LINK = "What you can do on a phone";
export const PHONE_FIRST_LINE = "On a phone you can view everything and act on what is urgent. Changes are made on a computer.";
export const PHONE_ROLE_NOTE = "Your role still applies: Read Only stays read only on a computer too.";

// The list, in the order it is shown. `phone: true` is "Yes"; `phone: false` is "Computer".
export const PHONE_RULE = [
  { id: "home", phone: true, label: "Home and each function's home page" },
  { id: "read", phone: true, label: "Open and read every page, export and print" },
  { id: "pick", phone: true, label: "Choose a portfolio or an asset, filter and sort" },
  { id: "open_document", phone: true, label: "Open a document" },
  { id: "approve", phone: true, label: "Approve or send back, with a short note" },
  { id: "step", phone: true, label: "Complete a workflow step given to you" },
  { id: "mark_done", phone: true, label: "Mark an action as done" },
  { id: "ask", phone: true, label: "Ask Baywise a question" },
  { id: "report_problem", phone: true, label: "Report a problem" },
  { id: "edit", phone: false, label: "Change data on any page" },
  { id: "upload", phone: false, label: "Upload or read a document" },
  { id: "model", phone: false, label: "Underwriter inputs, New Loan Setup, plans and scenarios" },
  { id: "setup", phone: false, label: "Setup: people, roles, workflows and your firm" },
  { id: "save_report", phone: false, label: "Save a report or a memo" },
];
const BY_ID = new Map(PHONE_RULE.map((r) => [r.id, r]));

// May a phone do this? Anything not on the list is not allowed: a new action has to be added to the list first.
export const phoneAllows = (id) => BY_ID.get(id)?.phone === true;
// May this be done here? On a computer the rule says nothing (the person's role decides).
export const allowedHere = (id, onPhone) => !onPhone || phoneAllows(id);

export const phoneYes = () => PHONE_RULE.filter((r) => r.phone).map((r) => r.label);
export const phoneComputer = () => PHONE_RULE.filter((r) => !r.phone).map((r) => r.label);

// Ask Baywise's tools, each under the line of the rule that covers it. A tool that is not here cannot run on a phone.
export const CHAT_TOOL_RULE = { get_figures: "ask", list_documents: "ask", read_document: "ask", propose_draft: "save_report" };
export const phoneAllowsTool = (name) => phoneAllows(CHAT_TOOL_RULE[String(name ?? "").toLowerCase()]);

// What Ask Baywise is told when the person is on a phone, so its answers follow the same list.
export function phoneChatNote() {
  return [
    "The person is using Baywise on a phone. On a phone Baywise is for viewing and for acting on what is urgent.",
    `On a phone a person can: ${phoneYes().join("; ")}.`,
    `Only on a computer: ${phoneComputer().join("; ")}.`,
    `If the person asks you to do, or how to do on this phone, anything that is only for a computer, answer with exactly this sentence and then say what you can show them here instead: "${PHONE_SENTENCE}."`,
    "If the person asks what they can do here, answer from the two lists above.",
  ].join("\n");
}
