// Fetches CME 3-Month SOFR December futures from Yahoo Finance for each hold year.
// Ticker format: SR3Z{2-digit year}.CME  (Dec contract = annual proxy rate)
// Implied rate = 100 - price
export async function fetchSofrCurve(holdPeriodYears) {
  const currentYear = new Date().getFullYear();

  // 1.1.34 (F9): a rate that came through a public relay site (the two
  // fallbacks below) is whatever that site returned. The caller says so.
  let viaRelay = false;
  async function fetchContract(year) {
    const yy = String(year).slice(-2);
    const ticker = `SR3Z${yy}.CME`;
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`;
    const proxies = [
      url,
      `https://corsproxy.io/?${encodeURIComponent(url)}`,
      `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`,
    ];
    for (const [pi, proxy] of proxies.entries()) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetch(proxy, { signal: ctrl.signal });
        clearTimeout(t);
        if (!res.ok) continue;
        let body = await res.json();
        // allorigins wraps payload in .contents
        if (body?.contents) body = JSON.parse(body.contents);
        const price = body?.chart?.result?.[0]?.meta?.regularMarketPrice;
        if (price != null && price > 80) { if (pi > 0) viaRelay = true; return +(100 - price).toFixed(4); }
      } catch (_) {}
    }
    return null;
  }

  const results = await Promise.all(
    Array.from({ length: holdPeriodYears }, (_, i) => fetchContract(currentYear + i))
  );
  results.viaRelay = viaRelay;
  return results; // array of rates (null if unavailable); .viaRelay: any came through a relay site
}

export const RELAY_NOTE = "These rates came through a public relay site, not from CME directly. Check them against another source before relying on them.";
