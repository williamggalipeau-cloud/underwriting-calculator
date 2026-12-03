// 1.2.8: sign in with Google or Apple beside email and password (user, 12/1:
// "I want to allow users to sign into the app with their Apple or Google
// account"; mockup docs/mockups/signin_128_*, "yes to all four").
//   - Email and password stay.
//   - Signing in with Google or Apple never opens a firm's data by itself: the
//     email must already be one an administrator added, as with a password.
//   - A person with a password account who signs in with Google or Apple under
//     the same email lands in the same account (Supabase joins them).
//   - Apple's "Hide My Email" gives an address that matches nobody: the app
//     says so and asks the person to share their email.
// Nothing here calls the database; lib/cloud.js starts the sign-in.

export const PROVIDERS = [
  { id: "google", name: "Google" },
  // 1.3.2.2 (the user, 12/3: "Grey out the Apple Sign-in button for now and we'll come back to that later"): Apple's
  // side is not set up yet, so its button is shown greyed out and cannot be pressed. Remove `ready: false` once it is.
  { id: "apple", name: "Apple", ready: false },
];
export const providerReady = (id) => PROVIDERS.some((p) => p.id === id && p.ready !== false);
export const providerName = (id) => PROVIDERS.find((p) => p.id === id)?.name ?? "";

// Apple's relay addresses ("Hide My Email").
export const isHiddenAppleEmail = (email) => /@privaterelay\.appleid\.com$/i.test(String(email ?? "").trim());

// The ways a signed-in person can sign in, as the account panel lists them.
// `user` is the Supabase user: identities (each with a provider) and
// app_metadata.providers are both read, since either may be missing.
export function signInWays(user) {
  const used = new Set();
  for (const i of user?.identities ?? []) if (i?.provider) used.add(i.provider);
  for (const p of user?.app_metadata?.providers ?? []) used.add(p);
  if (user?.app_metadata?.provider) used.add(user.app_metadata.provider);
  return [
    { id: "email", name: "Email and password", on: used.has("email") },
    ...PROVIDERS.map((p) => ({ id: p.id, name: p.name, on: used.has(p.id) })),
  ];
}

// When Google or Apple sends the person back with a problem, the address
// carries it (after ? or after #). Returns the message to show, or "".
export function returnError(href) {
  let url;
  try { url = new URL(href); } catch { return ""; }
  const read = (s) => new URLSearchParams(s.replace(/^[?#]/, ""));
  const q = read(url.search), h = read(url.hash);
  const get = (k) => q.get(k) || h.get(k) || "";
  const error = get("error"), code = get("error_code"), text = get("error_description");
  if (!error && !code) return "";
  if (code === "signup_disabled" || /signups? not allowed/i.test(text)) {
    return "There is no Baywise account for that email yet. Ask your firm's Admin to add you. If you signed in with Apple and chose Hide My Email, sign in again and choose Share My Email.";
  }
  if (error === "access_denied" && !code) return "The sign-in was cancelled. Nothing was changed.";
  if (code === "otp_expired") return "That link has expired or was already used. Ask for a new one.";
  return `The sign-in did not go through${text ? `: ${text}` : "."} Try again, or sign in with your email and password.`;
}

// The address without what the sign-in left on it.
export function withoutReturn(href) {
  let url;
  try { url = new URL(href); } catch { return href; }
  for (const k of ["error", "error_code", "error_description"]) url.searchParams.delete(k);
  if (/(^|[#&])error(_code)?=/.test(url.hash)) url.hash = "";
  return url.toString();
}
