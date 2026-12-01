I measured 101 files in `components/*.jsx` plus `app/page.jsx`, using grep counts and a sample of 40 grey-400/500 lines. Nothing was changed. The short answer: grey-500 is the main reading colour in the app, not a secondary one.

## 1. Text colour counts

| Class | Occurrences | Files |
|---|---|---|
| text-gray-400 | 13 | 10 |
| **text-gray-500** | **1,431** | **90** |
| text-gray-600 | 383 | 78 |
| text-gray-700 | 386 | 79 |
| text-gray-800 | 103 | 45 |
| text-gray-900 | 322 | 80 |

There are 1,444 uses of grey lighter than the template allows. That is more than the three allowed colours (600/700/900) put together, which come to 1,091. The extra grey-800 (103 uses) is a fourth colour the template doesn't allow.

The 15 files with the most grey-400 + grey-500:

| File | Count | File | Count |
|---|---|---|---|
| DealInputs | 72 | Documents | 39 |
| FundAnalysis | 67 | FundDebt | 37 |
| FundTermsEditor | 58 | Dispositions | 35 |
| Leases | 51 | SellHold | 34 |
| StressTest | 50 | ValueByMethod | 33 |
| RiskReport | 41 | Valuations | 32 |
| AssetSummary | 40 | FundSummary | 32 |
| | | QuickUnderwrite | 30 |

The most common class strings are `text-xs text-gray-500` (372), bare `text-gray-500` (271) and `bg-gray-50 text-gray-500` (52, mostly table headers).

## 2. What grey-400/500 is used for (40 sampled)

- **Table headers and dimmed table rows:** about 25%. About 160 lines have grey-500 on a `thead` or `th`.
- **Helper notes and descriptions:** about 20%. Right after page titles, `<p className="text-xs text-gray-500">` appears 24 times, so most page descriptions are grey-500 at 12px.
- **Field and KPI labels** (`dt`, small labels): about 18%.
- **Secondary values and details** (underwritten figures, uploader names, quoted clauses): about 15%.
- **Empty and loading states:** about 15%.
- **Inactive buttons and delete icons:** about 7%.
- Placeholders and disabled text are rare.

Five examples of text a person has to read, in grey-500:
- `components/FundDebt.jsx:110`: explains DSCR, break-even occupancy and debt yield, in 12px grey-500.
- `components/UnderwritingBar.jsx:29`: "This underwriting is not in a portfolio yet. Choose one…"
- `components/UwVsActual.jsx:123`: the underwritten figure itself, in grey-500.
- `components/DealInputs.jsx:413`: the "LP %" column header in grey-500.
- `components/AssetFacts.jsx:14`: the shared label style `lab = "text-xs font-medium text-gray-500"`.

## 3. Headings

Counts: 54 `h2`, 117 `h3`, 39 `h4`. Each level uses many different class strings: 11 for `h2`, 27 for `h3` and 19 for `h4`.

| Level | Top class strings (count) |
|---|---|
| **h2** | `text-[22px] leading-7 font-semibold` (25); the same + `text-gray-900` (8); `text-base font-semibold text-gray-900` (7); flex + 22px (7); then one each: `text-sm font-semibold text-gray-500`, `text-sm font-bold text-gray-800`, `text-base … mr-2`, `scroll-mt-16 text-base…`, `… text-ink` |
| **h3** | `text-sm font-semibold text-gray-900` (22); `text-sm font-semibold` (20); `…text-gray-800` (17); `…text-gray-700` (10); `mb-2 text-sm font-semibold text-gray-800` (6); `…gray-900 mb-2` (4); `text-base font-semibold text-gray-900` (4); `text-base font-semibold` (3); `text-base font-bold text-gray-900` (3); `mb-0.5 text-sm font-semibold` (3); `…text-xs font-semibold text-gray-700` (3); `text-sm font-semibold text-gray-700 mb-3` (2) |
| **h4** | `mb-1 text-xs font-semibold text-gray-500` (8); `text-sm font-semibold text-gray-900` (4); `…gray-800` (4); `mb-2 text-xs font-semibold text-gray-700` (4); `text-xs font-semibold text-gray-700` (3); `mb-1 font-semibold text-gray-800` (2, no size); `font-semibold text-gray-700` (2, no size); then single uses in gray-800, 600 and 500 |

