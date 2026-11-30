// 1.2.0: the user manual opens inside the app (components/Manual.jsx). This
// copies it into the site's files before each build ("prebuild" in
// package.json), so the app always shows the manual of its own version.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "..");
fs.mkdirSync(path.join(R, "public"), { recursive: true });
fs.copyFileSync(path.join(R, "docs", "USER_MANUAL.md"), path.join(R, "public", "USER_MANUAL.md"));
console.log("Copied docs/USER_MANUAL.md to public/USER_MANUAL.md");
