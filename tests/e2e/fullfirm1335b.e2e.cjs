// 1.3.3.5 Playwright: the second half of the walk of the fully loaded sample firm (tests/e2e/fullfirm1335.e2e.cjs):
// the joint venture, the separate account and All portfolios. A file of its own so GitHub runs the halves on
// different machines.
process.env.FULLFIRM_PART = "2";
require("./fullfirm1335.e2e.cjs");
