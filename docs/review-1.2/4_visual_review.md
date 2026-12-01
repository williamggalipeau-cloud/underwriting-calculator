## Baywise visual review: pages 00–11 (phone and desktop)

### 00 Home
**First impression:** You see five figure tiles, so it reads clearly as a dashboard. Then the page turns into a stack of grey "nothing here" cards.
- **Phone, Actions Needed row:** this row is jumbled. "9 assets", the grey "Appraisal" box, the description, "Unassigned" and a red "Past Due" dropdown are scattered over two columns, and the red dropdown looks like an error message. On desktop the same row sits neatly in a table.
- **Phone, figure tiles:** "Occupancy" sits alone on its last row.
- **"How this works":** the link appears three times, and three of the four cards are explanation paragraphs with no data.
- **Whole page:** everything is inside one big white card, so every section is a card inside a card.

**Severity:** MEDIUM. The phone is worse.

### 01 Pipeline
**First impression:** A five-line paragraph sits over a tower of zero tiles. On the phone you scroll past six "0 · $0" cards before reaching anything.
- **Too many blue buttons:** "Add deal" and "Save dated version" are both solid blue, and "Upload" is light blue. It is unclear which one is the main action.
- **Order:** the import controls (CoStar dropdown, Upload, Template) come before "Add deal", and on the phone the buttons wrap unevenly onto two rows.
- **Filters on an empty list:** four filter dropdowns sit above a list that has nothing in it.
- **Pipeline report card:** this card belongs further down, but its blue button competes with the main action.

**Severity:** MEDIUM–HIGH.

### 02 Underwriter
**First impression:** There is no page title, and a yellow warning box is the loudest thing on the screen.
- **Warning box:** it talks about Airport Flex Park (an owned asset) on a page about pipeline deals, which reads like a mistake.
- **Dead end:** a dropdown says "No Pipeline deals yet", and there is no button to add one, only text telling you to go elsewhere.
- **Desktop:** the page uses about 15% of the screen; the rest is blank.

**Severity:** HIGH.

### 03 Portfolio Impact
**First impression:** The title has a tidy "Scenario — not actual" tag, but the description is three sentences with an odd line gap.
- **Unlabelled dropdowns:** the two dropdowns ("Model Fund I", "vs. owned + other…") have no labels.
- **Pale text:** the "Candidates (…)" heading uses grey text in brackets.
- **Dead-end empty cards:** both cards are empty and offer no button.

**Severity:** MEDIUM.

### 04 Comps
**First impression:** The asset picker sits above the title, and then two big headings ("Comps", "Sales Comps") are stacked.
- **Heading order:** two headings of the same size compete, with the tab switch squeezed between them.
- **Asset count mismatch:** the picker block says "9 assets · 3 saved snapshots" while Home says 12 assets.
- **Phone button style:** the "Edit inputs" button is light-blue filled here but outlined on desktop.
- **Done well:** the empty state is good, centred with an "example comps" link. Keep it.

**Severity:** MEDIUM.

### 05 IC Memos
**First impression:** The only button is pale blue and disabled, so it looks broken.
- **Repeated heading:** "IC Memos" and "IC memos" appear as two headings with near-identical descriptions.
- **Nested boxes:** the deal picker is a grey box inside the white card.
- **Desktop:** the "No deals on the Pipeline yet" text sits lower than the button beside it.

**Severity:** MEDIUM–HIGH.

### 06 Acquisition Documents
**First impression:** You meet an upload form and three filter dropdowns before any documents.
- **Two "Document" dropdowns:** one is for upload, one is a filter, and they are easy to confuse.
- **Phone filters:** each filter has a label beside it and its own row, unlike the stacked labels just above.
- **Repeated section:** the IC memos section from page 05 appears again at the bottom.
- **Description:** it mentions "Claude", "store" and read-only rules, which is developer-ish wording.

**Severity:** MEDIUM.

### 07 Closing Calendar
**First impression:** A good summary line ("0 deals · 0 purchases…"). Then a disabled pale-blue "Add event" button and a long grey paragraph.
- **Three toggle styles:** the rows of toggles each look different: outlined pills, a dark navy pill, and a blue/grey segmented switch.
- **Different default view:** phone opens in "List" and desktop in "Month".
- **Pale text:** the paragraph is small light-grey fine print placed above the content.

**Severity:** MEDIUM.

