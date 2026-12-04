# How Baywise is tested

Written with 1.3.3.5, the testing overhaul (the user, 12/4: "The whole point of the end-to-end test is to identify
the user facing gaps."). Before it, most checks compared the app with itself, on a cut-down sample firm. This page
says what is checked now, by what, and what Claude does by hand before every release.

## 1. What GitHub runs on every pull request

| Check | Where | What it uses as the yardstick |
|---|---|---|
| Lint | `npm run lint` | the code's own rules |
| Node suites | `npm test` (`tests/node`) | mostly the app's own functions; the tie-out tests compare one screen's figure with another's |
| **Figures worked a second time** (1.3.3.5) | `tests/node/independent1335.test.cjs` | NOT the app: NOI, the loan payment, DSCR, debt yield, sale value, equity, the cash flows and the IRR are worked in the test from the manual's formulas, pinned to figures worked by hand |
| **Direction** (1.3.3.5) | the same file | a worse input (price, exit cap, vacancy, rent, credit loss, fees, the loan rate) must give a worse return on the nine sample assets |
| **The bug hunt's proofs** (1.3.3.5) | `tests/node/bughunt1335.test.cjs` | sixteen small proofs from the bug hunt, each with the figure expected from the manual or plain arithmetic: the fixed ones must pass; the open ones are named with their release and must still fail, so the list cannot go stale |
| Regression | `npm run test:regression` | last release's model figures |
| Browser suites | `npm run test:e2e` (`tests/e2e`), eight machines | each feature's own behaviour, on a fixture firm |
| Consistency walk | `tests/e2e/consistency132.e2e.cjs` | the rules every page shares (heading, footer, cards on a phone, the phone rule) |
| **The firm a person sees** (1.3.3.5) | `tests/e2e/fullfirm1335.e2e.cjs` and `fullfirm1335b` | the sample load is left to run; every page is opened on each of the three sample portfolios, phone and computer, and every one-asset page on every asset: no NaN / undefined / null / Invalid Date, no internal record name, nothing wider than the screen, no empty page, no error |
| **An awkward firm** (1.3.3.5) | `tests/e2e/awkward1335.e2e.cjs` | a firm made of hard cases (an all-cash asset, a loss, very long names, an asset with almost nothing typed in, one not bought yet, one sold, a portfolio with one asset and one with none), every page, every asset |
| **Every control does something** (1.3.3.5) | `tests/e2e/controls1335.e2e.cjs` | every list, slider, tick box, tab and fold on every page is used and the page must change |

`tests/e2e/fullFirm.cjs` opens the fully loaded sample firm for any suite (`FF.open`, `FF.goto`, `FF.scanPage`).
A new page is covered by the last three with no new code, because they read the page list from `lib/tabs.js`.

## 2. What Claude does by hand before asking for the OK to merge

A release is not offered for merging until each of these is done and its result is in the pull request.

1. **Job walk-throughs.** Independent reviewer agents that have only the user manual (not the code) do each job
   of the functions the release touches, in the browser, on the fully loaded sample firm, on a computer, then read
   each page on a phone. They report what they could not do, what did nothing, any figure that does not agree with
   their own arithmetic, and anything that reads wrong. A release that touches figures gets every function walked.
   How to drive the app: `node tests/serve.cjs` serves the build; `tests/e2e/fullFirm.cjs` opens the firm.
2. **The picture pass.** `scripts/picture-pass.cjs take` pictures every page, phone and computer, for this build
   and for the release before; `compare` lists the pages that changed. Claude looks at every changed page and at
   every page the release meant to change.
3. **An independent review of the tests** (the pr-review-toolkit test analyzer and silent-failure hunter) on the
   change, asking whether the new tests could fail.
4. **The bug hunt** (QA Bug Hunter) on the calculation files the release touches.
5. **The open list** (`docs/OPEN_LIST.md`) is shown to the user with the release: what was found and fixed,
   what was found and left, with the release that will close it. Nothing is parked "for the end-to-end review".

## 3. Rules for a new test

- A figure is checked against something that is not the function that made it: a hand-worked number, a second
  method, a sum of its parts, or the direction it must move.
- A page is checked on the fully loaded sample firm, not the fixture, unless the test needs a firm of its own.
- A check that cannot fail is not a check: each new one is seen to fail once (the defect put back, or the
  expected figure changed) before it is trusted.
- A "known differences" list in a test only ever gets shorter, and each entry names the release that closes it.
