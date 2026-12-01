// 1.2.21: has a loan document read in the app (Loan setup). The request goes to
// the same function that answers Chat (supabase/functions/chat, mode
// "read_document"), with the person's own sign-in: the function fetches the
// file as that person, has Claude read it and returns the terms with the
// words and page each was read from. Its cost counts under the firm's Chat
// spending limit, and it is open to the people Chat is turned on for.
// Nothing here changes the asset: the caller shows the terms for the person
// to confirm.
import { SUPABASE_KEY, getSession } from "@/lib/cloud";
import { CHAT_URL } from "@/lib/chatClient";
import { checkLocally, parseDealAbstract } from "@/lib/dealDocTypes";

export const READABLE = ["loan_term_sheet", "loan"];
const WORDS = {
  not_signed_in: "Sign in to have a document read.",
  not_member: "Reading documents is for people in a firm on Baywise.",
  not_on_list: "Reading documents in the app uses Chat, which has not been turned on for you. An administrator can add you on the Setup page. You can still type the terms in.",
  limit_reached: "This month's Chat spending limit has been reached, so the document cannot be read in the app until next month. You can still type the terms in.",
  not_set_up: "Reading documents in the app is not set up yet for your firm. You can still type the terms in.",
};

// doc: a row of the firm's documents (id, doc_type, title, files). Returns { abstract, problems, usage }; throws { code, message }.
export async function readLoanDocument(workspaceId, doc) {
  if (!READABLE.includes(doc?.doc_type)) throw { code: "bad_request", message: "Only a loan term sheet or a loan agreement can be read here." };
  const files = doc.files ?? [];
  if (!files.length) throw { code: "bad_request", message: "This document has no file." };
  const sess = await getSession();
  if (!sess?.access_token) throw { code: "not_signed_in", message: WORDS.not_signed_in };
  const documents = files.map((f, i) => ({ type: "baywise_document", source: "storage", bucket: "deal-docs", path: f.path, title: files.length > 1 ? `${doc.title || "Loan document"} (file ${i + 1})` : doc.title || f.name || "Loan document" }));
  let res;
  try {
    res = await fetch(CHAT_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.access_token}`, apikey: SUPABASE_KEY }, body: JSON.stringify({ mode: "read_document", workspace_id: workspaceId, doc_type: doc.doc_type, documents }) });
  } catch { throw { code: "busy", message: "The document could not be sent for reading. Check your connection and try again." }; }
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  if (res.ok && body?.abstract) {
    const { abstract, errors } = parseDealAbstract(body.abstract, doc.doc_type);
    if (!abstract || errors.length) throw { code: "not_read", message: "The document was read, but what came back could not be used. Try again, or type the terms in." };
    return { abstract, problems: checkLocally(abstract), usage: body.usage ?? null };
  }
  // An older copy of the function answers a reading as if it were a chat with no messages.
  if (res.status === 404 || (body?.error === "bad_request" && /no messages/i.test(body?.detail ?? ""))) throw { code: "not_set_up", message: WORDS.not_set_up };
  if (body?.error) throw { code: body.error, message: WORDS[body.error] ?? body.message ?? "The document could not be read just now. Try again." };
  throw { code: "failed", message: "The document could not be read just now. Try again." };
}
export const readWords = (reason) => WORDS[reason] ?? "";