### 08 Asset Summary
**First impression:** This is the strongest page. The six figures read clearly, and on the phone the "Cards" view is clean.
- **Asset names:** some are blue links and some are black (Eastside, Northgate, Riverside), which looks broken.
- **Desktop table:** it is cut off at the right ("Vacanc…"), while five columns (Property manager, Clear height and others) contain only dashes.
- **"Details":** it looks like a grey tag, not a button.
- **"Asset" group heading:** it floats in the middle of the header row.

**Severity:** LOW–MEDIUM.

### 09 Asset Business Plan
**First impression:** There is a clear single blue button, but the title only appears after the asset picker, the tabs and a dashed note.
- **Dashed boxes:** the "Market check" note and the empty state are both dashed, so they look like file drop zones.
- **Phone title:** the long title wraps onto two lines at a large size.
- **Desktop:** most of the screen is empty space.

**Severity:** MEDIUM.

### 10 Rent Roll
**First impression:** Nine figure tiles, then a table that on the phone shows only Unit and a cut-off Tenant, with "Swipe for 28 more columns".
- **Phone table:** this is the biggest problem in the app. You can't read a rent roll by swiping sideways.
- **Desktop table:**
  - The SF numbers are far from their header.
  - Long text is cut off.
  - A NNN/MG/Gross switch is repeated on every row.
  - The table runs off the right edge.
- **Figure tiles:** they have uneven widths, and two sit alone on the last phone row.
- **Title and sections:** the "Rent Roll" title is smaller than other pages' titles. The fold-out sections (▶) and the "Rent delinquency" card use a third heading style.

**Severity:** HIGH on the phone.

### 11 Leases
**First impression:** An upload form dominates the page before any lease list.
- **Two tab styles stacked:** a segmented switch, then underlined tabs. On the phone "SNDAs" wraps onto its own line.
- **Unit list box:** the multi-select list is cut mid-row ("005 · Blue Mesa…").
- **Empty state:** it points users to "the repository under docs/sample-leases", which is developer language.
- **Upload button:** it is disabled and pale blue.

**Severity:** HIGH.

### Phone menu
The menu is well grouped. The "12 units" badge on Rent Roll is odd, and the smaller group labels (Overview, Leasing, Financials) are close to the row text in weight.

## (a) Five patterns that cause the "wonky" feeling
1. **Too much on screen before any content on the phone.** The header, Ask bar and portfolio row take about 185px, and on asset pages the picker block ("Find…", "Edit inputs", "9 assets · 3 saved snapshots") then comes before the title. The phone also has no row of section tabs. Examples: 04, 10.
2. **No consistent page title.** Some pages have none, some have it below the picker, and sizes and repeats vary. Examples: 02, 10 (small title), 04 (two titles).
3. **Grey explanation paragraphs instead of short purpose lines, and empty states that are dead ends.** Examples: 01, 07.
4. **Buttons and toggles don't match.** There are pale disabled blue buttons, several blue buttons on one page, filled and outlined versions of the same button, and three toggle styles. Examples: 05, 07.
5. **Boxes inside boxes and dashed borders everywhere.** The outer card holds grey panels, which hold dashed boxes. Examples: 06, 09.

## (b) Pages that most need redesign
- **Rent Roll (10):** this is the core daily page and it can't be read on an iPhone. It needs unit cards on the phone, like the Asset Summary cards, and a trimmed desktop table.
- **Leases (11):** the upload form comes before the content, the tabs are stacked in two styles, and the empty state uses developer wording.
- **Underwriter (02):** it has no title, a misleading warning and a dead-end empty state.

## (c) Keep as the model
- **Asset Summary (08):** a title with a short description, an export button, six summary figures, and a Cards/Table switch. The phone cards are the template for every list.
- **Comps (04):** the centred empty state with a "load example" link.
- **Closing Calendar (07):** the one-line summary of counts under the title.
- **Phone menu:** its grouped sections.
---

# Visual review of pages 12–23 (Tenant Credit through Service Contracts)

I looked at all 29 screenshots for pages 12–23: every phone image, including the second-half ones, and every desktop image.

