// 1.2.8: sign in with Google or Apple beside email and password.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const S = j(R + "/lib/signIn.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");

check(S.PROVIDERS.map((p) => p.id).join() === "google,apple" && S.providerName("apple") === "Apple" && S.providerName("github") === "", "the two providers are Google and Apple, and no other");
// 1.3.2.2: Apple is not set up yet, so it is marked not ready and its button is greyed out.
check(S.providerReady("google") && !S.providerReady("apple") && !S.providerReady("github"), "Google is ready; Apple is not, until its side is set up");

// Apple's Hide My Email.
check(S.isHiddenAppleEmail("abc123@privaterelay.appleid.com") && S.isHiddenAppleEmail(" X@PrivateRelay.AppleID.com ") && !S.isHiddenAppleEmail("pat@example.com") && !S.isHiddenAppleEmail("") && !S.isHiddenAppleEmail(null), "an Apple relay address is recognised; an ordinary one is not");

// The ways a person signs in.
{
  const on = (u) => S.signInWays(u).filter((w) => w.on).map((w) => w.id).join();
  check(S.signInWays(null).map((w) => w.id).join() === "email,google,apple" && on(null) === "", "the list is always email, Google, Apple; none on for nobody");
  check(on({ identities: [{ provider: "email" }] }) === "email", "a password account shows email on");
  check(on({ identities: [{ provider: "email" }, { provider: "google" }] }) === "email,google", "the same account with Google joined shows both");
  check(on({ app_metadata: { provider: "apple", providers: ["apple"] } }) === "apple", "the providers kept on the account are read when identities are missing");
  check(on({ identities: [{ provider: "github" }] }) === "", "a provider the app does not offer is not listed");
}

// What Google or Apple sends back.
{
  const B = "https://app.example.com/";
  check(S.returnError(B) === "" && S.returnError(B + "#access_token=abc&refresh_token=r") === "" && S.returnError("not an address") === "", "no message when nothing went wrong");
  const none = S.returnError(B + "?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance");
  check(/no Baywise account for that email/.test(none) && /Admin/.test(none) && /Share My Email/.test(none), "an email with no account is told to ask the administrator, with the Apple note");
  check(S.returnError(B + "#error=access_denied&error_code=signup_disabled&error_description=x") === none, "the same when the reason comes after #");
  check(/cancelled/.test(S.returnError(B + "?error=access_denied")), "a cancelled sign-in says so");
  check(/did not go through: Unable to exchange external code/.test(S.returnError(B + "?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code")), "any other reason is shown in words, with the reason given");
  check(S.withoutReturn(B + "?x=1&error=access_denied&error_code=signup_disabled&error_description=a#error=access_denied") === B + "?x=1", "the address is tidied afterwards, keeping what else was on it");
  check(S.withoutReturn(B + "#section") === B + "#section", "an ordinary address is left alone");
}

// The wiring.
{
  const cloud = read("lib/cloud.js"), panel = read("components/CloudPanel.jsx"), page = read("app/page.jsx");
  check(/signInWithOAuth\(\{ provider, options: \{ redirectTo: appUrl\(\) \} \}\)/.test(cloud), "the sign-in comes back to the app's own address");
  check(!/service_role/.test(cloud) && !/client_secret|GOCSPX/i.test(cloud + panel), "no secret of Google's or Apple's is in the app");
  check(/signin-providers/.test(panel) && /signInWithPassword/.test(panel) && /Forgot password\?/.test(panel), "email and password stay beside the two buttons");
  check(/data-testid="no-firm"/.test(panel) && /hidden-email-note/.test(panel) && /signin-different/.test(panel), "someone with no firm sees why, the Apple note and a way to use another account");
  check(/returnError\(window\.location\.href\)/.test(page) && /startMsg=\{signInProblem\}/.test(page), "the page shows why a sign-in came back without signing in");
  { const v = j(R + "/lib/version.js").APP_VERSION; check(v === require(R + "/package.json").version && v.localeCompare("1.2.8", undefined, { numeric: true }) >= 0, "version 1.2.8 or later, the same in lib/version.js and package.json"); }
}

console.log(`release128: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
