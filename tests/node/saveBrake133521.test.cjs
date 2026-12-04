// 1.3.3.5.2.1 (R17): the brake on saves that keep failing (lib/records.js). On 12/3-12/4 one open copy of the app
// sent a 460 KB save about 127 times a second for a day, each turned away as a conflict. Expected answers are worked
// here from the rule as written in the plan (after a failed save the next waits 1, 2, 4 ... up to 30 s; after 8 in a
// row turned away by the database, saving stops until the firm is opened again; a save that never reached the
// database waits but does not count towards the stop), not from the functions under test.
const R = require("path").resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const Q = j(R + "/lib/records.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };

(async () => {
  // A fake clock: sleeping moves it on.
  let t = 1_000_000;
  const now = () => t;
  const slept = [];
  const sleep = async (ms) => { slept.push(ms); t += ms; };
  const tryBefore = async () => { try { await Q.beforeSave(now, sleep); return null; } catch (e) { return e; } };

  // 1. The waits after 1-7 failed saves, by hand: 1, 2, 4, 8, 16, 30 (capped), 30 seconds.
  ok([1, 2, 3, 4, 5, 6, 7].map(Q.saveWaitMs).join() === "1000,2000,4000,8000,16000,30000,30000" && Q.saveWaitMs(0) === 0, "waits after 1-7 failed saves: 1, 2, 4, 8, 16, 30, 30 seconds; none after a save that went through");

  // 2. The runaway loop of 12/3: a caller that saves again the moment a save is turned away, for a simulated hour.
  Q.resetSaveBrake();
  let sent = 0, stopErr = null;
  const start = t, end = t + 3_600_000;
  slept.length = 0;
  while (t < end) {
    const e = await tryBefore();
    if (e) { stopErr = e; break; }
    sent += 1; t += 10; // the database answers in 10 ms
    Q.afterSave("refused", t);
  }
  // By hand: 8 saves go out, after waits of 0, 1, 2, 4, 8, 16, 30, 30 seconds (91 s of waiting, plus 8 x 10 ms),
  // and the 9th is stopped.
  ok(sent === 8, `the runaway loop reaches the database ${sent} times in an hour, not about 457,000 (expected 8)`);
  ok(slept.join() === "1000,2000,4000,8000,16000,30000,30000" && t - start === 91_080, `it waited 1, 2, 4, 8, 16, 30, 30 s and stopped ${(t - start) / 1000} s after the first save (expected 91.08)`);
  ok(stopErr?.stopped === true && stopErr.message === Q.SAVE_STOPPED, "the 9th save is stopped with the message for the save bar");
  ok(/still on this screen/.test(Q.SAVE_STOPPED) && /Open the firm again/.test(Q.SAVE_STOPPED), "the message says the changes are still on screen and how to carry on");

  // 3. Seven turned away do not stop it; a save that goes through clears the wait and the count.
  Q.resetSaveBrake();
  for (let i = 0; i < 7; i++) Q.afterSave("refused", t);
  slept.length = 0;
  ok(!(await tryBefore()) && slept.join() === "30000", `seven in a row turned away: not stopped; the next waits 30 s (waited ${slept.join()} ms)`);
  Q.afterSave("ok", t);
  slept.length = 0;
  ok(!(await tryBefore()) && slept.length === 0 && Q.saveBrakeState().refused === 0, "after a save that went through: no wait, and the count starts again");
  for (let i = 0; i < 7; i++) Q.afterSave("refused", t);
  ok(!Q.saveBrakeState().stopped, "seven more turned away after the one that went through: still not stopped (8 in a row are needed)");

  // 4. A save that never reached the database (no connection) waits but does not count towards the stop.
  Q.resetSaveBrake();
  for (let i = 0; i < 20; i++) Q.afterSave("unreached", t);
  slept.length = 0;
  const e4 = await tryBefore();
  ok(!e4 && slept.join() === "30000" && Q.saveBrakeState().refused === 0, "twenty saves with no connection: not stopped, the next waits 30 s");

  // 5. A conflict met by two people at once still saves: the first try is turned away, the retry goes through
  // after 1 s.
  Q.resetSaveBrake();
  Q.afterSave("refused", t);
  slept.length = 0;
  ok(!(await tryBefore()) && slept.join() === "1000", "one conflict: the retry waits 1 s and goes out");

  // 6. Opening the firm again starts saving again.
  for (let i = 0; i < 8; i++) Q.afterSave("refused", t);
  ok(Q.saveBrakeState().stopped, "eight in a row turned away: stopped");
  Q.resetSaveBrake();
  const s = Q.saveBrakeState();
  ok(!s.stopped && s.streak === 0 && s.refused === 0 && !(await tryBefore()), "opening the firm again (resetSaveBrake) clears the brake");

  // 7. The app clears the brake when it opens the firm (linkDb), and every save goes through the brake.
  const fs = require("fs");
  const page = fs.readFileSync(R + "/app/page.jsx", "utf8");
  const lib = fs.readFileSync(R + "/lib/records.js", "utf8");
  ok(/function linkDb[\s\S]{0,400}resetSaveBrake\(\)/.test(page), "the app clears the brake when it opens the firm");
  ok(/export async function saveRecords[\s\S]{0,600}await beforeSave\(\)[\s\S]{0,400}afterSave\(/.test(lib), "every save goes through the brake");
  ok((lib.match(/rpc\("save_records"/g) ?? []).length === 1 && !/rpc\("save_records"/.test(page), "save_records is called in one place only");

  // 8. The cause of 12/3-12/4: save_records refused a stale save with code 40001, which the API layer (PostgREST)
  // retries without end (as it does 40P01). No database script may refuse with either code; the refusal is PT409
  // (HTTP 409, answered once). The fix script the user ran is the one place 40001 is named, to replace it.
  const sqlDir = R + "/supabase";
  const retried = fs.readdirSync(sqlDir).filter((f) => f.endsWith(".sql")).filter((f) => /errcode\s*=\s*'(40001|40P01)'/i.test(fs.readFileSync(`${sqlDir}/${f}`, "utf8")));
  ok(retried.length === 0, `no database script refuses with a code the API layer retries (40001, 40P01)${retried.length ? ": " + retried.join(", ") : ""}`);
  const setup = fs.readFileSync(`${sqlDir}/setup.sql`, "utf8") + fs.readFileSync(`${sqlDir}/firm_records.sql`, "utf8");
  ok((setup.match(/raise exception 'conflict:[^;]*errcode = 'PT409'/g) ?? []).length >= 4, "a new firm's scripts refuse a stale save with PT409");
  const fix = fs.readFileSync(`${sqlDir}/release_1_3_3_5_2_1_conflict.sql`, "utf8");
  ok(/save_records\(uuid,jsonb,jsonb\)/.test(fix) && /save_workspace\(uuid,integer,jsonb,jsonb,text\)/.test(fix) && /replace\(d, 'errcode = ''40001''', 'errcode = ''PT409'''\)/.test(fix), "the live firm's fix script moves both save functions to PT409");
  // The app still knows a conflict by either code and by the message (a firm that has not run the script yet).
  ok(/error\.code === "PT409"/.test(lib) && /error\.code === "40001"/.test(lib) && /\/conflict:\/\.test\(error\.message\)/.test(lib), "the app reads PT409, 40001 and the message as a conflict");
  const mock = fs.readFileSync(R + "/tests/e2e/mockFirm.cjs", "utf8");
  ok(/code: "PT409", message: `conflict:/.test(mock) && !/code: "40001"/.test(mock), "the browser tests' database refuses with PT409, as the live one now does");

  if (fail) { console.log(`${fail} failed`); process.exit(1); }
  console.log("all passed");
})();