**12 Tenant Credit.** The eye goes to a long table of tenant names, each wrapped over 3–4 lines on the phone. The purpose is clear.
- The asset is chosen twice: the Asset dropdown at the top, then a blue "Airport Flex Park / All assets" toggle right under the title.
- On the phone the three filter buttons ("Needs attention 11", "Review due…", "All tenants 11") stack as uneven, odd-width boxes.
- Phone table: the Status and "Add record" columns sit behind an 8-column sideways swipe. The only action on the page can't be seen.
- No summary figures. 11 orange "None on file" and 11 grey "Missing" badges say the same thing on every row.

Severity: MEDIUM. The phone is clearly worse.

**13 Active Leasing.** The eye lands on red day counts, then a dense paragraph. Nothing tells you what to do first.
- Contradiction at the top: Asset says "All", the subtitle says "…for Airport Flex Park", and the toggle shows "All assets" as selected.
- The "Available Units" explanation is a 6-line block of small text placed before the table.
- Phone table: Prospects, Best prospect and "Open asset" are behind an 8-column swipe, and the total row is cut off ("30…").
- The pipeline stage chips look like pressable buttons in six colours, all showing 0. The empty state below them offers no next step.

Severity: MEDIUM-HIGH.

**14 Valuation.** The page opens well: a title with a "Fund" pill and a blue "Import valuations" button. Then it turns into scheduling detail.
- No summary of total fair value or NAV. The appraisal-schedule box comes first, with five grey asset chips that look pressable.
- Phone: the main table shows 2½ columns ("DCF (R…" is cut) and hides "11 more columns"; each asset name wraps over 5 lines.
- On desktop the table is dense: 14 columns, lots of "$0 (0.0%)", "n/m" and "0.00x", and red TVPI values that read like errors.
- The "Value by method" section has a second asset dropdown and stacks boxes inside boxes inside the outer card.

Severity: HIGH on phone, MEDIUM on desktop.

**15 Debt.** The first thing you see is a red error, "Couldn't reach the NY Fed API", above the title.
- The error banner goes above the asset picker and the page title. It looks like the page is broken. It should be a small note further down.
- The title is reversed: "Airport Flex Park" is big and "Debt" is a grey subtitle. A "Sized by LTV" pill floats on the right.
- The three loan-setup buttons are full-width white outlined boxes. They don't look pressable and there's no primary.
- DSCR/LTV appear as big green tiles, then again in the list with "Strong/Standard" pills, then again in the constraints table. The rate-cap form makes the page long.

Severity: HIGH, mostly because of the error banner.

**16 Cash Flow.** The four headline tiles (49.0% IRR and so on) come first. This is the right order.
- The "Cash Flow Analysis" title is visibly smaller than the titles on neighbouring pages.
- The chart is tiny on the phone, with unreadable axis labels. On desktop it is enormous, with 20px axis labels, and takes up the whole screen.
- Phone: the cash-flow statement shows one year ("Year 0", mostly dashes) and needs a 5-column swipe. The coverage table cuts "DSCR" in half.
- The tiles have pale grey labels and sub-text.

Severity: MEDIUM. A good model apart from the chart.

**17 Asset Return.** The eye lands on a wall of big green numbers.
- The tab is called "Asset Return" but the title says "Returns Analysis". There's no one-line purpose, and a second asset dropdown sits next to the title.
- Green is used as decoration: some tiles are green and others grey for no visible reason. DSCR sits alone, leaving an empty slot in the 2-column grid on both phone and desktop.
- On desktop the tiles stretch to 660px wide, each holding one small number. That is a lot of wasted space.
- The page is very long on the phone, with two separate tile sets and then 15 more rows. "GP ROE 1,334.7%" sits there unexplained.

Severity: MEDIUM.

**18 Return Sensitivity.** The heat map draws the eye, and the desktop version is clear.
- On the phone only one value column ($52.45) is visible. The base case, which has a blue outline, is off-screen, so the colours make no sense.
- Red and dark orange cells show a 45% IRR. Red should mean a loss, but here it means "a bit lower".
- The tab says "Return Sensitivity" but the title says "Sensitivity", and there's no line saying what the page is for.
- Desktop: everything below the grid is empty.

Severity: MEDIUM. The phone version is HIGH.

**19 Rent Delinquency.** There's nothing to look at except an instruction box.
- The empty-state text points users to "docs/sample-yardi" in "the repository". That is developer wording.
- There's no asset bar here, even though every sibling page has one. It feels like a different app.
- The helper text is a run-on line in small grey type.
- Desktop: about 70% of the screen is blank.

