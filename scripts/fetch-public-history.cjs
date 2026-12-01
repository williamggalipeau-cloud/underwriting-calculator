// 1.2.13: downloads the public history that scripts/build-public-history.cjs reads.
//
//   node scripts/fetch-public-history.cjs <folder> [yyyy-mm-dd]
//
// New York Fed: no key. Bureau of Labor Statistics: 25 requests a day from one address without a key,
// 500 with a free registration key (https://data.bls.gov/registrationEngine/). If the environment
// variable BLS_API_KEY is set it is sent with each request; it is never printed or written to a file.
// Requests go through curl, which follows the machine's proxy settings; the request body (and so the key)
// is passed on standard input, never on the command line.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const get = (url) => execFileSync("curl", ["-sS", "-m", "90", url], { encoding: "utf8", maxBuffer: 1 << 28 });
const post = (url, body) => execFileSync("curl", ["-sS", "-m", "90", "-X", "POST", "-H", "Content-Type: application/json", "-d", "@-", url], { input: JSON.stringify(body), encoding: "utf8", maxBuffer: 1 << 28 });
const dir = process.argv[2];
const today = process.argv[3] || new Date().toISOString().slice(0, 10);
if (!dir) { console.error("usage: node scripts/fetch-public-history.cjs <folder> [yyyy-mm-dd]"); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const BLS = ["PCU236221236221", "PCU9241269241265", "PCU561720561720", "PCU531312531312", "PCU22112222112242", "CUUR0000SA0", "PCU5311205311203"];
const key = process.env.BLS_API_KEY || "";
const year = Number(today.slice(0, 4));
(() => {
  let failed = 0;
  for (const [file, url] of [["effr.json", `https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=2000-07-03&endDate=${today}`], ["sofr.json", `https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2018-04-02&endDate=${today}`]]) {
    try { const t = get(url); if (!JSON.parse(t).refRates?.length) throw new Error("no rates in the answer"); fs.writeFileSync(path.join(dir, file), t); console.log(`${file}: ${JSON.parse(t).refRates.length} days`); }
    catch (e) { failed++; console.log(`${file}: not fetched (${e.message})`); }
  }
  // With a key a request may cover 20 years; without one, 10.
  const step = key ? 20 : 10;
  for (let from = 1995; from <= year; from += step) {
    const to = Math.min(year, from + step - 1), file = `bls_${from}_${to}.json`;
    try {
      const d = JSON.parse(post("https://api.bls.gov/publicAPI/v2/timeseries/data/", { seriesid: BLS, startyear: String(from), endyear: String(to), ...(key ? { registrationkey: key } : {}) }));
      if (d.status !== "REQUEST_SUCCEEDED") throw new Error(`${d.status}: ${(d.message ?? []).join(" ").slice(0, 160)}`);
      fs.writeFileSync(path.join(dir, file), JSON.stringify(d));
      console.log(`${file}: ${d.Results.series.map((s) => s.data.length).join(", ")} figures`);
    } catch (e) { failed++; console.log(`${file}: not fetched (${e.message})`); }
  }
  console.log(key ? "A registration key was used." : "No BLS_API_KEY set: the unkeyed allowance applies.");
  process.exit(failed ? 1 : 0);
})();
