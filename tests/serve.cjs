// Serves the static build (out/) at /underwriting-calculator/ for work done by hand on the app: the picture pass
// (scripts/picture-pass.cjs) and a walk-through of a job (docs/TESTING.md). tests/run-e2e.cjs has its own copy for
// the browser suites. Usage: node tests/serve.cjs [port]   (build first: npm run build)
const http = require("http");
const fs = require("fs");
const path = require("path");
const BASE = "/underwriting-calculator";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".pdf": "application/pdf", ".txt": "text/plain", ".woff2": "font/woff2", ".md": "text/markdown" };
function serve(port = 8765, out = path.resolve(__dirname, "..", "out")) {
  if (!fs.existsSync(path.join(out, "index.html"))) throw new Error("No build in out/: run `npm run build` first.");
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (!p.startsWith(BASE)) { res.writeHead(404); return res.end(); }
    p = p.slice(BASE.length) || "/";
    let file = path.join(out, p);
    if (!file.startsWith(out)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file) && fs.existsSync(file + ".html")) file += ".html";
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}
module.exports = { serve, BASE };
if (require.main === module) serve(Number(process.argv[2] || 8765)).then(() => console.log(`Serving out/ at http://localhost:${process.argv[2] || 8765}${BASE}/`));