Severity: MEDIUM. It's a dead end.

**20 Property Taxes.** Three identical empty sections.
- "Upload PDF", "Add entry" and "Export…" are all the same white button. There's no blue primary.
- "Upload PDF" sits on its own line, apart from "Add entry". The two belong together.
- The summary is a grey text strip ("billed $0 · paid $0…"), not key figures.
- On the phone the tax-year box and the toggle crowd one row.

Severity: MEDIUM.

**21 Insurance.** It starts with the same template, then a yellow warning and a wide form-table.
- The desktop table has 22 date pickers and note fields, all empty. It looks like a spreadsheet.
- Phone: the useful columns are behind a 7-column swipe. "No lease requirements on file" is repeated on every row.
- There are two different "Export Excel" buttons, and the section headings come in two styles: "Property insurance · grey caption" and "Policies (0)".
- "Insurance certificates" is a collapsed row hidden at the very bottom.

Severity: MEDIUM-HIGH.

**22 Property Condition.** Same template, plus a box with a long heading.
- The heading "Construction (Yardi Construction Manager) and TI spend by unit" is too long and includes a vendor name.
- That box has its own "Export Excel", the second on the page.
- The page is mostly grey fine print, and the blank desktop space is wasted again.

Severity: LOW-MEDIUM.

**23 Service Contracts.** Clean and short, but there's nothing on it.
- The empty "None yet." box has no guidance and no blue call to action.
- The phone has the same wrapped Export Excel row as pages 20–22.

Severity: LOW.

## (a) Five repeated patterns that cause the "wonky" feeling

1. **Asset chosen two or three ways at once.** The top dropdown is joined by a second dropdown or a toggle, and they sometimes disagree. Examples: 13 Active Leasing, 17 Asset Return. Also seen on 12 and 20–23.
2. **Phone tables that hide the important columns behind "Swipe for N more columns".** Status, actions and base-case values end up off-screen. Examples: 14 Valuation, 18 Return Sensitivity. Also 12, 13 and 21.
3. **No real summary first.** Pages lead with explanations, schedules or a grey text strip instead of 3–4 key figures. Examples: 14 Valuation, 20 Property Taxes.
4. **Buttons that all look the same, with no primary.** "Export PDF", "Add entry" and "Upload PDF" are identical white buttons, and "Upload PDF" is orphaned on its own line. Examples: 15 Debt, 21 Insurance.
5. **Colour that doesn't follow the rules.** Red is used for "API unreachable", for a 45% IRR and for 0.96x TVPI. Green is decoration. Blue is used for selected toggles and pills that aren't actions. Examples: 15 Debt, 17 Asset Return. Also 18.

Two more, less severe: tab names don't match page titles ("Asset Return" vs "Returns Analysis", "Return Sensitivity" vs "Sensitivity"), and the empty-state boxes are dead ends.

## (b) Three pages most in need of redesign

1. **14 Valuation.** There's no headline value. Schedule chips come first, and on the phone the main table is unusable.
2. **15 Debt.** An error banner sits above the title, the title is reversed, the buttons don't look pressable, and the same ratios appear three times.
3. **21 Insurance.** It's a form-heavy page with a 22-picker table and two heading styles. The phone version is mostly swipe.

## (c) What to keep as the model

- **16 Cash Flow's** layout: four headline tiles, then side-by-side "Uses / Sources" tables with a bold total row. Fix only the chart size and the title size.
- **18 Sensitivity on desktop**: a clear grid, an outlined base case and an inline legend.
- **15 Debt's** row style of "label + one-line explanation + number on the right". It is easy to read on the phone.
- The **12 Tenant Credit desktop** table: one aligned row per tenant with a small blue "Add record" action at the end.
- The page-top pattern on **20–23** (title, a one-line purpose, actions on the right) is the right skeleton. It just needs one blue primary button and real summary figures.
---

# Baywise visual review: pages 24–34 (Portfolio Management and Dispositions)

