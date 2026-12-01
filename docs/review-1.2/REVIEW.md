# End-to-end review of v1.2 (12/1/2026)

Asked for by the user on 12/1: "Let's get 1.2 wrapped up!"; "Start now"; and, on what it should weigh, "I want this review to give a lot of thought to UI, user experience, design consistency, etc. we have the data and functionality, but the app still looks and feel a little wonky at times."

It was done on version 1.2.24. The detailed reports are beside this file:

| File | What it holds |
|---|---|
| `1_pages_against_the_template.md` | Every tab (45, and Home) against the page template of 12/1, with the line of code behind each departure |
| `2_start_here_and_uploads.md` | Every place that sends a person to another tab to start or finish something, and all 40 upload controls |
| `3_text_headings_menu.md` | Counts of text colours, sizes and heading styles, and the menu's styles |
| `4_visual_review.md` | Each page judged from pictures at phone and desktop width, as a new user meets it |

## How it was done

- **The code** was read by three read-only passes (the first three files).
- **The pictures:** every tab was opened in a real browser at 390 and 1,440 pixels wide, signed in on the test copy of the sample portfolio, and photographed (92 pictures). Four read-only passes judged them (the fourth file). **A caution:** the test copy holds less than a working firm (an empty pipeline, no sales), so empty pages are over-represented in the pictures. The patterns below do not depend on that.
- **The database** was read on the live project, read only: every table's access rule, every file store, every function, and Supabase's own security advice.

## Verdict

The data and the functions are sound. The "wonky" feel comes from eight habits that repeat on nearly every page. Only one page of 46 (the Treasury placeholder, built to the template) follows the template in full.

## The eight causes, biggest first

1. **Phone tables.** Wide tables are squeezed onto the phone with "Swipe for N more columns", and the columns that matter are the hidden ones. The Rent Roll hides 28. Valuation, Portfolio Debt, Tenant Credit, Active Leasing and Insurance do the same.
2. **Questions before answers.** Forms, sliders and explanations come before the result (21 pages open without key figures; 20 mix setup with reading). Stress Testing shows no result in its first three phone screens. Distribution Analysis buries its answer. Operator Economics puts its summary last.
3. **No one page header.** Eight pages have no proper title. Titles differ from their tabs ("Asset Return" opened "Returns Analysis"). Descriptions run to five lines of small grey text. The asset picker sometimes sits above the title.
4. **Pale, small text.** The lightest grey was the most-used text colour in the app (1,431 uses in 90 files), more than the three allowed colours together. Small 12-point text outnumbered 14-point four to one. Headings came in 11, 27 and 19 different styles at their three levels.
5. **Buttons and toggles do not match.** Up to four button looks on one page, three toggle styles on the Closing Calendar, and disabled buttons in a pale blue that reads as broken, with no reason given. The 40 upload controls come in about eight looks; two follow the standard.
6. **Colour without meaning.** Red on a 45% IRR and on a "could not reach live rates" note; green as decoration and on buttons; blue on things that cannot be pressed.
7. **The asset chosen two or three ways** on one page (the picker, a second dropdown, a toggle), sometimes disagreeing.
8. **Dead ends.** Twenty-one places send a person to another tab to start or finish something (ten point to Documents). Several empty pages used a developer's words ("the repository under docs/…"). Four screens let a file be uploaded in place and then send the person to Documents to have it read.

## What to keep as the models

- **Asset Summary:** title, short description, six figures, and a Cards / Table switch. Its phone cards are the pattern for every list.
- **Cash Flow:** four headline figures, then the tables.
- **Benchmarking's header:** title, one line, a blue main button, outline exports.
- **Reports and Total Economics on a desktop:** one row of summary tiles, then the table, then the fine print.
- **Debt's rows:** a label, one line of explanation, the figure on the right.

## The database (live, read only)

- All 15 tables have their access rule on. None is open to everyone. An account that is not signed in can read and write nothing.
- The three file stores are private, and each rule is tied to membership of the firm.
- No function can be called without a sign-in.

| # | Finding | Weight | What to do |
|---|---|---|---|
| D1 | Any signed-in account could call `create_workspace()` directly and make an empty firm of its own, and so pass the sign-in screen. No other firm's data could be reached. New sign-ups are off, which limits it. | Medium | `supabase/release_1_2_25.sql`. **Run by the user on 12/1 and confirmed on the live project.** |
| D2 | Supabase's "leaked password protection" is off (it refuses passwords known from data breaches). | Low | A switch in Supabase, under Authentication. **Switched on by the user on 12/1 and confirmed.** |
| D3 | Supabase lists the tables as visible to signed-in accounts through GraphQL. The access rules still apply; the app does not use GraphQL. | Note | Could be switched off; no hurry |

## Where the reviewers and the user differ

Two things the pictures' reviewers questioned were asked for by the user, and stay: the Refinance planner right under the Portfolio Debt summary (12/1), and Treasury in the menu as a placeholder (12/1).

## The plan the user agreed (12/1: "Yes on the 3 step process.")

| Step | What | Releases |
|---|---|---|
| 1. The rules, everywhere | One text scale and darker greys; one heading scale; the menu in three levels; a switched-off look for disabled buttons; titles that match their tabs; plain words in empty states; one blue for main buttons. Then: one upload button, one toggle, the colour clean-up. | 1.2.25 (the first half; the user on the trial pictures: "Yes - looks good. Continue"), 1.2.26 |
| 2. Phone tables | Card views for every list, as on Asset Summary, starting with the Rent Roll; summary tiles two across | after step 1 |
| 3. Page order on the worst pages | The answer first, inputs after: Debt, Stress Testing, Distribution Analysis, the Underwriter, Leases, the Document Library, Market Data, Valuation, Operator Economics. One asset picker. A start button on every empty page. Upload here, finish here. | after step 2 |

## Also noted for later

- The menu: Home and the open area are both lit on a desktop; IC Memos and the Closing Calendar appear under two areas (by the user's choice, 11/30); count badges make some tabs wider.
- Number formats differ between pages ("2,302%" and "2302%").
- "9 assets" in the asset picker beside "12 assets" on Home (the picker leaves out assets with no portfolio; it should say so).
- The logo: where it shows today (top bar, sign-in screen, browser tab, report headers) and where it could go (Excel exports, the loading screen, empty pages, the phone's home-screen icon).