- Card headings are mostly `h3` at `text-sm` (14px), not the agreed `text-base` (16px). They come in four colours: 700, 800, 900, or none set.
- `h4` is the same size as body text or smaller, and is grey-500 in 9 cases.
- Only 8 elements in the whole app are uppercase, so the agreed "12px bold capitals" label style barely exists.
- About 104 `<p … font-semibold>` elements exist. From a sample, roughly 40 to 50 of them are acting as card or section titles (for example `text-sm font-semibold` ×16, `text-xs font-semibold text-gray-600 mb-2` ×7).

## 4. Font sizes

| Class | Count |
|---|---|
| text-xs (12px) | 1,903 |
| text-sm (14px) | 450 |
| text-base (16px) | 38 |
| text-lg / text-xl / text-2xl | 19 / 12 / 5 |
| text-[22px] | 41 |
| text-[13px] | 9 |
| text-[11px] | 6 |
| text-[10px] | 3 |
| text-[12px] | 2 |
| text-[28px], text-[15px] | 1 each |

12px text outnumbers 14px about 4 to 1. In these pages, `text-xs` outnumbers `text-sm`/`text-base`/13px by at least 3 to 1, so their body text is mostly 12px: FundAnalysis (93 vs 21), RiskReport (62/8), Dispositions (56/7), Documents (50/3), Leases (50/4), UnitRoll (45/12), Home (43/6), Valuations (38/3), FundDebt (37/3), LoanSetup (34/3), AssetSummary, SellHold, SalesComps, Leasing, GpPartners, LeaseHistory, BusinessPlan.

## 5. Colour used outside its allowed meaning

| Class | Occurrences / files |
|---|---|
| text-blue-* | 258 / 68 |
| bg-blue-50 | 142 / 63 |
| text-emerald-* | 185 / 55 |
| border-emerald-* | 59 / 26 |
| text-amber-* | 189 / 62 |
| bg-amber-50 | 102 / 50 |
| violet (text / bg) | 24 / 25 |
| indigo | 11 |
| sky | 14 |

About 31 lines use `text-blue-800/900` on things that are not links or buttons, mostly info banners. Emerald buttons appear on at least 8 lines with `border-emerald-300`, plus 2 solid emerald buttons.

Examples:
- `components/AssetFacts.jsx:144`: `bg-blue-50 … text-blue-900` status banner
- `components/AssetFacts.jsx:71`: the same pattern
- `components/ChangeLog.jsx:110`: "Your name" label in `text-blue-900`
- `components/CloudPanel.jsx:242`: "Save now" button with an emerald border
- `components/Documents.jsx:150`: solid emerald "Apply" button
- `components/Leases.jsx:494`: solid emerald "Apply" button
- `components/Dispositions.jsx:197`: violet tag on offers
- `components/AssetFacts.jsx:145`: amber flag list with `text-amber-900`

## 6. The menu (`app/page.jsx` lines 2334–2412)

| Item | Desktop (sm:) | Phone (max-sm:) |
|---|---|---|
| (a) Functional area button (`NAV_BTN`) | 13px, medium; `text-slate-300`, or white when open (`NAV_ON`: `bg-white/15`), on the dark bar | 13px, medium, `text-gray-900` on white; open: `bg-primary-soft text-primary` |
| (b) Group label (`tab-subgroup`, line 2408) | `text-xs font-medium text-gray-500`, with a left border | the same, 12px grey-500 |
| (c) Tab button (line 2412) | `text-[13px] font-medium text-gray-600` | the same, 40px tall |
| (d) Active tab | `bg-primary text-white`, 13px medium | the same |

How much they differ: very little.
- Areas, tabs and the active tab are all 13px and the same medium weight. Only colour tells them apart.
- The group label that organises the tabs is the only thing that is different, and it is smaller (12px) and paler (grey-500) than the tabs it heads. It reads as fine print, not as a heading.
- Tabs at grey-600 are only one shade darker than the group labels.
- On a phone, an area button (gray-900 on white) looks almost the same as a tab, so the levels run together. That matches the owner's "the font just blends it all."