## 24 · Portfolio Summary
**First impression:** On the phone the eye lands on a big title that wraps oddly. The first card is "Key dates", and it starts with an empty date box. The page doesn't say what it's for, and the top shows no headline figures.
- **Top:** "· Model Fund I" breaks across lines, leaving a lone "I" under the title. There's no one-line purpose sentence and no summary row. "Capital" figures such as called and dry powder are the real headline but sit second.
- **Office and industrial mix:** Every row reads 100.0% / 0.0%. On the phone the table is cut off mid-word ("Industria") and you have to swipe for 6 more columns of zeros. It's wasted space.
- **Key terms:** The labels are light grey. "Key person" and "GP removal" are empty input boxes with cut-off hint text ("From the LPA, if it"), so they look like unfinished data.
- **Lower page:** There are three button looks: grey outline, light-blue fill ("Upload PDF") and solid blue ("Freeze the original plan"). "Plan vs. actual" puts a card inside a card, and four empty target boxes come before any result.
- **Severity: MEDIUM-HIGH.** The phone is clearly worse.

## 25 · Portfolio Return (Fund NAV)
**First impression:** The NAV tiles are clear and readable. But the page has no real title: tabs come first, then a small heading.
- **Top:** "Fund NAV and interim returns" is much smaller than other page titles. "Model Fund I" wraps again with a lone "I". The "Cash flows" tab is jammed against the card edge.
- **Gross card:** TVPI 0.96x is in red, which reads as a loss alarm for a fund only two quarters old.
- **Quarter table:** On the phone it shows 4 columns plus "Swipe for 10 more columns". The menu badge says "12 assets" while the page says 9.
- **Desktop:** The "Net LP" card is mostly empty space.
- **Severity: MEDIUM.**

## 26 · Portfolio Debt
**First impression:** The desktop is a solid dashboard. The phone opens with six full-width tiles, each holding one number, which fill the first screen.
- **Rate exposure and caps (phone):** The columns run together ("$4.68M5.91%"), dates wrap onto two lines, and some asset names are red. It looks broken.
- **Loans table (phone):** Asset and lender names wrap onto three lines, maturity is cut off, and you swipe for 8 more columns. It's followed by a 10-line grey paragraph.
- **Refinance planner:** This form sits above the loan list, so a tool comes before the facts. "Min debt yield" is an empty box on its own row.
- **Recourse:** Four grey tiles, then another cut-off table, with "not entered" repeated.
- **Severity: HIGH on phone, LOW on desktop.**

## 27 · Distribution Analysis
**First impression:** The page is a wall of input boxes and nine orange "projected, no balance entered" tags. The answer ($951,912) only appears about 1.5 screens down.
- **Header:** Two subtitle lines say nearly the same thing, and the second has an odd line gap. "Upload Yardi cash" is light blue while the exports are grey outline, so it's unclear which is the main action.
- **Asset table (phone):** Nine identical orange warnings look like errors. The input column takes the width and 4 columns are hidden.
- **Distributable cash card:** "To LPs $0" and "Held by the waterfall" in orange, plus a yellow warning, make the main result read as a failure. Yet a big blue "Save proposal" invites saving it.
- **History table (phone):** Shows only quarter names with blank space where the numbers are swiped off, so it looks empty.
- **Severity: HIGH.**

## 28 · Stress Testing
**First impression:** You get lots of controls and explanation, and no results anywhere in the first 3,000px on the phone.
- **Top:** The title is smaller than on other pages. There are two description lines, and "How this works" appears three times on the page. The subtitle says "base values shown in grey", which works against the colour rule.
- **Risk factor adjustments:** "Reset" and "Reset all" are pale greyed-out boxes stacked awkwardly on the phone. Every slider says "Not moved" with a grey "Base" pill, which is repetitive. On desktop the sliders stretch across 900px and the value box sits far from its label.
- **How unusual is this stress:** It's mostly paragraphs, then a table you can edit and a table you have to swipe. It reads like documentation.
- **Missing:** There's no "returns now vs base" summary at the top to react to.
- **Severity: HIGH.**

## 29 · Benchmarking
**First impression:** The header is clean: title, purpose line, a blue "Upload benchmark" button and secondary exports. The body is mostly "not uploaded" and "not enough history".
- **Licence banner:** The yellow box sits above all content and pushes it down. It belongs at the bottom as fine print.
- **Chart (phone):** It's tiny, with unreadable axis labels, and shows a single line.
- **Tables (phone):** Grey "not uploaded" text is cut off, and the asset table shows "first quar… co…" truncated.
- **Desktop:** There's a blank area under the TWR table, next to the chart.
- **Severity: MEDIUM.**

## 30 · Disposition Candidates
**First impression:** A clear title and an empty dashed box.
- The empty state is a dead end, with no link to business plans or Sell/Hold.
- The grey fine print is longer than the page and explains columns that aren't shown.
- On desktop, 70% of the screen is blank.
- **Severity: MEDIUM.**

## 31 · Sell/Hold Analysis
**First impression:** The asset picker and "Find…" box sit *above* the title, which no other page does. Below it the phone has 11 tiles in a long stack.
- **Header:** The two subtitle lines repeat the same words. The first thing in blue is "Start sale", a commitment, before any analysis. The blue/white "Airport Flex Park / Whole fund" toggle looks like a link.
- **Tiles (phone):** "Base plan" is left alone in its row, the tiles are uneven heights, and break-even occupancy holds a formula.
- **Inputs:** The "Refinance:" label floats between the boxes, and the boxes don't line up.
- **Option table:** Values like "Total IRR 192%" look wrong to a casual reader. On the phone 8 columns are hidden. The bar charts are good.
- **Severity: MEDIUM.**

## 32 · Assets for Sale
**First impression:** A start-a-sale form with a greyed-out button, above an empty box.
- The subtitle starts lowercase ("every sale in progress…").
- "Export PDF / Export Excel" are disabled, pale, and wrap onto two lines on the phone. They look broken.
- "Start sale" is a pale disabled blue, and nothing says why.
- There are two bordered boxes in a row, and the checkbox is tiny.
- **Severity: MEDIUM.**

## 33 · Offers
**First impression:** The blue "+ New offer" button invites action, but the empty state says you can't make an offer yet.
- The primary button leads to a dead end. "Start the sale on Assets for Sale first" isn't a link.
- The Cards/Table toggle is shown with nothing to toggle.
- On the phone the checkbox is crammed into the description, spread over 3 lines.
- **Severity: MEDIUM.**

## 34 · Track Record
**First impression:** Simple and clear, but empty.
- The subtitle is lowercase.
- Disabled exports crowd the title on the phone and wrap onto two lines.
- The empty state has no link.
- **Severity: LOW-MEDIUM.**

## (a) Five repeated patterns behind the "wonky" feeling
1. **Wide tables crushed onto the phone with "Swipe for N more columns".** Key numbers are hidden, names wrap onto 3 lines, and columns collide. Examples: 26 (caps table), 27 (asset cash).
2. **Inputs and explanations before the answer.** Forms, sliders and paragraphs come first, and the result comes late or not at all. Examples: 28, 27.
3. **Headers that differ from page to page.** Title size changes, subtitles repeat or start lowercase, "· Model Fund I" wraps to a lone "I", and the picker sometimes sits above the title. Examples: 24 and 31 (also 25, 32, 34).
4. **Mixed button styles and dead disabled buttons.** Grey outline, light-blue fill, solid blue and pale-disabled all appear, and a blue primary sometimes leads nowhere. Examples: 24 and 27 (also 32, 33).
5. **Warning colours and grey text where neutral would do, plus empty states with no next step.** Examples: red TVPI on 25 and red names on 26; orange tags repeated on 27; long grey fine print on 30 and 28; empty-state dead ends on 30 and 33.

## (b) Pages that most need redesign
1. **Stress Testing (28):** It has no results summary, three "How this works" links, and reads like documentation. Put the stressed-vs-base returns at the top and fold the controls below them.
2. **Distribution Analysis (27):** The answer is buried, the warnings look like errors, and the main result reads as a failure. Lead with the distributable figure and the LP/GP split, then show the inputs.
3. **Portfolio Debt on phone (26):** The caps table looks broken, and six single-number tiles eat the first screen. Use a 2×3 tile grid, card-style loan rows, and move the refinance planner below the loans.

## (c) Keep as the model
- **The Benchmarking (29) header:** title, one purpose line, a blue primary button and outline exports. This is the agreed standard done right.
- **The Portfolio Return (25) NAV tiles:** label, bold figure and a small note, grouped two by two.
- **The Debt (26) desktop stat strip and the Sell/Hold (31) desktop tiles and bar charts:** a clear summary-then-detail order.
- **The Offers (33) empty state:** a bold headline plus a reason. It just needs a link.
---

# Baywise visual review: pages 35–45 and the desktop menu

## Page by page

**35 IC Memos (Dispositions)**
- **First impression:** You see a big title, a long paragraph and a washed-out blue button. Nothing on the page can be done.
- **What looks off:**
  - "Open its memos, or start one" is pale blue because it is disabled, so it looks broken rather than "not yet".
  - The empty state ("No assets for sale yet. Start a sale on Assets for Sale") is plain text, not a link, so it is a dead end.
  - The title "IC Memos" sits above a section called "IC memos": same words, different capitals, and two near-identical descriptions.
  - A grey box sits inside the white card (a card inside a card). On desktop, about 60% of the screen is empty.
- **Severity:** MEDIUM. Desktop is worse because of the empty space.

**36 Disposition Documents**
- **First impression:** Two filters over an empty dashed box. There is no upload button even though this is a documents page.
- **What looks off:**
  - The description says to upload somewhere else, so a new user has no way to act here.
  - The "Asset: All" dropdown is tiny and cramped next to the much wider "Type" dropdown.
  - The "IC memos" block is pasted in again, word for word the same as on pages 35 and 43.
  - The filter labels are small and grey.
- **Severity:** MEDIUM.

**37 Closing Calendar**
- **First impression:** A pale "Add event" button, a long grey paragraph, then two rows of differently styled toggles above an empty box.
- **What looks off:**
  - Three control styles stack up: outlined buttons, pill filters where the selected one is dark navy, and segment tabs where the selected one is blue. That gives two different "selected" colours a few pixels apart.
  - The pale disabled "Add event" looks like an error.
  - The how-it-works paragraph sits between the actions and the content. It is fine print and belongs at the bottom.
  - "Sales 0" is pre-selected even though it is empty. The default view also differs: List on phone, Month on desktop.
- **Severity:** MEDIUM.

**38 GP Economics**
- **First impression:** A dense five-line paragraph, then a grey notice box, then five tall figure tiles. The eye lands on "2302%" only after scrolling.
- **What looks off:**
  - There are two descriptions: the paragraph plus a second sentence that repeats it with "How this works".
  - On phone, "Export PDF" drops onto its own line. Five full-width tiles fill the first screen.
  - Tile tints are unexplained: some are lavender, one is blue, the rest white.
  - Two tables, each with explanatory text between them. The first needs a sideways swipe on phone ("Swipe for 4 more columns").
- **Severity:** HIGH on phone (too much reading before any number), MEDIUM on desktop.

**39 GP Partners**
- **First impression:** Clear figures up top on desktop. On phone, four stacked tiles push the actual partner list below the first screen.
- **What looks off:**
  - On phone the "How this works" line wraps badly, leaving "capital." alone on a line with a large gap under it.
  - The "Add partner" button is pale disabled blue and squeezed beside the name box.
  - The partner table is cut off on phone. The green "This firm (operator)" badge uses green for something that is not gain or status.
  - A long formula paragraph sits above the empty-state box.
- **Severity:** MEDIUM.

**40 Operator Economics**
- **First impression:** A wall of text, then a table. The summary tiles are at the bottom.
- **What looks off:**
  - The order is backwards against the standard: detail table first, key figures last.
  - There are two descriptions again, plus a grey notice box.
  - On phone the tab labels wrap to two lines ("By / portfolio type"), and the table needs a swipe for 7 more columns.
  - "Revenue Yield" is in title case while the other tile labels are in sentence case.
- **Severity:** HIGH.

**41 Total Economics**
- **First impression:** Clean. The title, a single description line, exports on the right, then figure tiles. The blue "$69.38M" stands out.
- **What looks off:**
  - On phone there are nine stacked tiles, about 1,300px of scrolling, before the table.
  - The big blue number uses blue for something you cannot press.
  - Number format differs between pages: "2,302%" here versus "2302%" on GP Economics.
  - On desktop the tiles run five in one row and four in the next, so the widths don't match.
- **Severity:** LOW on desktop, MEDIUM on phone.

**42 Treasury**
- **First impression:** "Treasury is not built yet."
- **What looks off:**
  - A placeholder page sits in the main menu, which feels unfinished.
  - The menu strip reads "Treasury" (as a group label) next to "Treasury" (as a tab).
- **Severity:** MEDIUM. It is small, but it signals "unfinished app".

**43 Document Library**
- **First impression:** On phone, an upload form fills the whole first screen, then seven filter dropdowns, then an empty box.
- **What looks off:**
  - It is a long form before any result. The filters (Portfolio, Asset, Attached to, Workflow, Type, Search, Group by) overwhelm the page.
  - The empty state points to "the repository under docs/sample-deal-docs". That is developer wording, not something a user can act on.
  - "Choose PDFs…" has a blue outline and the pale "Upload" is a different style again, so there are three button looks in one box.
  - "IC memos" and "Reports" sections are appended at the bottom, repeated from other pages.
- **Severity:** HIGH on phone.

**44 Reports**
- **First impression:** On desktop, a strong one-line toolbar with a clear blue "Issue report", then three status tiles. It reads well.
- **What looks off:**
  - On phone, six tiles mostly show "—", "n/m" or "$0", followed by an orange warning sentence. It looks broken.
  - The "Watch list" tile has a red border, but it is a count rather than a loss. The Benchmarks notice is a grey box that looks like a card.
  - "Parts of this report" checkboxes come after the Notes box, below the content they control. The "Performance" checkbox is greyed out.
  - Tables on phone are cut off. Card headings come in at least three sizes.
- **Severity:** MEDIUM. Phone is clearly worse.

**45 Market Data**
- **First impression:** Five buttons, two of them greyed out, a dashed "Add submarket", and a table full of dashes.
- **What looks off:**
  - On phone the buttons wrap into three rows, mixing solid, disabled-grey and dashed outline styles.
  - With nothing filled in, the table is about 50 rows of "—", which reads as an error. On phone it also needs a swipe.
  - Every section has two description sentences that say nearly the same thing.
  - Links come in two styles (an ⓘ "How this works" link and an underlined "See the source data"). The orange "Last resort" badge looks like a warning.
- **Severity:** HIGH.

## The desktop menu

The menu is fairly easy to follow at the top level (9 areas), but the second row is inconsistent:
- **Two "you are here" styles.** The active area is a dark grey chip and the active sub-page is a blue chip.
- **Two areas lit at once.** In the Acquisitions strip, both "Home" and "Acquisitions" are highlighted.
- **Group labels on some areas only.** Small grey labels (Overview / Leasing / Financials, Profitability / Treasury) appear in Asset Management and Finance but not elsewhere. "Treasury" labels a group of one.
- **The same pages in two places.** IC Memos and Closing Calendar appear under both Acquisitions and Dispositions.
- **Count badges in some tabs.** "12 units" and "12 assets" make those tabs wider than the rest.
- **The loudest item is Setup.** It is a white solid button, which draws the eye more than any area.
- **Reports and Market Data under "Library"** are hard to guess.
- **An unexplained blue dot** sits before "Asset Management".

## (a) Five repeated patterns behind the "wonky" feeling

1. **Too much explanation before anything you can do.** Long grey paragraphs, often two descriptions per page or section, sit above the figures. Examples: GP Economics (38), Market Data (45).
2. **Pale disabled buttons that look broken,** with no hint why they are disabled. Examples: IC Memos (35), Closing Calendar (37).
3. **Several button and toggle styles on one page,** and two different "selected" colours. Examples: Closing Calendar (37), Document Library (43).
4. **On phone, desktop tile rows simply stack.** You get 4–9 tall tiles before the content, then tables cut off with "Swipe for N more columns". Examples: Total Economics (41), Reports (44).
5. **Empty states that are dead ends or repeated blocks.** Plain text with no button, developer wording, and the "IC memos" block copied onto three pages. Examples: Disposition Documents (36), Document Library (43).

## (b) The three pages that most need redesign

1. **Document Library (43).** On phone the upload form and seven filters bury the list. Upload should be a button that opens a sheet, the filters should collapse into a single "Filter" control, and the empty state should offer an action.
2. **Operator Economics (40).** Its order is the reverse of the standard (table first, summary last), and it has double descriptions and wrapped tabs.
3. **Market Data (45).** It opens on a wall of dashes and three rows of mixed buttons. It should show a "tag your submarkets" call to action until there is data.

## (c) What should be kept as the model

- **Desktop Total Economics (41)** and **desktop Reports (44)** set the pattern: title plus one line, actions top right (Reports has one blue primary button), a single row of summary tiles, then the table, then fine print.
- **GP Partners' figure tiles** (big number, short plain sub-line) are the best tile design across these pages.
- **The Treasury placeholder** is at least honest and tidy, but it should be hidden from the menu until the page is built.