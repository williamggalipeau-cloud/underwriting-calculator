# Baywise · CRE Intelligence and Analytics — User Manual

Live site: https://baywise.baysidecre.com (hosted on Vercel since 1.1.7; the old GitHub Pages address is retired)
Repository: `williamggalipeau-cloud/underwriting-calculator`
Version: **1.3.2** (2026-12-03). The version shows at the foot of Home
(since 1.3.2; it was beside the Baywise name in the top bar) and at the top of the Change log. See [§13 Roadmap](#13-roadmap)
for what's in 1.0, what comes next and how releases work.

The detailed plan (what was decided and built in each release, and what is
next) is in [`docs/DEAL_DOCUMENTS_PLAN.md`](DEAL_DOCUMENTS_PLAN.md).

This manual covers:

1. [What the app is](#1-what-the-app-is)
2. [Using the app, tab by tab](#2-using-the-app-tab-by-tab)
3. [Claude skills and connectors](#3-claude-skills-and-connectors)
4. [Plugins and code dependencies](#4-plugins-and-code-dependencies)
5. [External data sources](#5-external-data-sources)
6. [File structure](#6-file-structure)
7. [Calculation logic and assumptions](#7-calculation-logic-and-assumptions)
8. [Worked example: the default deal](#8-worked-example-the-default-deal)
9. [Key assumptions and limitations](#9-key-assumptions-and-limitations)
10. [Maintenance: building, deploying, refreshing data](#10-maintenance)
11. [Data dictionary](#11-data-dictionary)
12. [Database (Supabase)](#12-database-supabase)
13. [Roadmap](#13-roadmap)

---

## 1. What the app is

Baywise is a workbench for commercial real estate investment managers. It
follows a property through its whole life, from the first look at a deal to
the sale and the track record, in one place and on one set of figures.

- **Acquisitions:** the deal pipeline, underwriting, comps, what a purchase
  does to the portfolio, investment committee memos, deal documents and the
  closing calendar.
- **Asset management:** the business plan, rent roll and leases, tenant
  credit, leasing in progress, valuation by several methods, debt, cash
  flow, returns and sensitivities.
- **Property management:** rent delinquency, property taxes, insurance,
  property condition and service contracts.
- **Portfolio management:** fund returns with a dated LP/GP waterfall, the
  credit line and portfolio debt, distributions, stress tests built on
  market history, and benchmarking.
- **Dispositions:** sale candidates, sell or hold analysis, assets for sale,
  offers, sale memos and the track record.
- **Finance:** the economics of the GP, its partners, the operator and the
  firm in total.
- **Library:** the firm's documents, its reports (quarterly performance,
  risk and asset reports), and market data, including uploads from a paid
  data service.
- **Chat:** ask questions of your firm's figures and documents in plain
  English.

Every figure ties out: asset to fund to firm, and screen to report to
export. (Wording agreed 12/1: you, "i like it".)

**What Baywise is, and isn't (user, 11/25).** Baywise is one place that
brings everything a CRE investment manager needs into one workbench:
acquisitions, asset and portfolio management, dispositions, treasury,
reporting and the firm's economics. It is **not a book of record**. It
sits on top of the systems that are: the property accounting system (Yardi,
MRI) for property ledgers, tenant billing, payables and CAM; the fund
administrator for fund accounting, NAV and LP capital accounts; other
general ledger systems; and banks or treasury systems for cash. Baywise
**reads from those systems** (imports now, live connections later),
analyzes, plans and reports, and records the decisions and plans that live
nowhere else. It doesn't process transactions or keep a second set of
books.

Likewise, Baywise is **not a CRM or an investor portal**. Contacts,
relationships and fundraising stay in the firm's CRM (Salesforce, DealCloud,
Juniper Square and the like), and LPs get their documents from the investor
portal. Baywise works with those systems the same way it works with the
books of record: it reads what it needs from them.

The database (Supabase) is Baywise's **middle layer**, not a book of
record: it pulls the firm's many sources (general ledger, property
accounting, fund administrator, CRM, banks, spreadsheets) into one clean,
consolidated set. Imported data carries its source and date and can be
refreshed; Baywise's own work (underwriting, business plans, decisions,
marks, notes) is kept separately and is never overwritten by a refresh.
A later release (3.0) is planned to let Baywise sit on a firm's own data
warehouse where it has one.

Baywise is **used inside the firm**: only the firm's employees have access (account setup and access control are planned for 2.0). It doesn't produce official client
documents: quarterly statements, capital account statements, capital call
and distribution notices and annual financial reports come from the fund
administrator and the firm's investor relations process. What Baywise does
produce for investors is **custom reports for bespoke and ad hoc
performance inquiries**, prepared by the firm's team and marked unofficial
(the administrator's figures govern).

- **No app server.** It is a static website. All math runs in your
  browser. Files you upload (rent rolls, fund terms, forward curves, sales
  comps) are read in the browser and never sent anywhere. Signing in and
  the shared database are handled by Supabase (see
  [Signing in](#signing-in) and §12).
- **Your work is saved only in the database.** Sign in and every change
  saves to your firm's data in the Supabase database. Nothing is kept in the
  browser. See [Saving your work](#saving-your-work).
- **Sign in to change data.** Anyone can open the site and look around,
  but entering or changing data requires signing in (**☁ Sign in** on the
  yellow View only banner). Viewers stay view-only. See
  [Signing in](#signing-in).
- **Changes are logged.** The Change Log tab records what changed, when and
  who changed it, using your signed-in email (§7.17).
- **Live data:** the only automatic outside calls are to the New York Fed for
  current SOFR, and an optional one for CME SOFR futures (see §5).

### Signing in

You sign in with **Google**, with **Apple**, or with your **email and a
password** (Google and Apple since 1.2.8; §7.81). All three open the same
account when they carry the same email. Email is only used twice: once to
confirm a new account, and if you ever click **Forgot password?**.

**Sign in with Google or Apple**
1. Click **☁ Sign in**, then **Continue with Google** or **Continue with
   Apple**.
2. Google's or Apple's own page opens. Sign in there; Baywise never sees
   that password.
3. You come back to the app, signed in. Your firm's data opens if an
   administrator has added your email, exactly as with a password.

- **It never opens a firm's data by itself.** An email nobody has added
  gets a message saying who to ask, and nothing else.
- **With Apple, choose Share My Email.** Apple offers **Hide My Email**,
  which gives Baywise a made-up address that matches nobody. The app tells
  you when that has happened.
- **Which ways are on for you** is listed under **How you sign in** in the
  Database panel.

**Nothing works without signing in (since 1.2.24).** A visitor who is not
signed in sees the sign-in screen and nothing else: no tab, no figure, no
sample portfolio. Until 1.2.23 every tab could be opened, read-only, on the
made-up sample portfolio. See §7.95.

**First time: your administrator gives you an account**

New sign-ups are switched off (§12.2), so nobody can create an account from
the sign-in form; since 1.2.9 the form no longer offers it and says **Need
an account? Ask your firm's administrator.** An administrator creates your
account in Supabase (**Authentication → Users → Add user**) and adds your
email under **People with access**. Then:
1. Click **☁ Sign in** on the yellow View only banner, above the tabs.
2. Use **Continue with Google** or **Continue with Apple** with that email,
   or click **Forgot password?** to choose a password for it.

**Every time after that: sign in**
1. Click **☁ Sign in**.
2. Enter your email and password and click **Sign in**.
3. Your firm's data opens and the View only banner disappears. (If your
   firm's data can't be opened, the header shows a **☁ Database** button
   and the reason.)

Your browser can save the password for you; the app labels the fields so
password managers recognise them.

**Staying signed in.** You stay signed in on this browser, even after
closing the tab or restarting the computer, until you sign out. Other
browsers and devices need their own sign-in.

**Forgot your password?**
1. Click **☁ Sign in → Forgot password?**, enter your email and click
   **Email me a reset link**.
2. Open the email and click the link, in this browser.
3. The app opens and asks for a new password. Type it twice and click
   **Save password**. You're signed in, and the new password works from
   now on.

Reset links work once and expire after about an hour.

**Changing your password.** Sign out, then on the sign-in form click
**Forgot password?** and follow the emailed link (above). An administrator
can also open **⚙ Setup → Firm data and people → Database and people…** and
click **Change password** next to "Signed in as …".

**After you sign in** the firm's data opens straight away: there is
nothing to choose (phase Q, 11/22).
- If an administrator added you, or invited your email, you get access the
  first time you sign in.
- If you have no access yet, the app says so. Nothing is created for you;
  ask an administrator to add you.
- Anything an older version of the app left in this browser is cleared, not
  imported.

**What you can do depends on your role** in your firm:

| Role | Can view | Can change data and save | Can add or remove people | Can restore from a backup and use Sample data (test) |
|---|---|---|---|---|
| Owner | ✓ | ✓ | ✓ | ✓ |
| Editor | ✓ | ✓ | — | — |
| Viewer | ✓ | — (stays View only) | — | — |

Editing needs your firm's data to be open. While it is opening, the app
stays View only for a moment ("Opening your firm's data…"). Nobody can
delete a firm from the app.

**Signing out.** Click **Sign out**: on a computer it is beside the saved
time, under the top bar; on a phone it is the last line of the ☰ menu
(1.2.4; it used to be inside the Database panel). Any unsaved changes are saved first (if they
can't be saved, the app asks before signing out), then the page reloads
with the sample data in View only. Your firm's data stays in the database
and opens again when you sign in. Sign out on shared or
public computers.

**Getting access to a firm's data.** Ask an administrator to add your email under
**⚙ Setup → Firm data and people → Database and people… → People with access**. You don't need an
account first: the invite waits, and the firm's data opens the first time
you sign in with that email (once the email is confirmed). Create your account with the exact email the administrator
entered.

**How your data is protected**
- **The database checks who you are on every request.** You can only read
  the data of a firm you are a member of, and only owners and editors can save.
  These rules are enforced by the database itself, not just by the screen.
- **Signed-out visitors can't call the database.** Only signed-in users can
  run saves, sharing and invites.
- **Every change is stamped by the server** with your signed-in email and
  the server's clock. Nobody can type in someone else's name or edit the
  verified change log.
- **Passwords are handled by Supabase**, stored scrambled (hashed), and
  never seen by the app or saved with the firm's data. Use a password you don't
  use anywhere else.

**Sign-in problems**

| What you see | What to do |
|---|---|
| "Wrong email or password" | Check both. If you've never set a password (for example, you only used email links before), use **Forgot password?** to set one. |
| "Confirm your email first" | Open the confirmation email sent when your account was made. If it's lost, ask an administrator to resend it. |
| "There's already an account for this email" | Sign in instead, or use **Forgot password?**. |
| No confirmation or reset email | Check spam and wait a minute. The email sender allows only a few emails per hour, so don't request many in a row. |
| The reset link says it is invalid or expired | It was already used or is over an hour old. Request a new one. |
| A link opens a page that isn't the app | The project's sign-in address isn't set. An admin fixes it (§12.2 step 2). |
| "There is no Baywise account for that email yet" (after Google or Apple) | New accounts are made by an administrator, not by signing in. Ask your administrator to add you. With Apple, also check you chose **Share My Email**. |
| "The sign-in was cancelled" | You closed Google's or Apple's page before finishing. Nothing was changed; try again. |
| "This email is not part of a firm yet" | You are signed in, but no administrator has added that email. Ask them to add it, or click **Sign in with a different account**. If the email shown ends in `privaterelay.appleid.com`, you chose Apple's Hide My Email: sign in with Apple again and choose **Share My Email**. |
| Signed in, but still View only | You are a viewer. Ask an administrator for editor access. |
| Signed in, but "You don't have access to the firm's data yet" | The administrator may have used a different email. Ask them to check **People with access** (⚙ Setup → Firm data and people → Database and people…), then reload the page. |
| Signed in on one computer but not another | Each browser needs its own sign-in. |

For administrators: sign-in settings, the database setup and optional
hardening (turning off open sign-ups, multi-factor authentication, a custom
email sender) are in §12.2 and §12.3.

### Saving your work

Everything you enter is saved in **one place: the firm's data in the
Supabase database** (named **Baywise**). Everyone with access sees the same
data. Nothing is saved in the browser, and no files are written
automatically.

- **Sign in first.** Signed out, only the sign-in screen shows (1.2.24).
- **The firm opens on sign-in:** deals, fund terms, valuation marks (a mark
  is the fair value entered for an asset for one quarter), comps
  and the forward curve. There is nothing to open, create or delete.
- **When it saves (1.1.6):** automatically **2 minutes after the first
  change that hasn't been saved yet** (it was about one second before
  1.1.6). Typing more doesn't push the save back. You can save any time
  before that with **Save changes** on the save bar. It also saves when you
  move to another tab, Home or another portfolio (after asking), and when you
  switch away from or close the browser tab; the browser warns before closing
  with unsaved edits. Only what changed is saved: the deal, fund or setting
  you edited, each as its own record.
- **Live updates:** when someone else saves, their change appears on your
  screen within a moment, without reloading.
- **Save bar (user, 11/24):** as soon as you change anything, a bar appears
  at the bottom of the screen: "Unsaved changes" with a **Save changes**
  button. After a save it shows "✓ Saved" for a few seconds, then hides.
  If the save fails it shows "Couldn't save: …" with the same button. The
  automatic save still runs in the background as a safety net. The header
  save label is gone; **Database and people…** is on the **⚙ Setup** page,
  for administrators (1.2.4; it was under ⋯ at the right of the header).
- **Leaving with unsaved changes:** moving to another tab, Home, or another
  portfolio in **Portfolio Picker** asks first (see the three buttons below). If the save doesn't go through it
  asks whether to leave anyway. Closing the browser tab also asks.
- **Unsaved changes when you move (1.1.12):** the box has three buttons:
  **Stay here**, **Discard changes** (reloads the firm's saved data and
  moves on) and **Save and continue**.
- **Two people editing (1.1.12):** if someone else saved while you were
  editing, your changes and theirs are merged field by field. Where you both
  changed the same field, yours is kept and the notice lists those fields.
- **Longest wait (1.1.12):** if you keep typing, it still saves 2 minutes
  after the first unsaved change.
- **Two people editing the same thing:** nothing is overwritten. If someone
  saved that deal (or fund, or setting) after you opened it, the database
  refuses your first save of it; the app then merges the two versions as
  above, saves again and shows "*Name* was also changed by *email*. Both
  sets of changes were merged". Edits to different deals never clash.
- **The asset on screen** is remembered per browser; it isn't firm data.
  Until 1.1.36 this did not work: every reload opened on the first sample
  asset, because the default was written over the remembered asset before
  the firm was read. A reload now reopens the asset you were last on.
- **Sharing:** administrators add people under **⚙ Setup → Firm data and people → Database and people… → People with access**
  as administrator, editor or viewer. (**Administrator** is the word on screen since 1.2.4; it was "owner", and the database still stores the role as `owner`.) People who haven't signed in yet get access on
  their first sign-in with that email.
- **Verified change log:** the database records every changed field with
  the signed-in email and the server's time, and no one can edit or delete
  those entries.

**Backups (optional, by hand; administrators only, on the ⚙ Setup page under Firm data and people, since 1.2.4):**
- **Download backup** saves a `.json` copy of all the firm's data (deals,
  funds, capital activity, valuations, comps, the pipeline, curve and change
  log) for you to keep. You never need it to save: every change is saved automatically.
- **Restore from backup…** (in red, with its warning) replaces **all** of the firm's data,
  for everyone, with a backup file. A backup of the current data downloads
  first; anything not in the file is removed from the app; every record it
  changes is saved and logged as usual. Only for recovering from a mistake.
- To put back one field, one asset or one deleted record, use the
  **Change log** instead (Revert, Restore as of a date, Recently deleted;
  §7.41). It changes only that record.
- There is no Reset button any more; **Setup & Maintenance → Sample data
  (test) → Load Model Fund I** still loads the sample deals.

**What the browser still keeps:** your sign-in, so you don't have to sign
in on every visit (`sb-nydqmigxorahfkfpkjnq-auth-token`; removed when you
sign out), and which asset was last on screen. Neither holds any deals or
other data.

One-time setup (full detail, table layout and admin queries in §12):
1. In Supabase, open **SQL Editor → New query**, paste
   [`supabase/setup.sql`](../supabase/setup.sql) and click **Run**, then the
   other scripts in the order listed in §12.2. Each is safe to run again.
2. Under **Authentication → URL Configuration**, set the **Site URL** and a
   **Redirect URL** to
   `https://baywise.baysidecre.com/` (and the Redirect URLs listed in §12.1).
3. The project URL and publishable key are in `lib/cloud.js`. The
   publishable key is designed to be public: sign-in and the database's
   row-level security rules protect the data. Never put the `service_role`
   (secret) key in the app.

---

## 2. Using the app, tab by tab

**The top bar (1.2.0, the design release).** One dark bar is at the top of
every screen and stays there as you scroll: **Baywise** with the version,
**Home**, the seven areas (below), then **⚙ Setup**, **User
manual** and **Change log**. (The **⋯** button that ended the bar was removed in 1.2.4: you found it confusing.) On a phone the bar shows only Baywise and
**☰**; tapping ☰ opens the same list as a full-height menu, each area opening
to its tabs, and the menu closes once you pick a tab.

Under the bar is one row with the **Portfolio Picker** (one
portfolio, or **All portfolios**) and, beside it, when your work was last
saved ("Saved 2:14 PM") and, when you are signed in, **Sign out**. It is the only portfolio picker for the app.
**Unsaved changes** and the **Save changes** button show in the dark bar
itself, so they are always in view and never cover a button (before 1.2.0
they floated over the bottom right of the page). With viewer
access, one blue line under the picker says **View only**. (Signed out,
there is no app to see since 1.2.24: the sign-in screen is the page.)

**Database and people…**, **Download backup** and **Restore from backup…**
are on the **⚙ Setup** page under **Firm data and people**, which only
administrators see (1.2.4; before that they were behind ⋯ and the backup
was open to everyone). **User
manual** opens this manual inside the app (before 1.2.0 it opened a file on
GitHub): pick a section at the left, or type in **Search the manual** to list
the sections that contain a word. The live NY Fed SOFR and forward-curve
panel is at the top of the **Debt** tab; **Shift curve to live rate** there
moves the whole curve so it starts at today's 30-day average SOFR.

**The firm figures are on Home only (1.2.0).** They were chips at the top of
every screen. They cover every portfolio in your firm, or only the one chosen
in **Portfolio Picker**, and owned assets only (no sold, pipeline,
Underwriter or unassigned deals). Hover over a figure for its definition;
click it to open the tab it comes from:

| Figure | Definition |
|---|---|
| **Assets under management** | Sum of each owned asset's latest fair value (its valuation mark, the valuation entered for a quarter, on or before today); purchase price while in the 6-month cost hold or with no mark |
| **Square feet** | Total SF of owned assets |
| **Assets** | Owned assets, "across N portfolios" |
| **Tenants** | Occupied units on the rent rolls, each tenant counted once per asset |
| **Occupancy** | Leased SF ÷ total SF |

**"Choose a portfolio" (1.2.0; your decision of 11/28).** Nine screens show
one portfolio at a time: Asset Summary, Valuation, Portfolio Summary,
Portfolio Return, Portfolio Debt, Distribution Analysis, Return Stress Testing,
Benchmarking and Reports. With **All portfolios** chosen in a firm that has
more than one portfolio, they show **Choose a portfolio** and a button for
each portfolio, with no figures; they no longer pick a portfolio quietly.
Choosing one sets Portfolio Picker for the whole app. In a firm with one
portfolio they show that portfolio. Home, Pipeline, Rent Delinquency,
Documents and the other screens keep working with All portfolios.

**Dollar amounts are typed with commas (1.2.0).** A dollar box shows
7,200,000, not 7200000: the commas appear as you type and stay when you
leave the box. You can paste "$7,200,000" or type "7.2M", "450k" or
"(1,250)" for a negative. This covers the Asset inputs panel, the
Underwriter, the rent roll's dollar cells, rate caps, portfolio terms and
fund size, capital activity and capital projects, valuations, the sale and
offer amounts in Dispositions and the planned call on the risk report.
Percent, per-square-foot and count boxes are unchanged.

**Where an asset's inputs are typed (phase O).** There is no left panel and
no row of asset tabs any more. An asset's full-model inputs open in the
**Asset inputs** panel, which slides over the page and closes with **Done**.
It opens three ways:
- **Setup & Maintenance → New asset** creates an asset and opens the panel.
  Since 1.2.0 it starts empty: no name, price, size, unit count or closing
  costs are filled in (it used to open with $9,000,000 and 60,000 SF), and
  every result reads "—" until you enter them. The other assumptions (rent
  growth, expenses, loan terms, hold period) keep their starting values;
- **Setup & Maintenance → Edit asset…** opens the asset you pick;
- **Edit inputs**, next to the **Asset** dropdown on the single-asset tabs,
  opens the asset on screen.

You switch assets with the **Asset** dropdown (below), not with tabs. An
asset can't be deleted from the panel (to take one out of a portfolio, use
Remove on the Portfolio Return tab, which keeps the deal).

**Since 1.2.4 Setup opens as a page of its own**, with three sections (§7.73): Assets and portfolios; Uploads and records; and, for administrators only, Firm data and people. What follows describes the same buttons as they were laid out in a row before that. **Setup & Maintenance** is the white **⚙ Setup** button at the right of the top bar (a small gear with no word in 1.2.0; bigger and labelled in 1.2.1, because you could not find it; at
the bottom of the phone menu). It is apart from the seven areas because it is
used now and then, not at a step in an asset's life. Its row
holds **New asset**, **New Portfolio Setup**, **Edit asset…** and **Edit
Portfolio…** (each lists the assets or portfolios of the portfolio chosen in
Portfolio Picker), then shortcuts that open the tab where the work is done:
**Upload rent roll** (Rent Roll), **Upload Yardi actuals** (Asset Business
Plan), **Import marks** (Valuation), **Record capital activity** (Portfolio
Return) and **New report** (Reports). Owners also see **Sample data (test)
▾** at the right of this row (see Sample portfolio below).

**The areas (1.2.0).** One button per area in the top bar; choosing an area shows its tabs in a white row under the bar. The areas follow the life of an asset: buy it, manage it, manage the property, manage the portfolio, sell it. A number beside a tab says what it counts: "3 active" pipeline deals, sales "in progress", "offers" on them, the asset's "units" on Rent Roll and the "assets" in view on Portfolio Return. **Home**, in the bar, returns to the Home page; with unsaved edits it asks first.

| Area | Tabs (left to right) |
|---|---|
| **Acquisitions** | Pipeline · Underwriter · Portfolio Impact · Comps · IC Memos (1.2.7; §7.80) · Acquisition Documents · Closing Calendar (1.2.2, last since 1.2.5; §7.71) |
| **Asset Management** | *Overview:* Asset Summary · Asset Business Plan. *Leasing:* Rent Roll · Leases · Tenant Credit · Active Leasing. *Financials:* Valuation · Debt · Cash Flow · Asset Return · Return Sensitivity |
| **Property Management** | Rent Delinquency · Property Taxes · Insurance · Property Condition · Service Contracts |
| **Portfolio Management** | Portfolio Summary (with Plan vs. actual) · Portfolio Return · Return Stress Testing · Portfolio Debt · Distribution Analysis · Benchmarking |
| **Dispositions** | Disposition Candidates (1.1.5) · Sell/Hold Analysis · Assets for Sale · Offers · Track Record · IC Memos (1.2.7; §7.80) · Disposition Documents · Closing Calendar (the same calendar, 1.2.6; §7.71) |
| **Finance** | GP Economics · GP Partners (1.1.10; §7.64) · Operator Economics (11/24; §7.55; named Sponsor Economics until 1.2.2) · Total Economics (1.1.9; §7.63; named Firm Economics until 1.2.2). This order since 1.2.2. |
| **Library** | Documents · Reports · Market Data (moved here in 1.2.14; it was in Acquisitions from 1.2.0; §7.47) |

**Leaving with unsaved changes (1.2.0 wording).** The app's own box asks **Save your changes?** with three buttons: **Save and leave**, **Leave without saving** (drops only what hasn't been saved and reloads the saved data) and **Stay on this screen**. Closing the browser tab itself can only show the browser's own warning.

**One look (1.2.0).** Text is never smaller than 12 points; page titles are one size; labels are in sentence case. Colour is kept for status (red past due or negative, amber due now or a warning, green in place) and for the one main action on a screen; types (Fund, Lease, Loan) are plain grey. Export buttons read **Export Excel** and **Export PDF**; add buttons read **Add** and the thing (Add lease, Add prospect). Negative amounts are in brackets, ($1,250).

**Sub-tabs on the two longest screens (1.2.1).** **Portfolio Return** opens on **NAV** and has three more sub-tabs: **Returns** (rent delinquency, underwriting against actual, NOI against budget, the portfolio's terms, the asset roster, performance attribution), **Capital** (GP commitment, cost of capital, fund expenses, the subscription line, capital called and dry powder, capital activity) and **Cash flows** (the timeline, the LP / GP waterfall, cash yield, cash flows by year). They replace the "On this page" index. **Asset Business Plan** has **Plan** (market check, thesis, KPIs, operating / financing / exit, milestones, risks, budget against plan against actual, revisions), **Leasing** (the unit-by-unit leasing plan, the office and industrial mix), **Capital** (the capital plan) and **Photos and map**. Nothing was removed; each section is on one sub-tab. Changing sub-tab does not lose anything you were typing.

**On a phone (1.2.1).** Every screen fits the width of a phone. A table wider than the screen scrolls sideways inside its own box, with its first column fixed, and a line under it says how much is hidden: "Swipe for 10 more columns →" (on a computer, "Scroll for…"). Four lists show as **cards**, one a row, with a **Cards | Table** switch at the top right (Table is the full table in its scroll box): **Asset Summary** (square feet, occupancy, price, equity, IRR, multiple, fair value and NAV on the card; the other 26 figures are in Table), **Pipeline** (market, square feet, asking price, cap rate, stage, next step, and a blue **Move to [next stage]** button on the card), **Offers** (every field, one to a line) and the **Document Library**. On a computer these lists are the tables they were.

**New in 1.2.2.** **Closing Calendar** (Acquisitions; the last tab since 1.2.5, right after Pipeline before that) shows every dated milestone of the deals in process: purchases from LOI onward and sales from listing through closing. Three views: **Month**, **List** and **By deal**; a phone opens on List, a computer on Month. The day due diligence ends and the day the deposit goes hard are red ("money at risk from this date"). Nothing is typed on the calendar: a purchase's dates are in Pipeline (the **Contract dates** box on the deal's row, 17 dates plus the closing date) and a sale's are in Assets for Sale (Listed for sale, Call for offers, and the dates under **Under contract**). A blank date is left off. **Home** has a new section, **Deals in process**, under Actions Needed: each purchase and sale with its stage, price, next milestone and expected close; a row opens the deal. The **Chat** box (still a placeholder until Chat itself is built) is at the top of every tab, not only Home. In **Finance** the tabs are GP Economics · GP Partners · Operator Economics · Total Economics, and the app says **operator** wherever it said sponsor. On **Offers**, each offer shows the **IRR and multiple if it closes**, with a line under each asset's offers summing up the best one against the underwriting, and the buyer's **offer document** has its own column (§7.43, §7.55, §7.71).

**New in 1.2.3.** The **Underwriter** has two modes, **Quick** and **Detailed**. Quick is the screen as it was: one Year 1 NOI and a growth rate. Detailed builds the NOI from the property itself, in five sub-tabs: **Summary** (the Year 1 NOI built up line by line, beside the seller's figure, and each year of the hold), **Property** (size, units, occupancy, the building, and what the price works out to per square foot and as a cap rate), **Rent roll** (each unit: tenant, square feet, rent, dates, bumps, lease type; and what expires in each year), **Leasing** (market rent and growth, and what happens when a lease expires, renewal against new tenant) and **Expenses** (each expense, what is billed back to tenants, and property taxes reassessed on your price). Everything below the card (cash flow, returns, the loan) follows the built-up NOI. Capital, debt structure, exit and sensitivities in the same detail are the next release. In **Pipeline** each deal has a **Details** link beside its name for the property's description (square feet, units, occupancy, year built, clear height, doors, land, parking); the Underwriter reads it from there, so it is typed once (§7.72).

**New in 1.2.4.** The Underwriter's **Detailed** mode has three more sub-tabs. **Capital**: the capital projects, each with its year, its budget and whether the loan or equity pays for it, and a capital reserve per square foot. **Debt**: a floating or a fixed rate, years of interest-only before the amortization, an origination fee, and the loan sized to the smallest of three tests (loan to value, a minimum debt service coverage, a minimum debt yield), with the test that sets the loan marked. **Exit**: the hold, the exit cap rate applied to the NOI of the year after the sale (or the final year, your choice), the sale price, and two break-evens (the occupancy that covers expenses and debt service, and the exit cap at which the IRR is your target). Under the card, in both Quick and Detailed, the grid of NOI growth against exit cap is replaced by **Returns by exit cap rate**: one row for each cap rate from 4.0% to 7.0% in steps of 0.5, with the deal's own exit cap highlighted as the **Base case**. When a detailed deal closes, its rent roll becomes the asset's **Rent Roll**. **Setup** is now a page of its own with three sections, the last (**Firm data and people**) for administrators only; the **⋯** button is gone; **Sign out** is beside the saved time; and the "owner" role reads **Administrator**. §7.72 (part 2) and §7.73.

**New in 1.2.5.** **Loans.** The **Debt** tab has a new section, **Recourse and guarantees**: whether the loan is non-recourse (with the standard bad boy carve-outs), partial recourse (a percent of the loan or a dollar amount) or full recourse; who gives the bad boy guarantee (the GP entity, the GP Principal, or both, each by name); the completion, payment / carry and environmental guarantees; the guarantor's minimum net worth and liquidity; and the other loans of the portfolio it is crossed with. Claude reads each from the term sheet or loan agreement and shows the document's own words; with no document you type them, and each line says **From the loan agreement** or **Entered by hand**. **Portfolio Debt** has a card with every loan's recourse, the tightest covenant the guarantor must meet, and the crossed loans; a sale of an asset whose loan is crossed is flagged; the internal risk report has two new lines. **Closing Calendar** is now the last tab of Acquisitions, has **Add event** (an event must belong to a purchase or a sale), and a **Done** tick on each date: a date that has passed is past due only while it is still open, on the calendar and on Home alike. §7.74 and §7.71.

**New in 1.2.7.** **A sold asset is locked.** From the day its sale closes, a sold asset can be read on every screen, report and export, and cannot be changed. A bar on each of its tabs says so, with the sale date, the buyer and the price. An administrator can **Unlock** it for 24 hours for a correction, with a reason that is kept; it locks again by itself, or sooner with **Lock now**. A partial sale locks only the units sold. In the asset list, sold assets are last, under **Sold**, with a lock. One database script holds the same rule in the database (`supabase/release_1_2_7.sql`, §12.2). **Active Leasing opens on every unit able to lease now**, across the portfolios, longest vacant first, and the asset list has an **All** choice. **IC memos have their own tab in Acquisitions and in Dispositions** (**IC Memos**, just before each area's documents tab), and are also listed in the Document Library, Acquisition Documents and Disposition Documents. See §7.78 to §7.80. The chat box at the top of every screen now reads **"What can I help you with today?"** (Chat itself is still to come, in 1.2.9).

**New in 1.2.8.** **Sign in with Google or Apple.** The sign-in form has two new buttons, **Continue with Google** and **Continue with Apple**, above the email and password boxes, which stay as they are. Someone with a password account who uses Google or Apple under the same email lands in the same account, with the same firm and the same rights. Signing in this way never opens a firm's data by itself: an email no administrator has added sees who to ask, and can **Sign in with a different account**. With Apple, choose **Share My Email**; the app says so when Apple's Hide My Email was used. The Database panel lists the ways you sign in under **How you sign in**. See "Signing in" in §1 and §7.81. No database change; no change to the sample data.

**New in 1.2.9.** **Reports.** Library → **Reports** is one screen with no inner tabs: choose the **report** (**Performance Report**, **Risk Report** or **Custom Report**), the **portfolio** or one **asset**, and the **quarter**. The quarterly report is now called the **Performance Report**, and no report carries "(internal)" in its name. A Performance Report has four parts, for a portfolio and for one asset: **Performance** (what the report always held), **Operations** (leases starting in the quarter, units able to lease, prospects, rent past due, capital projects; for one asset also its rent roll), **Debt and risk** (loans and maturities and the watch list; for one asset its loan's recourse and its tenants to watch) and **Activity** (purchases and sales closed or in process, IC memos, and the Closing Calendar's next 90 days). Untick a part to leave it out. The Performance Report gives the short view of debt and risk and points to the **Risk Report** for the detail; the Risk Report points back. The new **Custom Report** is a row per asset with a total and a chart of one measure: pick the assets, the period and the measures, download it as PDF or Excel, save it to run again, and file a run. Issued reports and filed runs are listed under the report and in the **Document Library**. The sign-in form no longer offers **Create an account**, which could not work with new sign-ups off. See §7.82. No database change. Sample data version 27 (it loads by itself).

**New in 1.3.1.1.** **Small layout fixes found on a phone-width walk through the app.** Nothing to run in Supabase. **Acquisition Documents:** the filter boxes no longer run off the side of a phone. **Disposition Documents:** the list is cards on a phone, as on the other document pages. **Track Record, Offers, Assets for Sale, Portfolio Summary, Distribution Analysis:** a heading and its buttons wrap instead of squeezing. **Asset Return:** the second list of assets is gone; the page follows the asset chosen at the top. **Documents:** a GP partner agreement is named as one and opens GP Partners; a status badge has its own line on a card; an **Upload** button at the top opens the upload box. **Active Leasing:** the Total row says what each figure is on a phone. **Cards:** the buttons on a card look the same on every page.

**New in 1.3.2.** **Navigation: one menu, a home page for each function, a simpler Home.** Nothing to run in Supabase. **The menu:** one list on the left with Home and the seven functions; press a function's name to open its home page and unfold its pages; the small arrow folds it. On a phone the same list is behind **☰**, with the saved time and **Sign out** at its top. On a computer **«** hides the menu to give a wide table the whole screen, and Baywise remembers. **A home page for each function:** view only, all portfolios. At the top, **What do you want to work on?** with a button to each page; below, **Actions needed** for that function, and its own summaries (Acquisitions: the pipeline, deals in progress, closings; Asset Management: active leasing; Dispositions: assets for sale, closings). **A way back:** every page of a function has a blue button back to the function's home page. **Home:** Actions needed is grouped by asset (past due first, then the most items), five assets then **Show more**; **Show all** on an asset opens its items; **Show all N** is still the full list. Upcoming events opens on **Next month**, with **Next 3 months** as the second choice. **The top bar:** your firm's name beside the logo; the saved time and Sign out beside Setup; the version number moved to the foot of Home. **Choose a portfolio, then an asset:** with **All portfolios** chosen, every Asset Management, Property Management and Portfolio Management page asks you to choose a portfolio; a page that shows one asset then asks which asset, and never picks one for you. **How this works:** the link is now under the heading of every page. **Names:** **Leases** is now **Current Leases**; the loan form on Debt is **New Loan Setup**.

**New in 1.3.1.2.** **Your uploaded files are backed up.** Supabase backs up your firm's data every day, but not the uploaded files themselves (the PDFs and photos). Two things now protect them. **A nightly copy:** every night at about 2:30 am Pacific each file is copied to a private backup folder in your Supabase project that the app can never change or delete from; a file deleted in Baywise stays in the copy. **Download all files:** a button in **Setup → Firm** gives an Admin a zip of every uploaded file, to keep somewhere outside Supabase; once a month is enough, and Baywise reminds you. **Setup → Firm** shows how many files are copied and when, with **Back up now**. **Home** warns an Admin when the nightly copy is late or failed, or when the download is more than a month old. To set up: one script to run in Supabase (`supabase/release_1_3_1_2.sql`) and one function to add; the steps are in §12.10. Nothing to do with Google.

**New in 1.3.1.** **Setup has tabs: Setup, People, Roles, Workflows, Chat and Firm. Four roles. Workflows you can edit.** One script to run in Supabase (`supabase/release_1_3_1.sql`). The roles are **Developer**, **Admin** (was Administrator), **User** (was Editor) and **Read Only** (was Viewer); nobody's access changes. **Roles** shows one table of what each can do. **People** lists who is in your firm; an Admin adds a person, changes a role or removes someone, and the last Admin cannot be removed. Only an Admin can set up a new portfolio; for others the button is grey and names your Admins. **Workflows** holds the step lists your firm follows: Acquisitions, Dispositions and Leasing to start with, each one editable, and you can add your own. A purchase in the Pipeline and a sale in Assets for Sale each show a workflow card with the step you are on; approvals name the people who approve. What waits on you shows on Home. The sample data menu is for Developers only. See §7.113.

**New in 1.2.41.** **Leases and rent rolls are read inside Baywise; a viewer can see the AI functions but not use them.** One script to run in Supabase (`supabase/release_1_2_41.sql`); the Chat function was updated by Claude on your OK of 12/3. **Leases:** a lease card has **Read this lease**. Baywise reads the lease's files together, in order, so an amendment overrides the lease; in a minute or two it shows what it read, with the words and page behind the main terms and a **Check** mark on anything unclear, and nothing is saved until you press **Save abstract**. The older way (copy a prompt, paste the abstract) is folded away beneath it. **Rent Roll:** **Upload rent roll** now takes a PDF too. A PDF is filed in the asset's documents, read, and set against the rent roll you hold; you tick the units to take, and only those change. Excel and CSV replace the whole roll, as before. **Viewers:** someone with read only access sees the Ask Baywise box and the Read buttons greyed, with "Viewers can't use this. Ask an owner for edit access."; the database refuses them even if they are on the Chat list. **Home:** Upcoming Events has its choices under the header (Next 3 months, A year out, Past 12 months), as Actions Needed does. **Menu:** Stress Testing is now **Return Stress Testing**, placed right after Portfolio Return. See [§7.112](#7112-leases-and-rent-rolls-read-in-the-app-viewers-and-the-notes-of-123-version-1241).

**New in 1.2.40.** **The disposition IC memo has comparable sales.** Nothing to run in Supabase and nothing to update in its functions. A sale's IC memo (Preliminary and Final) has a new section, **Market and comps**, after "Returns: sell now or hold". It lists your firm's comparable sales near the asset (the same list the acquisition memo uses: the same state, and the same city or submarket; the newest six), with **this sale** as the first row. The wording sets the sale's price per SF and cap rate against the comps' average and range. With no comparable sale on file the section says so, points to the Comps tab, and counts as not finalized. See [§7.111](#7111-comparable-sales-in-the-disposition-ic-memo-libicmemosalejs-version-1240).

**New in 1.2.39.** **One asset picker, start buttons on empty pages, and your notes of 12/3: the last part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. **The asset is chosen once.** On Leases, Tenant Credit, the four Property Management pages, Comps (third-party research) and Sell/Hold Analysis, the asset list at the top now has **All assets** as its first choice, and the second switch under each page's title is gone; a line under the title says what the page is showing. **Empty pages say how to start:** a plain line and the buttons that start the work, on Pipeline, Comps, third-party research, Active Leasing, the Document Library, Leases and Market Data. **The SNDA list is a card per lease on a phone.** **Labels:** the chat box is labelled **Ask Baywise** and the portfolio list **Portfolio Picker** (on a phone too); Home says "All portfolios" when that is chosen. **Your notes:** a valuation starts on **DCF (10yr)**; the Valuation market check names its **source** and date; on Portfolio Summary the office and industrial mix is at the bottom; Portfolio Return no longer lists pipeline deals as "not in any portfolio"; the quarterly table on Distribution Analysis has a title, **Distributions by quarter**. See [§7.110](#7110-design-step-3-the-last-part-one-asset-picker-start-buttons-and-the-notes-of-123-version-1239).

**New in 1.2.38.** **Market Data and Operator Economics open on the answer: the seventh part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. **Market Data** now starts with how many submarkets your firm holds, the latest quarter of statistics, and how many assets are tagged to a submarket (so they can be compared with it). The submarket buttons and the five figures follow; the quarter-by-quarter table is a fold whose line gives its span ("7 quarters, Q1 2025 to Q3 2026"). **Operator Economics** starts with the operator's fee revenue over the life of the portfolios, its Revenue Yield, and what is outsourced. Four figures follow: asset management, property management, construction management, and acquisition and disposition fees. The fee table and the summary cards are where they were. GP Economics is unchanged: it already opens on its totals. See [§7.109](#7109-design-step-3-seventh-part-market-data-and-operator-economics-open-on-the-answer-componentsmarketdatajsx-componentsgpeconomicsjsx-version-1238).

**New in 1.2.37.** **Leases and the Document Library open on the answer: the sixth part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. **Leases** now starts with how many leases the asset (or the whole portfolio) has, how many are abstracted, and whether a critical date is past or within 90 days. Four figures follow: abstracted, dates within 90 days, dates past and risk flags. The views come next, and **Add a lease** is a fold, open when there is no lease yet. The **Document Library** starts with how many documents are filed, where (portfolio level, asset level, leases), and what awaits review. The counts you can press sit right under it; **Upload document** and **Filter and group** are folds, and the filter fold's line says how many are shown and how many filters are on. See [§7.108](#7108-design-step-3-sixth-part-leases-and-the-document-library-open-on-the-answer-componentsleasesjsx-componentsdocumentsjsx-version-1237).

**New in 1.2.36.** **The Underwriter opens on the answer: the fifth part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. Under the heading the tab now starts with the deal's IRR over its hold, the multiple and the profit on the equity, and whether anything needs a look (the count of the warnings listed under it). Four figures follow: equity multiple, profit, going-in cap and year 1 DSCR. Next come the term sheet upload, the market and the build-up, then the inputs in four folds (**Acquisition**, **Operations & exit**, **Loan**, **Rate cap**), each with its main figures on one line; they start open on a deal with no price yet. **Returns by exit cap rate** stays in view. Three folds come last: **Loan and equity figures**, **Equity cash flows** and **SOFR forward curve**. See [§7.107](#7107-design-step-3-fifth-part-the-underwriter-opens-on-the-answer-componentsquickunderwritejsx-version-1236).

**New in 1.2.35.** **Return Stress Testing opens on the answer: the fourth part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. The tab now starts with the asset's IRR under the stress you have set, the plan's IRR and the change beside it, and the odds of a return that bad (or **Base case** while no factor is moved). Four figures follow: equity multiple, cash on cash in year 1, DSCR and the portfolio IRR, each with the plan's figure in grey above it. Under them are the two things you do on this tab, **Replay a real year** and the **risk factors**. Three folds come last: **How unusual is this stress?**, **Risk-adjusted return** and **Portfolio impact**, each with its main figures on one line. See [§7.106](#7106-design-step-3-fourth-part-return-stress-testing-opens-on-the-answer-componentsstresstestjsx-version-1235).

**New in 1.2.34.** **Distribution Analysis opens on the answer: the third part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. The tab now starts with the distributable cash for the quarter, how the proposed amount splits between LPs and the GP, and whether the cash balances are entered or still projected. Four figures follow: cash from the assets, fund cash available, the sub line repayment and the yield to LPs. Under them is the box where you propose a distribution, then the history and the proposals. The cash boxes come last, in two folds: **Asset cash and reserves**, which is open while a balance is still projected, and **Fund cash and sub line**. Typing in a fold changes the answer at the top at once. See [§7.105](#7105-design-step-3-third-part-distribution-analysis-opens-on-the-answer-componentsdistributionanalysisjsx-version-1234).

**New in 1.2.33.** **Valuation opens on the answer: the second part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. The Valuation tab now starts with the portfolio's value at the quarter shown, its change against cost, the number of assets, and whether the appraisals are up to date. Four figures follow: cost, loans, equity NAV and appraisals done. The appraisal schedule is a fold with its counts on one line; it opens by itself when an appraisal is overdue or due, so something to do stays in view. The assets come after it, as before. The figures at the top are the sums of the asset rows below. See [§7.104](#7104-design-step-3-second-part-valuation-opens-on-the-answer-componentsvaluationsjsx-version-1233).

**New in 1.2.32.** **Debt opens on the answer: the first part of design step 3.** Nothing to run in Supabase and nothing to update in its functions. From the mockup you approved (`docs/mockups/step3_*.png`: "Ok to build as recommended"). The Debt tab now starts with the loan, its share of the price, the test that sized it and whether the tests pass. Four figures follow (DSCR, LTV, debt yield, rate), then Loan setup. What used to be a long page is folded under that: **Loan figures**, **Sizing tests**, **Rate protection** and **TI reserve**, each saying in one line what is inside, with Open and Close. Nothing was removed and no figure changed. On a phone the loan under Loan setup is a card. See [§7.103](#7103-design-step-3-first-part-debt-opens-on-the-answer-componentsdebtsizingjsx-version-1232).

**New in 1.2.31.** **The rest of the lists on a phone are cards: design step 2 is finished.** Nothing to run in Supabase and nothing to update in its functions. Thirteen more lists are a card per row on a phone: Acquisition Documents, Portfolio Summary's legal entities, the investment limits on Reports, third-party reports on Comps, the options on Sell/Hold Analysis, TI spend and its jobs, tenant insurance, Rent Delinquency by portfolio, underwriting against actual, capital projects, critical dates across leases and the Change log. On these, every column is on the card, so there is no Cards / Table switch. A test now opens every tab on a phone and fails if a card is empty, a figure runs past its card or a page is wider than the screen; it found four tight cards from the earlier parts, which are fixed. Tables with a year or a quarter across the top stay tables. See [§7.102](#7102-design-step-2-last-part-the-remaining-lists-as-cards-on-a-phone-version-1231).

**New in 1.2.30.** **Valuation, Disposition Candidates, Track Record and GP Partners on a phone are cards: the fourth part of design step 2.** Nothing to run in Supabase and nothing to update in its functions. **Valuation:** each asset is a card with its fair value, basis, worked value, last appraisal, value / SF, implied cap, unrealized gain, loan, equity NAV, IRR and TVPI; its button opens the asset's valuations under the card. **Disposition Candidates:** a card per asset, with every column on it. **Track Record:** a card per closed sale. **GP Partners:** a card per partner, one figure to a line, and the total as its own card. Each has the Cards / Table switch; a computer shows the tables as before. See [§7.101](#7101-design-step-2-fourth-part-valuation-dispositions-and-gp-partners-as-cards-on-a-phone-version-1230).

**New in 1.2.29.** **The money pages on a phone are cards: the third part of design step 2.** Nothing to run in Supabase and nothing to update in its functions. **Portfolio Debt:** each loan is a card (lender, balance, rate, maturity, DSCR, break-even occupancy, LTV, next extension test); the recourse and SNDA lists are cards too; one Cards / Table switch covers the page; the six summary tiles sit two across. **Distribution Analysis:** each asset is a card with its cash, source, reserves, committed amount, working capital and what can be distributed, and the boxes are still typed in on the card. **Portfolio Return, Capital:** each capital entry is a card. A computer shows the tables as before. See [§7.100](#7100-design-step-2-third-part-the-money-pages-as-cards-on-a-phone-version-1229).

**New in 1.2.28.** **The Leasing pages on a phone are cards: the second part of design step 2.** Nothing to run in Supabase and nothing to update in its functions. **Tenant Credit** is a card per tenant: the tenant and unit, its status, the credit record, score, annual rent, lease end and review date, and the button that opens its history. **Active Leasing:** Available Units is a card per vacant unit (days vacant, SF, asking rent, plan target, leasing manager, best prospect), and the Leasing Pipeline is a card per prospect (stage, unit, SF, proposed rent, net effective rent, rent against plan, next step, credit) with every box still typed in on the card. **Leases:** an abstract's rent schedule and critical dates are cards. Each list has the **Cards / Table** switch; a computer shows the tables as before. See [§7.99](#799-design-step-2-second-part-the-leasing-pages-as-cards-on-a-phone-version-1228).

**New in 1.2.27.** **The Rent Roll on a phone is a card per unit: the first part of design step 2.** Nothing to run in Supabase and nothing to update in its functions. From the mockup you confirmed (`docs/mockups/step2_*.png`: "I confirm all of your suggestions."). On a phone each unit is a card: the unit in bold, the tenant under it, Occupied or Vacant at the top right, then SF, rent / SF, lease end and annual rent, and **Lease details** at the foot. Every box on the card can still be typed in. **Cards / Table** above the list brings back the full grid with every column. The summary tiles sit two across. A computer shows the grid as before. See [§7.98](#798-design-step-2-first-part-the-rent-roll-as-cards-on-a-phone-componentsunitrolljsx-version-1227).

**New in 1.2.26.** **One upload button, one toggle, and colour that means one thing: the second half of design step 1.** Nothing to run in Supabase and nothing to update in its functions. **Upload:** every control that opens the file chooser now looks the same (a dashed blue outline, an up arrow) and says "Upload" and what it takes: Upload rent roll, Upload report, Upload offer letter. **Toggles:** a row of choices looks the same on every page: white when off, a blue outline on a blue tint when on. The Closing Calendar had three looks on one page; it has one. **Colour:** blue is only for what you can press and where you are, so notes that were blue are grey with dark text and totals that were blue are dark; purple, indigo, sky and teal decorations are gone; green and red stay for gains, losses and status. A large percentage reads the same on Operator Economics and Total Economics (2,302%). See [§7.97](#797-design-step-1-second-half-one-upload-button-one-toggle-colour-with-one-meaning-appglobalscss-version-1226).

**New in 1.2.25.** **Easier to read, and a menu you can follow: the first step of the design work.** **One database script to run, once** (`supabase/release_1_2_25.sql`); nothing to update in Supabase's functions. From the end-to-end review of v1.2 (`docs/review-1.2/REVIEW.md`) and your "Yes on the 3 step process." **Text:** the two palest greys are darkened on every page, so nothing you read is lighter than a label, and small text is 13 point instead of 12. **Headings:** one scale on every page: the page's title, a card's heading, a smaller heading, always in the darkest text. **The menu** has three levels that look different: an area is bold; a group (Overview, Leasing, Financials) is small capitals on a grey band; a tab sits indented under its group; the tab you are on is bold with a blue bar. **Titles match their tabs:** Asset Return, Return Sensitivity and Cash Flow are named as their tabs are, and on **Debt** the page's name is the title with the asset in the line under it. **A button that cannot be pressed** is grey, not pale blue. **Buttons that were green** are blue: green is for gains and status. **Plain words** where an empty page spoke of "the repository", and Market Data is named where it is (Library). **The database script** stops a signed-in account that is in no firm from making a firm of its own. See §7.96.

**New in 1.2.24.** **A sign-in screen in front of the app.** **No database script and nothing to update in Supabase.** Until now anyone who opened the site's address saw every screen, read-only, on the made-up sample portfolio. Now a visitor who is not signed in sees the Baywise logo, the name and the sign-in form, and nothing else: no bar, no menu, no figure. Signed in and in a firm, the app opens as before. Signed in but in no firm, a **No access yet** page says who to ask and offers to sign in with a different account. Your firm's data was already behind the sign-in and the database's own rules; that has not changed. **What this does not do:** the site is still delivered as plain files, so the manual, the sample PDFs and the program's code can still be downloaded by someone who looks for them. Locking the site at the host is the stronger step, to be decided in the plan recast. **A fix:** the "N more columns" hint on a wide table on a phone now comes back after Reset view. See §7.95.

**New in 1.2.23.** **Start it where you work.** **No database script to run; one function to update in your Supabase project** (Claude does it with your OK), for reading an offer letter. **Offers:** a new offer now starts on the **Offers** tab. **+ New offer** at the top, or **+ Add offer** on a listing: pick the listing (only sales in progress are offered; New offer never starts a sale), then **Upload offer letter** and have it read, or type the offer in. A read letter shows each term with the letter's own words and the page, and the net proceeds, and saves nothing until you press **Add offer**; the letter is filed in the Document Library under the sale by itself. **Assets for Sale** shows each listing's count of offers and its best net proceeds, with **Open offers**; offers are no longer started there. **Chat is first** on every tab, right under the top bar, above the portfolio bar. **Finance** has two groups: **Profitability** (the four tabs that were there) and **Treasury** (a placeholder page until it is scoped). **Upcoming Events** on the Executive Dashboard holds executive-level dates only: a portfolio's own dates, purchases and sales, loans (a closing or refinance, a maturity, an extension notice), construction completion, and a lease expiration when the lease is 10% or more of its portfolio's rent. Everything else stays on its own tab and comes up in Actions Needed as its date nears. **The Document Library's** last column is now **Filed from** and opens the page a document came from. **Loan setup's** button reads **Upload loan document**. **The IC memo page** has what there is to do on top (**Enter loan quotes**, the sections not finalized, the committee's decision, Issue and the exports) and the memo below; it opens straight on the memo, and the Memos box is gone. **One page template** for new screens (`docs/mockups/template_*`). **GitHub's tests** run in four parts side by side. See §7.94.

**New in 1.2.22.** **Screens that flow, and a way back to the start.** **No database script and nothing to update in Supabase.** **Portfolio Return, Returns:** the tab now reads top to bottom as returns: the headline figures, the returns by asset, where the return comes from, then the comparison with underwriting. Everything that sets the portfolio up (its terms, adding and removing assets, New Portfolio Setup) has moved to the **Capital** inner tab. The yellow box in the middle of the page is gone: the things to look at are one slim line, "N things to look at", that opens when you press it. **Portfolio Debt:** the **Refinance planner** sits right under the summary, and a refinance planned on an asset's Loan setup shows there as a line with a button to open that asset's Loan setup. **Debt (an asset):** the live rates are the first thing on the tab, then the asset's heading, then Loan setup. **Reset view,** a button on every page beside the asset picker: back to the page's starting view (first inner tab, filters and sorts cleared, panels closed, top of the page). It changes no data and asks about unsaved work first, as leaving a page does. **Loan setup's upload** is now a button that says "Upload the PDF to read". **The headline** under Baywise now reads **CRE Intelligence and Analytics**. **A fix:** the made-up sample data service now steps aside for a real service's file even when it was loaded before 1.2.20 (found on your firm's upload on 12/1). See §7.93.

**New in 1.2.21.** **Loan setup.** **No database script to run; one function to update in your Supabase project** (Claude does it with your OK). On the **Debt** tab, **Loan setup** is now the one place a loan is set up, three ways. **From a term sheet or loan agreement:** upload the PDF there; Baywise reads it, shows each term beside what the asset holds with the words and the page it was read from, and changes nothing until you tick the terms and press Use; the file is put in the Document Library by itself. **Typed:** the loan's terms in one form (they have moved out of the asset's general inputs, which now point there). **A refinance: a new loan from a date.** The first loan is kept in the loan history and paid off on that date; the form shows the payoff, the prepayment cost, the closing costs and the **net proceeds to equity** before you save; a planned refinance can be changed, a closed one is the record. Cash Flow, the returns, Portfolio Debt, the covenant tests, the Risk Report, the reports and Home follow the loan in force on each date. On the **Underwriter**, the lender's term sheet can be read into the Underwriter's own loan fields. Reading a document uses the same service as Chat, for the people Chat is turned on for, and counts under the Chat spending limit. One sample asset carries a planned refinance (sample data version 32, loaded by itself).

**New in 1.2.20.** **The data service, finished.** **One database script to run, once** (`supabase/release_1_2_20.sql`). An upload from a data service now keeps **every market** of its files, so a new market needs no second upload: on **Market Data** each of your submarkets can be matched to a market at any time, and an owner can **remove a service's data** with one button. On the **Underwriter**, a pipeline deal has a **submarket and a zip code**; a submarket new to you is added and the service's market for it is suggested, used only after you say yes, and the **Market view** then shows there. An **exit cap rate below the market's** is flagged on Asset Summary, on Valuation and in a new section of the Risk Report. A **sold asset's valuations, files and lease documents are locked**, as its model has been since 1.2.7. **Every figure borrowed from a data service shows its source and the file's date.** Also: **Reset all** on Return Stress Testing, a **Loan setup** card near the top of the Debt tab, and on Home the **Asset Watch List sits ahead of Upcoming Events**. See §7.91.

**New in 1.2.19.** **Risk-adjusted return for each asset.** Return Stress Testing has a new card for the asset chosen: its **expected IRR** and the **spread of outcomes** from the 2,000 simulated outcomes the tab already draws, a **Sharpe ratio** (return over the risk-free rate, per point of risk) and a **Sortino ratio** (the same, counting only the shortfall below the target), a small chart of the outcomes, and the downside: the **chance of missing the target**, the **chance of losing money**, and the **IRR in the worst 5%** of outcomes. The risk-free rate starts at the average of the forward curve over the hold and the target at the business plan's IRR target; both can be typed. Asset level only, as you asked. See §7.90.

**New in 1.2.18.** **The bell curve against what happened, a replay of a real year, and how much rides on the sale.** On **Return Stress Testing**: each factor you move now has a second line of odds, **counted from history** ("4 of 101 yearly changes since 2001") beside the bell curve's; a table, **Has the bell curve held up?**, shows how often moves beyond 1 and 2 standard deviations really came; and **Replay a real year** sets every factor to what happened in 2005, 2008, 2009, 2020 or any of the five years before this one (they roll forward each January), with "Other" for any year with history and a "How this works" line saying why those years. On **Valuation**: "% of the value is the sale" is in **bold** in both DCF workings, and a new box shows **where the profit comes from**: income after loan payments, the sale above what was paid, and the loan paid down (also on Asset Summary). In the **Risk Report**: a new section, **Value at sale**, lists every asset by portfolio with the share of its DCF (10yr) value that is the sale; an asset is marked at 75% or more and a portfolio's value-weighted figure is in red at 85% or more, and you can change both lines. The **"internal" notes are gone** from every report, export and title, the risk report's watermark included. The titles read **CRE Intelligence and Analysis**, and §1 of this manual is rewritten. See §7.89.

**New in 1.2.17.** **Comps, grades and local cap rates from your data service.** What you uploaded in 1.2.14 now shows beside your own figures, read-only: the service's **sales comps** on the Comps tab for the asset's market, with one tap to copy a sale into the deal's own comps; its **rent comps** on Active Leasing, with one comparison line on the Rent Roll; and a **Market view** on Asset Summary for each asset: the market and submarket grades, cap rates for the market, submarket and zip code beside your exit cap rate, and the service's forecast beside your plan's rent growth. Each asset's submarket is found from its zip code. Nothing here changes an assumption, a value or a return (§7.88).

**New in 1.2.16.** **A new logo, a subtitle, and one header on every report.** The top bar has the new Baywise logo (the letter B, its two openings drawn as roll-up bay doors) and, under the name, **CRE Intelligence and Analysis**. The browser tab and a phone's home screen carry the same logo. Every PDF Baywise makes, the IC memos and all the reports, now has the same header in the top right corner of every page: the logo and name, the date the document was created, and its version (§7.87).

**New in 1.2.15.** **Two discounted cash flows on Value by method.** The discounted cash flow you had is now named **DCF (Remaining Hold)**: the years left in the asset's business plan, then the plan's sale. Its figures have not changed. Beside it is **DCF (10yr)**: ten years of cash flow from the date valued, then a sale at the end of year 10. The years the business plan holds are the Cash Flow tab's own; the years past the plan's sale date carry the same underwriting on. Both use one discount rate; the sale at year 10 has its own cap rate, which starts at the plan's exit cap rate. Either can be an asset's method (§7.84).

**New in 1.2.14.** **Market data from a data service, and Market Data in the Library.** Market Data has moved from Acquisitions to the **Library**, since Return Stress Testing, Valuation, the business plan and Dispositions all draw on it. On it, **Upload from a data service** takes Green Street's files as they come: the app says what each holds, pairs your submarkets with the service's markets, and keeps the matched markets' figures with your firm only. Their cap rate and rent growth history now drives the Return Stress Testing odds for each asset's own market. Details in §7.86.

**New in 1.2.13.** **History for stress testing.** Market Data has a new card at the bottom: the public history that now ships with Baywise (overnight interest rates from the New York Fed, and cost and rent indexes from the Bureau of Labor Statistics), your own history from your uploads, and the **source data** with one Excel file to check the app's figures against. The Return Stress Testing tab now measures a typical one-year move from that history where a public series exists (interest rates 150 bp, where the default was 120; construction cost 6.5%, was 8; operating costs 1.9%, was 5; rent growth 4.0 points, was 2) and says where every standard deviation comes from. Details in §7.85.

**New in 1.2.12.** **Odds on the Return Stress Testing tab.** Each factor you move now shows the odds of a move that large or larger in one year ("about 1 year in 44"), next to the standard deviations it showed before, with a word for it: **Plausible** (up to 1 standard deviation), **Unlikely** (over 1 and up to 2) or **Highly unlikely** (over 2). The whole stress gets two answers, because they are different questions: the odds of **a return this bad or worse, by any mix of moves** (from the 2,000-year simulation, which now runs by itself a moment after you move a factor), and the odds of **these moves all together**. Odds are for the direction that hurts, and the screen says plainly that they are a guide: bad years come more often than a bell curve suggests. The section has its own **How this works** link, and a **Reset** button at the top of the factors puts them all back to 0. **A fix (your decision, 12/1):** on an asset with a rent roll the vacancy slider had no effect on the return; it now takes its points as extra vacancy on gross rent each year, and the Risk Report's vacancy stress follows (§7.18). Also: on a phone the tab's heading no longer pushes the page wider than the screen. See §7.47. No database change, no new sample data.

**New in 1.2.11.** **Value by method.** The Valuation screen has a new card under the asset list: a value worked out by the app, by a method you choose for each asset, shown beside the value the asset carries. Four methods: **discounted cash flow** (the Cash Flow tab's own cash flows, discounted), **initial yield** (one year of NOI ÷ a yield, on the plan's NOI and on actual NOI), **term and reversion** and **hardcore** (both read the rent roll lease by lease). You set the rates; each starts from the asset's last appraisal and its business plan. All four show side by side, with the working one tap away, a table of how far the value moves if the rates move, a Worked value column in the asset list, an Excel export, a page in the valuation PDF, and Chat can answer from it. **It is an addition, not a change:** nothing on the rent roll or in an appraisal is touched, and the value carried, NAV and returns stay exactly as they were unless you press **Use for Q1** or **Use for Q3** on an asset, which enters the worked value as that quarter's internal value and can be taken off again. Q2 and Q4 stay the independent appraisal. See §7.84. **Also:** the "Internal: not for distribution" notes are gone from GP Economics, Operator Economics and Total Economics (every screen and report is for the firm's own use). No database change.

**New in 1.2.10.** **Chat.** The box at the top of every tab, "What can I help you with today?", now opens Chat over the screen you are on. Ask about your portfolios in plain words: which leases expire, what rent is past due, what a loan agreement says about recourse. Chat answers from **your firm's data in Baywise and its uploaded documents**, limited to what you can see yourself. Every figure names the screen it is from, as a link; a document answer gives the document's name, the page and a short quote; anything that is general knowledge is tagged **General knowledge**. Chat has **no web search and no outside connectors, and it cannot change anything**: a draft it writes is shown in full with **Copy**. Past chats are kept until you delete them and are private to each person. Only people an administrator has added on **Setup → Chat** see the box; the same card shows the month's cost against the monthly limit, and the model. At the limit Chat stops until next month and says so. Chat needs a one-time setup by an administrator: database script 17, the Chat function and an Anthropic key kept in your Supabase project (§12.2, step 3). See §7.83. **Also in 1.2.10 (you, 12/1): all reports are internal only.** The Performance Report has no letter (portfolio or asset; screen, PDF and Excel), and the red "Internal, not for distribution" box is gone from the Risk Report, as is the matching amber line on the Performance Report. Sample data version stays 27.

**New in 1.2.6.** **IC memos, made by the app.** On a Pipeline deal, **IC memo** opens the deal's memo page; on an asset for sale, **IC memo** on the sale does the same. There are four memos, each with its name as the heading at the top: **Preliminary Acquisition IC Memo**, **Final Acquisition IC Memo**, **Preliminary Disposition IC Memo** and **Final Disposition IC Memo**. A Preliminary and a Final have the same sections; any section that is **not finalized** is listed in a box at the top and marked on its own heading, with the reason. Every figure is the app's own (the Underwriter, the Pipeline deal, the Offers tab); the app writes the draft sentences and you edit them. **Loan quotes** for a purchase are kept on the same page: the Preliminary Acquisition memo runs each through the Underwriter and suggests which to pursue. A memo downloads as a **PDF** and an editable **Word** file; **Issue** freezes it, and the committee's decision is recorded on it. **Key terms to call out** of each offer letter show on the Offers tab and in the sale memo. **Closing Calendar** is now a tab of Dispositions as well as Acquisitions. **How this works** is on nine more tabs. See §7.75 to §7.77.

**Comps** (11/24; named Research until later on 11/24) holds two sections: the asset's **Acquisition Comps** (the Sales Comps tool, moved here from Asset
Management) and its **Third-Party** research
(§7.48). Both belong to the asset, not the fund.

**11/24 changes:** Fund Impact, Fund Summary, Fund Return and Fund Debt are now **Portfolio Impact**, **Portfolio Summary**, **Portfolio Return** and **Portfolio Debt** (a portfolio is a fund, joint venture or separate account; some, mainly separate accounts, hold one asset). A **Finance** area holds GP Economics; the Market area is now **Research**; Acquisitions → Research is now **Comps**. Sell/Hold Analysis moved to Dispositions (first, since
it leads to Start sale); Asset Summary is the first Asset Management tab;
**Unit Roll** is now **Rent Roll** and **Leasing** is now **Active
Leasing**; the Fund Plan tab is now **Plan vs. actual** on Portfolio Summary. New
fields: **Asset Manager** and, since 1.1.13, **Property manager** (Edit asset) and **Portfolio manager** (Edit Portfolio)
name the Owner on Home; **Ext. Notice** (Debt) and **Sub line
maturity** (Edit Portfolio) feed Upcoming Events; sale contracts and pipeline
deals carry P&S, deposit, hard money, due diligence, loan closing and
closing dates.

A group's header appears once it has tabs. Each fund carries a **type tag**
(Fund, Separate Account or Joint Venture), chosen in **New Portfolio Setup**
and editable in the portfolio's terms (**Edit Portfolio…**). It shows as a badge next to the fund's name on
Asset Summary, Valuation and Portfolio Return, in fund pickers (e.g. "Fund II ·
Separate Account") and on the valuation and business plan PDF covers. Portfolio
Return has an **All types** filter when there is more than one portfolio. The tag
is a label only: every type uses the same fund model. The Change Log opens from the **Change log** button
in the top bar, next to User manual.

**Acquisitions**

| Tab | What it does |
|---|---|
| **Underwriter** (named Quick Underwrite until 11/22/2026, then Deal Screener until 1.1.25) | **Pipeline Deal** dropdown (1.1.6, §7.61): every deal on the Pipeline, grouped **Active** and **History**; picking one not screened yet builds its model from the Pipeline figures; **Portfolio Impact →** and **Comps →** open on the deal; passed deals are read-only and closed deals point to their asset. The fast NOI-driven model: price, closing costs, year-1 NOI and growth, hold, exit cap, loan (LTV, SOFR + spread, IO, 3+1+1 term, extension fee), a one-line rate cap summary (the cap itself is set on the Debt tab), AM / PM / CM fees, forward curve controls. When the deal is **linked** (the default), these inputs drive every other tab. **Since 1.2.3: Quick | Detailed.** Detailed builds the NOI from the rent roll, leasing assumptions, expenses, recoveries and the property tax reassessment, in five sub-tabs (Summary, Property, Rent roll, Leasing, Expenses); see §7.72. |

**Asset Management**

| Tab | What it does |
|---|---|
| **Asset Business Plan** | **Four sub-tabs since 1.2.1: Plan · Leasing · Capital · Photos and map.** **Market check** (1.1, §7.57): the plan's exit cap, lease-up rents, vacancy and rent growth against the asset's submarket, flagged at the portfolio's levels. The asset's business plan by revision (§7.30): thesis and strategy, KPIs vs target, leasing plan unit by unit, capital plan (spent vs budget), operating, financing and exit plans, milestones (late ones flagged; open ones on Leases → Critical dates), risks and a hold / sell / refinance recommendation. **Create business plan (revision 1)** seeds it from the IC memo and the closing model and locks the closing budget; **Edit plan** → **Save as revision n** (revision 1 never changes); **Compare with** any revision; a banner offers a new revision when the rent roll, loan, exit or capex budget changes. **Import actuals** (monthly income statement, CSV or Excel, for the whole fund) and **Budget vs. plan vs. actual** by month, quarter, year to date or since closing, in $ and $/SF, flagged amber / red over the threshold, with a comment per line. **PDF** (any revision) and **Excel**. Portfolio Return shows NOI vs budget by asset. Below the plan: **photos** (caption, date, order, cover), a **location map** (Google Maps, map or satellite) and a **floor plan** (uploaded image with unit boxes colored by lease status, or a schematic), where vacant units can be **demised** or **combined** (§7.31). |
| **Asset Summary** | One row per asset in a fund, with a Details panel per asset (leases, terms, year-by-year cash flow, returns, valuation history, capital activity). A **Leases abstracted** column (e.g. 3 of 4) and the Details' leases line (WALT, next critical date, risk flags, Open Leases tab) come from the Leases tab when signed in. Columns: status, dates, SF, price, loan, equity, funding, underwriting (NOI, caps, exit value, IRR, multiple, CoC, DSCR) and latest valuation (fair value, NAV, unrealized gain, TVPI), with fund totals. Sortable; Excel export; click an asset to open it. Details also has **Underwritten vs. actual** (freeze a baseline; by-year and returns comparison, the IRR gap by cause, Excel and a PDF report; §7.32). |
| **Rent Roll** | Unit-by-unit rent roll and leases: generate, edit, or import a CSV or Excel rent roll (**Download template** / **Download Excel**). Summary tiles (units, leased, occupancy, WALT, in-place vs market rent, rent rolling in 12 months), lease expirations by year, critical dates for the next 12 months, tenant industries by **SIC code**, and **▸ Lease details** per unit (dates, deposit, guarantor, recoveries, renewal and termination options, other rights, notes). See §7.19. The rent roll drives the cash flow only while the deal uses rent-roll NOI; under Direct NOI it is reference data. **Rent delinquency** (below the roll): upload Yardi's aged receivables each month (§7.29); a red **$ late** badge marks units with past-due balances and **⚠ estoppel** marks units whose estoppel differs from the lease. |
| **Leases** | Lease documents for each asset, stored privately in the database. **Add a lease**: tenant, the rent roll unit(s) it covers, and its PDFs (base lease first, then amendments; drag to reorder; each marked Lease, Amendment or Other). Each lease card lists its documents (click to open; links last an hour), with **+ Add documents**, **Edit tenant / units** and **Delete lease**. **Abstract with Claude** makes a prompt (1-hour document links, the Model Fund I template) for a Claude session with the CREparser connector and saves the finished abstract; **View abstract** shows key terms by group, rent schedule, critical dates and risk flags, each with its clause, quote and a link to the PDF page, and amended terms with their earlier value (§7.24). **This asset / Whole fund** switches between the selected asset's leases and every lease in its fund. Viewers can open documents and abstracts; owners and editors can change them. **Apply to rent roll** compares the abstract with a rent roll unit field by field (tick the fields to change) or adds a new unit prefilled from it, shows the effect on units, occupancy, WALT and mark to market before you apply, marks the lease "Applied to rent roll" and logs each field as from the abstract (§7.25). A flag on each abstracted lease shows whether its unit matches the lease, differs (which fields) or is not on the rent roll yet. **Critical dates** and **Risk flags** (views at the top, for this asset or the whole fund) list every deadline and flagged clause from the abstracts, filterable, with Excel export and a printable **Abstraction report (PDF)** (§7.26). **Tenant credit** on each lease holds credit reports and tenant / guarantor financial statements with key figures and flags (owners and editors only; §7.27). Needs sign-in. |
| **Tenant Credit** (1.1.8) | The credit review of every tenant, one asset or all: latest credit record, score vs. threshold, status (Weak / Watch / Missing / OK), flags, rent 60+ days late, review due at renewal; **Add credit record**, **Flag credit change**, **Clear flag** (§7.62). Prospects need a credit screening on Active Leasing before they can be marked Signed. |
| **Valuation** | **Market check** (1.1, §7.57): each asset's latest mark cap rate, rent, vacancy and growth against its submarket, flagged at the portfolio's levels. Quarterly fair value for each fund asset: Q2/Q4 appraisals, Q1/Q3 roll-forward, appraisal schedule, asset NAV and interim returns, each asset's quarter-over-quarter value change for the last four quarters ($ and %) with each asset's planned exit cap, a PDF report of valuation adjustments and their effect on returns, import and export of marks. (Fund NAV and the fund's gross / net LP interim returns and value change are on Portfolio Return.) |
| **Comps** (Acquisitions) | **Acquisition Comps** (the Sales Comps tool): import CoStar / Crexi / broker exports or add comps by hand. Filters, time and per-comp adjustments, statistics, a comparison with your deal, and a button that sets your exit cap from the comps. Each asset keeps its own comps. **Third-Party**: the reports the underwriting used (market reports, appraisals, BOVs, rent surveys, environmental, PCA, credit, zoning), each a PDF or a link with a summary of what it supports; Excel and PDF (§7.48). |
| **Debt** | In this order since 1.2.22 (§7.93): the live rates, the asset's heading, then **Loan setup** (1.2.21, §7.92: the loan history; the terms read from a term sheet or loan agreement, or typed; a refinance as a new loan). Loan sizing (LTV, DSCR, LTC and debt-yield limits; the smallest wins; DSCR 1.25×, LTC 75% and debt yield 8% are on by default), **rate cap** (initial strike, cap term, renewal strike, market or manual pricing, and the full schedule: each hold year's SOFR and all-in strike, each cap's cost and the institution that wrote it; §7.5), rate schedule, covenant tests by year, TI reserve. The live NY Fed SOFR and forward-curve panel is at the top of this tab. |
| **Cash Flow** | Sources and uses, annual cash-flow statement, levered vs. unlevered returns, cumulative cash chart, peak equity and payback. |
| **Asset Return** | Deal returns, projected cash-on-cash yield by hold year (§7.21), the deal-level LP/GP waterfall and a comparison with the other saved deals. IRR, equity multiple, year-1 cash-on-cash and DSCR turn red below 14%, 2.0x, 7% and 1.25x (hover for the threshold). The waterfall summary shows **GP profit** (GP distributions − GP equity: upside above capital returned; formerly "GP Promote"), **GP promote** (GP distributions − the GP's share of equity × all distributions: upside above its pro-rata share) and **GP ROE** (GP profit ÷ GP equity, total, not annualized). Example: GP 10% of equity ($1.0M), the deal distributes $20M, the GP gets $2.6M: GP profit $1.6M, GP promote $0.6M, GP ROE 160%. Removed in 1.2.1 at your request (11/30, "that is covered elsewhere"): the **Annual Distributions** table (LP and GP by year) and **Projected fee revenue** (with its Excel export). A portfolio's distributions by year are on Portfolio Return (Cash flows) and Distribution Analysis; fee revenue by year is on GP Economics. The split by year for one asset, and one asset's fee present value, are no longer shown. |
| **Return Sensitivity** | Two-way IRR / multiple / cash-on-cash grids on any two of: exit cap, rent / SF, purchase price, NOI growth, year-1 NOI. |
| **Sell/Hold Analysis** | For each fund asset on a decision date: sell now, hold to a later year, or refinance and hold. Forward IRR and forward multiple of holding, spread to the fund's hurdle, NPV versus selling, total IRR and equity multiple since purchase, breakeven exit cap, and a suggested decision (§7.23). **Whole fund** sets a decision per asset (or **Use suggested decisions**) and compares the fund's returns with the base plan, including net LP TVPI, LP DPI by the end of the fund's term and GP promote. **All assets** changes every hold at once (each hold ± years, or every asset to one year); holds past the fund's final extended term are capped with a note, and sales past the term are flagged as needing an extension (§7.33). Scenarios can be saved and reloaded. Excel export. Each hold or refinance row's **Sale value** is the projected value at that row's sale date (that year's NOI ÷ the exit cap rate); **Sell now** uses the next 12 months' NOI. The two forward IRR bar charts at the bottom show whole since 1.2.2 (their labels were cut off). |

**Portfolio Management**

| Tab | What it does |
|---|---|
| **Portfolio Summary** | One page of key facts about a fund: key dates, capital raised / called / deployed / available, every key term, legal entities with an ownership chart, org chart and formation document uploads, links to the tabs that hold the rest; fact sheet (PDF) and Excel (§7.38). |
| **Plan vs. actual** (on Portfolio Summary; the Fund Plan tab until 11/24) | The fund's frozen plan (and re-forecasts) against actuals to date and today's forecast: capital called, deployment, distributions, DPI, NAV, projected returns vs. targets, GP promote, a cumulative chart, attribution by asset and cause; Excel and PDF report (§7.33). |
| **Portfolio Return** | **Four sub-tabs since 1.2.1: NAV · Returns · Capital · Cash flows** (see "Sub-tabs" above). **Fund terms** (final close, investment period, term, extensions) at the top of each fund card, under its name (1.1.6). Funds: cost of capital against the fund's hurdle rate (default: its pref; §7.22), fund expenses and fund cash (§7.20), projected cash-on-cash yield (§7.21), fund terms (upload or edit), the asset roster and timeline, gross / net fund / net LP IRR and multiple, quarterly income distributions, the dated waterfall, the subscription line, and capital called / dry powder. At the top: **Fund NAV and interim returns** (fund NAV, gross and net LP interim IRR / TVPI / DPI for the As of quarter, and the fund's quarter-by-quarter totals; moved from Valuation on 11/23), with a link to the Valuation tab for the marks and the valuation PDF. Then **Underwritten vs. actual + projected**: each asset with a frozen baseline ranked by IRR gap (§7.32). |
| **Distribution Analysis** | Each quarter's distributable cash: asset cash (Yardi upload or entered; projected where none is entered, labelled), less reserves, committed TI / capex and 3 months of asset expenses; fund cash less 6 months of fund expenses; less any sub line repayment. Choose the distribution (% or amount), LP / GP split per the waterfall, yield on LP contributed capital and NAV, last 4 quarters; save a proposal and record it as paid; Excel and PDF (§7.34). |
| **Return Stress Testing** | Opens on the answer: the IRR under the stress, its change and its odds (1.2.35, §7.106). Sliders for vacancy, rent growth, interest rate, exit cap, opex and construction overruns. Shows base vs. stressed results for the deal and the effect on the portfolio IRR. Each factor moved shows its odds from the bell curve and, with 15 years of history, counted from history; **Replay a real year** sets the factors to what happened (1.2.18, §7.89). |

**Library**

| Tab | What it does |
|---|---|
| **Documents** | **Document Library** (user, 11/24; §7.53): every portfolio- and asset-level document and lease across the firm, grouped by portfolio, with filters, counts, upload by type and a **Workflow tab** column (last) linking to where each document is used. **Open** on a row shows its card. Deal and fund documents (§7.28): offering memo, rent roll, T-12, LOI, PSA, final IC memo, acquisition and disposition closing statements, insurance certificates (owner and tenant) and the fund's LPA and PPM. **Review with Claude** makes a prompt for a Claude session with the CREparser Deal Review connector (validators for nine types: OM, rent roll, T-12, LOI, loan agreement, appraisal, estoppel, CAM and billing; the others are read and checked locally); **Save abstract**; **View abstract** shows each value with its quote, page link and status; **Apply** compares the model with the document field by field (tick and apply; each change logged as from the document; a badge stays on fields not taken). Rent roll: merge or replace units. OM: **New deal from this OM**. IC memo: approved vs current and a conditions checklist. Insurance: **Check coverage** against the tenant's lease. LPA / PPM: fund terms and investment limits. Estoppel, CAM reconciliation and billing: **Check** against the leases and the rent roll (§7.29). The LPA and PPM upload has an **Assign to fund** picker, and each LPA/PPM card can be moved to another fund. Deadlines go to Leases → Critical dates. Owners and editors change; viewers read. |
| **Change log** (header button, next to User manual) | Every change to deals, fund terms, capital activity, valuations, comps and the forward curve: when, who (your signed-in email), what, from → to. Filter, search, export to Excel. |


**Asset dropdown.** The tabs that show one asset have an **Asset** dropdown
at the top: Comps, Sell/Hold Analysis, Asset Business Plan, Rent Roll,
Leases, Tenant Credit, Active Leasing, Debt, Cash Flow, Asset Return, Return
Sensitivity and the four Property Management tabs. It is grouped by
portfolio and lists every open deal; choosing one switches the asset on
screen, and **Edit inputs** next to it opens the Asset inputs panel. With
more than eight assets a **Find…** box sits beside it. (Underwriter has its
own **Pipeline Deal** dropdown instead, §7.61.) Saved fund snapshots
(**Add to Fund** copies) are listed under "Saved snapshots"; choosing one
opens it as an editable deal and takes it off the saved list, so the fund
still counts it once. Return Stress Testing keeps its own asset dropdown.

**Location.** The Property section of the inputs has **Location** (street
address, city, state, ZIP). The Asset Summary shows city and state. Model
Fund I's twelve assets have fictional addresses in California, Nevada,
Washington and Texas, matching the sample leases (`docs/sample-leases`);
data saved before locations existed gets them when it opens.

**Units.** The Property section of the inputs has a **Units** field. When a
deal has a rent roll, the count comes from the rent roll instead.

**Linked deals.** A linked deal's Underwriter inputs are mapped onto the
full model (`toMainInputs`, §7.3), so every tab analyses the same deal.
Edits to the same fields in the Asset inputs panel are overwritten by the
next Underwriter edit. Unlink the deal to edit the full model directly.

**Funds and the Fund field.** A deal belongs to the fund named in its Fund
field.
- **Matching:** names match regardless of capitals or extra spaces, so
  "Model Fund I" and "model fund i " are one fund. The sample fund's former
  name, "Light Industrial Fund I", is merged into Model Fund I, and so is
  "Fund I", the separate fund the test scenario used to create. Data
  saved under any of these names is cleaned up when it loads. (Because of
  this, a fund can't be named "Fund I"; use another name.)
- **Open deals with no fund:** these (for example after **Remove** in a fund's
  roster) are listed on Portfolio Return with an **Add to fund** button.
  Until then they are left out of fund returns, attribution, capital
  activity, valuations and the asset summary.
- **Capital activity Purpose list:** shows this fund's assets first, then
  every other property in your firm.

**Sample portfolio.** The app opens with "Model Fund I": nine
illustrative light-industrial assets (§7.13). Sample material loads by
itself: when a release adds some, it is added the next time an owner opens
Baywise, with no clicks (§7.13). The **Sample data (test) ▾** menu is for
loading or clearing it by hand. It is on the **⚙ Setup** page, in **Firm data and people** (1.2.4; at the
right of the Setup & Maintenance row before that, and under ⋯ until
1.1.11) and is shown to administrators only (signed out it shows too, but every
action is blocked). Each action has a warning and a
confirm, because it changes the firm's data for everyone and is logged in
the change log. There are 14:

| Action | What it does |
|---|---|
| **Load Model Fund I** | Rebuilds the nine sample assets (edits to them are lost) with everything below: plans, actuals, prospects, marks and market data, construction data, documents, pipeline deals, tenant credit and aged rent |
| **Add drawn photos to the sample assets** | Four drawn photos (front, truck court, interior, street; the front is the cover) and a drawn floor plan with its units boxed, on each sample asset that has none. Fictional drawings, not photographs; edits are kept |
| **Add risk test data to the sample assets** | Made-up lenders, rate cap providers and environmental entries, where empty |
| **Add sample documents** | The fictional Model Fund I documents with their abstracts, into the Document Library; skips any already there (§7.58) |
| **Add sample business plans** | A business plan and monthly actuals for each Model Fund I asset (§7.59); plans you made are kept |
| **Add sample prospects** | A leasing pipeline for each Model Fund I asset, leasing managers and rent comps where an asset has none (§7.60); yours are kept |
| **Add sample marks and market data** | A submarket for each Model Fund I asset and quarterly marks after each asset's first six months; yours are kept |
| **Add sample GP partners** | Two outside GP partners of Model Fund I and their agreements, waiting to be checked in Finance → GP Partners (§7.64) |
| **Add sample tenant credit and aged rent** | Credit records, a credit-change flag, prospect screenings and an aged receivables report (§7.62); yours are kept |
| **Add sample comps** | Sales comps (Comps) and rent comps (Active Leasing) for sample assets with none (§7.54) |
| **Add sample pipeline deals** | Three deals (under contract, LOI, screening) on the Pipeline; deals already there are not changed |
| **Add construction test data** | TI and capital jobs with invoices for the sample assets; replaces earlier sample jobs |
| **Load test scenario** | Adds three test deals to Model Fund I (below) |
| **Clear test data** | Removes every sample and test deal; your own deals are not touched |

The sample joint venture and separate account (§7.13) have no menu action:
they come with the automatic load.
**Load test scenario** adds three more saved deals to Model Fund I, all closed after the fund's
final close: Eastside Distribution Hub (5/29/26), Northgate Flex Center
(8/31/26) and Riverside Commerce Park (10/30/26), for twelve assets.
(The former opening deal "Light Industrial (30k SF)" and the test deal
"Small Bay Industrial — Phase I" were removed from the sample and test
data; data saved earlier drops them once when it opens.)

**NOI source.** Every Model Fund I asset, and every new deal, runs on
**rent-roll NOI**: the cash flow is built from the rent roll (§7.1). Direct
NOI (an entered year-1 NOI and growth rate) is still available per deal
(NOI Source in the deal inputs, or linking the deal to Underwriter).

**Rent rolls and mark to market.** Every Model Fund I asset has a rent roll
(`lib/sampleRentRolls.js`):
- **Units:** the asset's unit count, about 90% leased (or 1 − the asset's
  vacancy), sizes split evenly, fictional tenants (each with a business
  and an SIC code, §7.19), lease ends staggered over the next five years.
- **In-place rent:** from the asset's current income (year-1 NOI ÷ leased SF
  for direct-NOI assets; its rent/SF otherwise), ±5% by unit.
- **Market rent:** set 20–40% above in-place (each asset has its own target
  in that range), so **mark to market** (market ÷ in-place − 1) is 20–40%.
- **The nine sample assets** were moved from direct NOI to rent-roll NOI and
  unlinked from Underwriter (loan, cap, fee and exit terms unchanged).
  Each rent roll is **calibrated to the asset's former NOI path**:
  - about 80% of leases roll 6–24 months after purchase, the rest at 36–48
    months, so most income re-prices during the 4-year hold;
  - in-place rents are scaled so year-1 NOI matches the former year-1 NOI;
  - market rent is solved so the final hold year's NOI matches the former
    exit NOI.
  Reproducing the original 20–35% a year NOI growth needs a mark to market
  of about **86–195%** on these nine assets (Harbor Light 86%, Canal Street
  97%, Granite Ave 108%, Airport Flex 113%, Mill Creek 140%, Lakeshore 159%,
  Route 9 160%, Southpoint 176%, Ridgeway 195%). Asset IRRs stay within
  about 1.5 points of the direct-NOI figures (re-leasing costs and downtime).
- **Eastside, Northgate and Riverside** were already on rent-roll NOI; their
  market rent is 20–40% above in-place and raises rents on rollover.
- Data saved earlier gets these once when it opens (`rentRollModel`, then
  `noiModel` for the rent-roll NOI switch and calibration), saved as a new
  version. Vacancy, occupancy and WALT in the Asset Summary come from
  the rent rolls and update whenever a unit's status changes or a unit is
  added.

**Acquisition dates and the fund terms.** Every fund asset needs an
acquisition date: it places the asset's cash flows in the fund's timeline.
- **Where to set it:** Underwriter for linked deals; **Acquisition
  date** in the deal inputs' Property section for unlinked deals.
- **Missing date:** the fund assumes the asset was bought at its final
  close. The field turns amber, and the Asset Summary lists the asset and
  marks its date with *.
- **Fund terms check:** the Asset Summary also lists any asset bought after
  the investment period ends (final close + investment period) or exiting
  after the fund term ends (final close + term, before extensions).
- **Model Fund I** (final close 12/31/25, 2-year investment period, 5-year
  term): all 12 assets were bought between 1/30/26 and 11/13/26 and, on
  4-year holds, exit in 2030, inside the term (12/31/30).

**Hold period.** Every deal defaults to a **4-year hold**: new deals, the
nine sample assets and the three test-scenario deals. Change
it per deal under **Hold** (Underwriter, for linked deals) or **Hold
Period** (deal inputs, for unlinked deals). Deals you already have keep the
hold they were saved with, except sample and test-scenario deals still on an
earlier default hold, which move to 4 years when the firm's data opens.

---

## 3. Claude skills and connectors

The app itself does not call Claude or any Claude connector. Claude (in
Claude Code) built and maintains it, using the tools below.

### Connectors (MCP servers) used to build the app

| Connector | What it was used for | Tools called |
|---|---|---|
| **GitHub** | Opening, updating and merging pull requests; checking the test runs and their logs; checking that a release was published. | `create_pull_request`, `update_pull_request`, `merge_pull_request`, `pull_request_read`, `list_pull_requests`, `actions_list`, `actions_run_trigger`, `get_job_logs`, `get_latest_release`, `get_release_by_tag`, `list_tags`, `add_reply_to_pull_request_comment` |
| **Claude Code Remote** (cloud session tools) | Creating the cloud environment that allows `pensford.com` and `markets.newyorkfed.org`, watching pull requests, and scheduling check-ins. | `create_environment`, `get_environment`, `update_environment`, `create_session`, `create_trigger`, `get_trigger`, `list_triggers`, `update_trigger`, `delete_trigger`, `send_later`, `subscribe_pr_activity`, `unsubscribe_pr_activity`, `read_documentation`, `list_computer_folders` |
| **Supabase** | Checking the database against `supabase/setup.sql`, running Supabase's security advisor (§12.5), and creating the first database workspace, "Model Fund I" (§12.9). Since 11/25 (user's choice; all data is test data): **reading** the live firm data to check features against it, and **writing** sample data only when the user asks, each write stamped "Claude (sample data, on request)", version-checked and logged in the audit log. New tables, types and policies stay in `supabase/*.sql` for the user to run. One exception, at the user's request (11/27, "shut the restriction off"): Claude put the two document read rules back as `deal_documents.sql` has them and removed two helper functions, after a draft of the 1.1.15 script had restricted them (§12.5). | `list_projects`, `list_tables`, `execute_sql`, `apply_migration`, `get_advisors`, `search_docs` (1.2.10: Supabase's own documentation, for how a function gets the project's public key and how its secrets are added; nothing in the project was read or changed), `list_edge_functions`, `deploy_edge_function` (both 12/1, after 1.2.10 was built: see the note under this table) |
| **Vercel** | Setting up hosting in 1.1.7: getting access to the team, checking the project's environment variable names (never their values) and checking that deployments were Ready. On 11/27, when a browser still showed 1.1.20 after 1.1.22 went out: checking that the 1.1.21 and 1.1.22 production builds were Ready and that `baywise.baysidecre.com` pointed at the 1.1.22 build (it did; the browser was showing a cached page). Read-only. | `authorize_team_access`, `filter_project_envs`, `list_deployments`, `list_aliases`, `search_vercel_documentation`, `get_project` (1.1.25: how to turn on Web Analytics; reading the project's settings) |
| **OloLand** | Early in the project: listing deals and running a CRE debt-sizing check on the deal, to cross-check the loan sizing. | `list_deals`, `run_cre_debt_sizing` |
| **CREparser Lease Abstraction** | Reading the fictional sample leases and validating their abstracts (§7.24); saving the "Light industrial (Model Fund I)" export template. Not used in the app's calculations. | `lease_prepare_upload`, `lease_open_upload`, `lease_read_pdf`, `lease_read_pages`, `lease_search_text`, `lease_combine_pdfs`, `lease_validate_abstract`, `lease_show_abstract`, `lease_save_template` |
| **CREparser Deal Review** | Checking the account and its plan. Its validators were **not** run on the sample deal documents: their abstracts are written by script from the fund and marked "Sample (fictional)", not connector-validated (the app shows that badge). A user can validate their own documents with it (§7.28). | `cre_account` |
| **FactIQ** | Searching for SOFR data series while choosing a live rate source. The app uses the NY Fed API instead (§5). | `search_series` |
| **Context.dev** | On 12/1, by the research agent checking free public data sources for the stress factors (§3 Agents): reading the public pages of FRED, the Bureau of Labor Statistics, the Treasury, the Federal Reserve Board, the Census Bureau and Nareit, which this session's own network would not open. Public pages only; nothing about your firm was sent. Not used by the app. | `web-scrape` |

The tool names are the ones recorded in the build sessions. Many more
connectors are installed in the Claude Code environment (finance, legal,
design and others), among them Acquirepad, Corbis, Gamma, RiskModels and
TradingCalc, which show in Claude Code's tools panel; none of them was
called for Baywise (checked against the session record, 11/27 and again
for 1.1.27, 1.1.28, 1.1.29, 1.1.30, 1.1.31, 1.1.32, 1.1.33, 1.1.34, 1.1.35, 1.1.36, 1.1.37, 1.2.0, 1.2.1, 1.2.2 and 1.2.3; no new connector or skill was used in any of them,
and the live database was only read; for 1.1.31 that reading included its rules and settings, for the security review, and two cloud-session tools the record shows were called earlier, `read_documentation` and `list_computer_folders`, were added to the table; for 1.1.33 the one change to your firm's live data is yours to run, at your request of 11/29: `supabase/model_fund_capital_activity.sql` clears the capital activity rows typed by hand on Model Fund I so the sample's own take their place) and none
is listed in the table. Claude also used its built-in tools (reading and editing files,
running commands and tests, web search and web fetch), which are not
connectors. This table is updated with each release.

**Chat's setup on the live project, 12/1 (after 1.2.10 was built).** Once you had run `release_1_2_10.sql`, Claude read the project to confirm it had landed (`list_projects`, then one read-only `execute_sql` on the database's own catalogue: the four Chat tables with row security on, and the two Chat functions), and `list_edge_functions` showed no function yet. **At your request** ("Please add the chat function to supabase for me") Claude then added the Edge Function `chat` with `deploy_edge_function`, from the repository's two files as tested, with **Verify JWT** on. The record of what was sent was compared with the repository's files (identical), and the function was checked to answer (a browser's pre-flight request is accepted; a request with no sign-in is refused). Claude never saw the Anthropic key: you created it, saved it as the secret `ANTHROPIC_API_KEY` and set the $20 monthly limit yourself. No row of your firm's data was read or changed. **After 1.2.10 went live** you turned Chat on and asked its first question (leases expiring in the next 12 months), which it answered. Claude then ran two more read-only `execute_sql` queries: the month's Chat usage (one question, two requests to Anthropic, about 4 cents, and one saved chat; no chat text was read), and how many loan, appraisal, offer and sale documents in the Library have a PDF, to suggest a document question.

**Changes to the live database on 11/22 to 11/25.** In those days Claude
also changed the live database through the Supabase connector: tables were
created, sample rows were added and three test leases were deleted. The
owner confirmed on 11/28 that those changes were made at the owner's
request.

### Skills loaded while building

| Skill | Purpose |
|---|---|
| `ololand-dd:real-estate-diligence` | Real-estate underwriting conventions for the deal set-up. |
| `creparser-leases:lease-abstraction` | Lease abstraction workflow (start of the project). |
| `dataviz` | Chart design for the Cash Flow tab (colors, marks); on 12/1, for the Custom Report's chart of one measure by asset (1.2.9). |
| `ui-design-review:review` and `ui-design-review:ui-review` | The ease-of-use review of the screens behind the 1.1.11 polish patch. |
| `update-config` | On 12/1, at your request ("can I allow you do query external data all the time rather than having to approve each one?" ... "yes"): the rules for adding an allow-list to `.claude/settings.json`, so read-only look-ups of named public data sites do not ask each time. |
| `claude-api` | Reading Anthropic's current list prices on 12/1, for the cost estimate of Chat sent to you that day. For 1.2.10, read again before the Chat function was written: the model names, the request's shape, how a conversation must be continued, documents and page quotes, and the errors to tell apart. |

This is every skill called in the build sessions, checked against the
session record on 11/27 and again on 12/1 (1.2.8, and for 1.2.11: no new
skill, agent or connector beyond the two Supabase tools noted above).

### Agents

- **Explore** — on 12/1 (1.2.9), read-only, to list which existing
  functions hold each figure the new report tables read.
- **general-purpose** — on 12/1, once, web only: to check which free public
  data series exist for the six stress factors (interest rates, Treasury
  yields, construction costs, operating costs, industrial rents and property
  prices), how each is reached, and what its terms allow. It read the
  providers' own pages (through the Context.dev connector where this
  session's network blocked them) and called the New York Fed's public API
  directly. Its findings are in the plan, for the market history release.
- **web-fetch** — used to read the Pensford pages while working out how to
  get the forward curve and cap prices. On 12/1 (1.2.10), twice: to re-read
  Anthropic's public pricing page (the prices in `release_1_2_10.sql` match
  it), and to read its pages on making a key and setting a spend limit.
- **1.2.0** — no agent, skill or new connector. The session record shows five
  connector calls, all for the pull request: GitHub `create_pull_request`,
  `pull_request_read` and `update_pull_request`, and the cloud session's
  `subscribe_pr_activity` and `send_later`. The
  `update_pull_request` call was refused, because the GitHub connector was
  switched off for the firm's account part-way through the session; the pull
  request's title and description were then updated, and its test runs read,
  with the `gh` command line instead, which is a built-in tool and not a
  connector. The live database was not read or changed, and the release has
  no database script. (Two tools were listed twice in the table above; the
  repeats were removed.)
- **1.2.1** — no agent, skill or new connector. The session record shows
  three connector calls, all cloud-session tools already in the table:
  `send_later` (a check on 1.2.0's test run before its merge),
  `delete_trigger` (removing that check once the merge was done) and
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request itself was opened and read with the `gh` command line, a built-in
  tool. Web search (built in, not a connector) was used twice on 11/30 to
  look for example investment committee memos, for 1.2.3. The live database
  was not read or changed, and the release has no database script.
- **1.2.2** — no agent, skill or new connector. The session record shows
  one connector call, a cloud-session tool already in the table:
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request was opened and its test runs read with the `gh` command line, a
  built-in tool. The live database was not read or changed, and the release
  has no database script.
- **1.2.3** — no agent, skill or new connector. The session record shows
  one connector call, a cloud-session tool already in the table:
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request was opened and its test runs read with the `gh` command line, a
  built-in tool. The live database was not read or changed, and the release
  has no database script.
- **1.2.4** — no agent, skill or new connector. The session record shows
  one connector call, a cloud-session tool already in the table:
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request was opened and its test runs read with the `gh` command line, a
  built-in tool. The live database was not read or changed, and the release
  has no database script.
- **1.2.7** — no agent or new connector; one skill, `claude-api` (now in
  the skills table), called on 12/1 to read Anthropic's list prices for the
  Chat cost estimate. The session record shows three connector calls, both
  tools cloud-session tools already in the table: `subscribe_pr_activity`
  (watching this release's pull request) and `unsubscribe_pr_activity`
  twice (ending the watch on 1.2.6's pull request and, after the merge, on
  this one). Corrected in 1.2.8 against the record: the entry first listed
  only the first call. The pull request was opened with the `gh` command
  line, a built-in tool. The live database was not read or changed. The
  release has one database script, `supabase/release_1_2_7.sql`, which you
  ran on 12/1; Claude tried it on a throwaway Postgres on its own machine,
  with the earlier scripts, not on the firm's database.
- **1.2.8** — no agent, skill or new connector. The session record shows
  one connector call, a cloud-session tool already in the table:
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request was opened with the `gh` command line, a built-in tool. Claude
  read the Supabase project's public sign-in settings once, with a plain
  web request and the publishable key (which providers are on, and that new
  sign-ups are off); that page holds no firm data. The live database was
  not read or changed, and the release has no database script. After the
  merge the record shows one more call, `unsubscribe_pr_activity` (ending
  the watch on this pull request).
- **1.2.9** — one skill and one agent, no new connector. The session
  record shows the `dataviz` skill (the Custom Report's chart) and one
  **Explore** agent (read-only: it listed which existing functions hold
  each figure the new report tables read, so none is worked out twice),
  and one connector call, a cloud-session tool already in the table:
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request was opened with the `gh` command line, a built-in tool. The live
  database was not read or changed, and the release has no database script.
  After the merge the record shows one more call, `unsubscribe_pr_activity`
  (ending the watch on this pull request).
- **1.2.10** — one skill, one agent and two connectors already in the
  tables, with one tool new to each table's list. The session record shows:
  the `claude-api` skill (read before the Chat function was written); two
  **web-fetch** agents (Anthropic's public pricing page, to re-check the
  prices the database script charges; and its Console pages on making a key
  and setting a monthly spend limit, which showed that a limit you set
  yourself is answered differently from Anthropic's own cap, so the function
  now reads both); Vercel `search_vercel_documentation`
  once (whether Vercel could run the Chat function beside a site of plain
  pages; the answer led to Supabase instead); Supabase `search_docs` once
  (documentation only); and the cloud-session tools `send_later` and
  `delete_trigger` (a check-in after 1.2.9's merge, removed a minute later
  because the work carried on by itself) and `subscribe_pr_activity`
  (watching this release's pull request). Anthropic's documentation pages
  were also read with the built-in web tools. The pull request was opened
  with the `gh` command line. **The live database was not read or changed,
  and nothing was deployed to the Supabase project:** the release has one
  database script, `supabase/release_1_2_10.sql`, for you to run, which
  Claude tried on a throwaway Postgres on its own machine. Claude never saw
  an Anthropic key; none exists in the repository.
- **1.3.2** — the same session (the night of 12/3). New in the record
  since the entry below (counted from the session record when this was
  written): one **agent** (`Agent`, general-purpose), which wrote the
  "How this works" notes for 33 pages and their matching manual text;
  Claude checked its work with the tests. `subscribe_pr_activity` once
  more (this release's pull request). No skill and no other connector.
  The live database was not read and not changed.
- **1.3.1.2** — the same session (the night of 12/3). New in the record
  since the entries below (counted from the session record when this was
  written): Supabase `get_project` once and `get_organization` once, at
  your request ("is it a quick review? if yes let's do it now"), to read
  the project's plan (Pro), region (US East) and status; no firm data was
  read. The cloud session's `subscribe_pr_activity` once more (this
  release's pull request, #190) and `send_later` once more (a check-in
  on its tests). One **agent** (`Agent`, general-purpose) was used earlier that
  night for 1.3.2's "How this works" notes, which are not in this
  release. No skill. **Changes to the live project, at your request.**
  You ran `supabase/release_1_3_1_2.sql` yourself and then wrote "you add
  the backp files functino": Claude added the Edge Function `backup-files`
  with Supabase `deploy_edge_function` (once, Verify JWT off) after
  `list_edge_functions` (once). Claude then checked the setup with
  `execute_sql` (twice, read-only, counts only; the first had a mistake
  in it and returned nothing): the backup folder exists and is private
  with no access rule, the nightly job is scheduled, and 125 files were
  waiting to be copied. No firm data was read and none was changed; no
  key was seen. The script had been tried twice on a throwaway Postgres
  on Claude's own machine. The rework that dropped Google Cloud ("do it
  in supabase") called no other new tool.
- **1.3.1.1** — the same session (the night of 12/3). New in the record
  since the entry below (counted from the session record when this was
  written): `subscribe_pr_activity` once more (this patch's pull request,
  #189) and `send_later` once more (a check-in on its tests). No other connector, no agent and no skill. The live database was
  not read and not changed.
- **1.3.1** — a new session (12/3). Counted from the session record when
  this was written: the cloud session's `subscribe_pr_activity` twice (the
  mockup's pull request, #187, and this release's, #188) and `send_later`
  three times (check-ins on the tests), and Supabase `execute_sql` seven times. No other connector, no
  agent and no skill. GitHub was reached with the `gh` command, which is
  not a connector. **The live database was read six times and not changed by Claude:**
  at your request (12/3) Claude confirmed your test upload was saved (one
  document record and its one file), then tried to delete the file as you
  asked; Supabase refuses a file deletion made that way, so nothing was
  removed and you were asked to delete it with the Delete button on its
  card. You deleted it, and a last read confirmed the record and the file
  were gone. Two more reads (12/3) checked, before you ran the script, that it
  had not been run and that you are your firm's first Admin, so the
  Developer mark goes to you; a last read, after you ran it that night,
  confirmed the mark on your row and that nobody else's role changed. This
  release has one database script, `supabase/release_1_3_1.sql`; you ran
  it, Claude did not.
  In the same session Claude ran the short v1.2 walk-through by script,
  on a copy of the live code with the fictional sample firm; it touched
  neither the live site nor your firm's data.
- **1.2.41** — built in the same session, while 1.2.40 was in GitHub's
  tests. New in the record since the entry below (counted from the
  session record when this was written): `subscribe_pr_activity` once
  and `unsubscribe_pr_activity` once (the 1.2.40 pull request),
  `send_later` once, and Supabase `list_edge_functions` once,
  `deploy_edge_function` once and `execute_sql` once. No agent and no
  skill. **The live database was read once and not changed:** after you
  ran this release's script, one call checked that the viewer rule is
  in place. **Deployed, on your OK of 12/3 ("go
  ahead an update the chat function in supabase"):** the Chat function
  (now its version 5), with the lease and rent roll reading of this
  release; it was then checked to start. Claude never saw the Anthropic
  key. This release has one database script,
  `supabase/release_1_2_41.sql`, for you to run; Claude did not run it.
  The watch on this release's pull request was set after this was
  written.
- **1.2.40** — built in the same session, while 1.2.39 was in GitHub's
  tests. New in the record since the entry below (counted from the
  session record when this was written): `subscribe_pr_activity` once and
  `unsubscribe_pr_activity` once (the 1.2.39 pull request), `send_later`
  twice, `delete_trigger` once (a check-in no longer needed), and
  Supabase `execute_sql` ten times. No agent and no skill. **The live
  database was read, and changed twice at your request (12/3):** eight
  of the SQL calls only read (who is in your firm, each person's role
  and sign-in method, the Members log); two added people to your firm
  "Baywise" as you asked ("Ed. Lemire should have the same access I
  have": added as an owner, with Chat turned on; and "read only access"
  for the second person: added as a viewer, without Chat), each with a
  line in the Members log. This release has no database script. Nothing
  is deployed. The watch on this release's pull request was set after
  this was written.
- **1.2.39** — built in the same session, while 1.2.38 was in GitHub's
  tests. New in the record since the entry below (counted from the
  session record when this was written): `unsubscribe_pr_activity` twice
  (the 1.2.37 and 1.2.38 pull requests), `subscribe_pr_activity` once
  (the 1.2.38 pull request) and `send_later` twice. No agent and no skill. **The live
  database was not read or changed**, and this release has no database
  script. Nothing is deployed. The watch on this release's pull request
  was set after this was written.
- **1.2.38** — built in the same session, while 1.2.37 was in GitHub's
  tests. New in the record since the entry below (counted from the
  session record when this was written): `unsubscribe_pr_activity` twice
  (the 1.2.36 and 1.2.37 pull requests), `subscribe_pr_activity` once
  (the 1.2.37 pull request) and `send_later` twice. No agent and no skill. **The live
  database was not read or changed**, and this release has no database
  script. Nothing is deployed. The watch on this release's pull request
  was set after this was written.
- **1.2.37** — built in the same session, while 1.2.36 was in GitHub's
  tests (your instruction of 12/3). New in the record since the entry
  below (counted from the session record when this was written):
  `subscribe_pr_activity` once (the 1.2.36 pull request) and `send_later`
  once. No agent and no skill. **The live database was not read or
  changed**, and this release has no database script. Nothing is deployed.
  The watch on this release's pull request was set after this was written.
- **1.2.36** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.35 pull request), `send_later` once, and Supabase `execute_sql`
  once: **a read of the live firm's data** (a count of deals by portfolio,
  to answer your question about six assets with no portfolio on Portfolio
  Return; they are the sample pipeline deals' underwritings). No agent
  and no skill. **The live database was not changed**, and this release
  has no database script. Nothing is deployed. The watch on this
  release's pull request was set after this was written.
- **1.2.35** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.34 pull request) and `send_later` once. No agent and no skill.
  **The live database was not read or changed**, and this release has no
  database script. Nothing is deployed. The watch on this release's pull
  request was set after this was written.
- **1.2.34** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.33 pull request) and `send_later` once. No agent and no skill.
  **The live database was not read or changed**, and this release has no
  database script. Nothing is deployed. The watch on this release's pull
  request was set after this was written.
- **1.2.33** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.32 pull request) and `send_later` once. No agent and no skill.
  **The live database was not read or changed**, and this release has no
  database script. Nothing is deployed. The watch on this release's pull
  request was set after this was written.
- **1.2.32** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.31 pull request). No agent and no skill. **The live database was
  not read or changed**, and this release has no database script.
  Nothing is deployed. The watch on this release's pull request was set
  after this was written.
- **1.2.31** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.30 pull request). No agent and no skill. **The live database was
  not read or changed**, and this release has no database script.
  Nothing is deployed. The watch on this release's pull request was set
  after this was written.
- **1.2.30** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.29 pull request). No agent and no skill. **The live database was not read or
  changed**, and this release has no database script. Nothing is
  deployed. The watch on this release's pull request was set after this
  was written.
- **1.2.29** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.28 pull request) and `send_later` once. No agent and no skill.
  **The live database was not read or changed**, and this release has no
  database script. Nothing is deployed. The watch on this release's pull
  request was set after this was written.
- **1.2.28** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.27 pull request), and `send_later` called once but not carried out
  (its approval went unanswered; the pull request's own notice brought
  the result instead). No agent and no skill. **The live database was
  not read or changed**, and this release has no database script.
  Nothing is deployed. The watch on this release's pull request was set
  after this was written.
- **1.2.27** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` and `unsubscribe_pr_activity` once each (the
  1.2.26 pull request), `send_later` twice, and `delete_trigger` called
  once but not carried out (the check-in it was to cancel had already
  run). No agent and no skill. **The live database was not read or
  changed**, and this release has no database script. Nothing is
  deployed. The watch on this release's pull request was set after this
  was written.
- **1.2.26** — built in the same session. New in the record since the
  entry below was first written (counted from the session record when
  this was written): `subscribe_pr_activity` and
  `unsubscribe_pr_activity` once each (the 1.2.25 pull request),
  `send_later` twice and `delete_trigger` once. The record also holds
  one Supabase `execute_sql` and one `get_advisors` after that point:
  they are the two confirming reads the entry below already describes,
  not new ones. No agent and no skill. **The live database was not
  changed**, and this release has no database script. Nothing is
  deployed. The watch on this release's pull request was set after this
  was written.
- **1.2.25** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  **seven agents**, all read-only searches for the end-to-end review of
  v1.2 (three read the code: every page against the template, where
  things start and the upload controls, and the text, headings and menu;
  four judged pictures of every tab at phone and desktop width);
  Supabase `execute_sql` three times and `get_advisors` twice (**reads of
  the live project**: for the review, every table's access rule, the file
  stores and their rules, the functions, and Supabase's own security
  advice; then, after the user wrote "Script ran successfully. leaked
  password protection enabled", one read of each to confirm both); `subscribe_pr_activity` and `unsubscribe_pr_activity` once
  each (the 1.2.24 pull request), `send_later` twice and `delete_trigger`
  once. No skill. **The live database was read and not changed.** The
  release has one database script, `supabase/release_1_2_25.sql`, which
  you ran; Claude did not run it. Nothing is deployed. The watch on
  this release's pull request was set after this was written.
- **1.2.24** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  Supabase `deploy_edge_function` once (**the Chat function was updated
  to version 4 on the user's "Ok on all 3"**, so an offer letter can be
  read, as 1.2.23 needs; a check with the public key showed it starting,
  accepting an offer letter and refusing a kind it does not know; a
  first real reading by a signed-in person had not been reported when
  this was written); `subscribe_pr_activity` and
  `unsubscribe_pr_activity` once each (the 1.2.23 pull request),
  `send_later` once and `delete_trigger` once. No skill and no agent.
  **The live database was not read or changed.** Nothing is deployed
  for 1.2.24. The watch on this release's pull request was set after
  this was written.
- **1.2.23** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `subscribe_pr_activity` once and `unsubscribe_pr_activity` once (the
  1.2.22 pull request), `send_later` twice (a check-in on its tests and a
  wake-up after its release message) and `delete_trigger` once. No Supabase
  call, no skill and no agent. **The live database was not read or
  changed.** **Not deployed when this was written:** the Chat function
  (`supabase/functions/chat`) as changed here to read an offer letter;
  Claude deploys it through the Supabase connector only on the user's OK,
  and the next entry records it. The watch on this release's pull request
  was also set after this was written.
- **1.2.22** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  Supabase `list_edge_functions` once and `deploy_edge_function` once
  (**the Chat function was updated on the user's "ok to update and ok to
  merge"**: three files, the reading of a loan document that 1.2.21
  needs; a check with the public key showed the new path answering; a
  first real reading by a signed-in person had not been reported when
  this was written); Supabase `execute_sql` 12 times, 9 of which
  returned (all reads: the stored data service files and the market
  matches after the user's Green Street upload, and the asset records
  when the user feared a loss, which showed none) and 3 of which failed
  (the connector twice, one faulty query); `subscribe_pr_activity` and
  `unsubscribe_pr_activity` once each (the 1.2.21 pull request),
  `send_later` twice and `delete_trigger` once. No skill and no agent.
  **The live database was read and not changed by Claude.** The user
  removed the sample data service and set four market matches
  themselves in the app. Nothing is deployed for 1.2.22. The watch on
  this release's pull request was set after this was written.
- **1.2.21** — built in the same session. New in the record since the
  entry below (counted from the session record when this was written):
  `send_later` twice (a check-in on the 1.2.20 tests, and a wake-up
  after the 1.2.20 release message), `unsubscribe_pr_activity` once and
  `delete_trigger` once (after the merge of 1.2.20), and Supabase
  `execute_sql` once: a read of the live database's structure after the
  user wrote "query ran successfully", which confirmed that the table
  `service_files`, its access rule and its two functions exist. No
  skill and no agent. The live database was read once and not changed.
  **Not deployed when this was written:** the updated Chat function
  (`supabase/functions/chat`, now three files) that reads a loan
  document; Claude deploys it through the Supabase connector only on
  the user's OK, and the next entry records it. The watch on this
  release's pull request was also set after this was written.
- **1.2.20** — built in the same session. New in the record since the
  entry below: Supabase `execute_sql` twice (a read after the user opened
  the app on 1.2.17: the sample data version was 30 and the made-up
  sample service was held; and a read of the counts after the user's own
  upload of the 14 files, which showed four of nine submarkets on Green
  Street and led to the fix above), `unsubscribe_pr_activity` and
  `send_later` twice each (after the merges of 1.2.18 and 1.2.19), and
  `subscribe_pr_activity` for this release's pull request. No skill and
  no agent. The live database was read twice and not changed: the Green
  Street figures were not written through the connector (it takes data
  only as typed text, which is not a safe way to carry licensed figures);
  the user uploads the files through Market Data instead.
- **1.2.19** — built in the same session. New in the record since the
  entry below: `unsubscribe_pr_activity` twice (after the merges of
  1.2.16 and 1.2.17), `send_later` twice (a wake-up after each of those
  two release messages) and `subscribe_pr_activity` for this release's
  pull request, and Supabase `execute_sql` once: a read of the sample
  data version and whether a data service is held, before the Green
  Street upload the user asked for (it showed version 28, so nothing was
  written: the made-up sample service has to load first). No skill and no
  agent. The live database was read once and not changed.
- **1.2.18** — built in the same session. New in the record since the
  entry below: `subscribe_pr_activity` for the pull requests of 1.2.17
  and of this release, `unsubscribe_pr_activity` twice (after the merges
  of 1.2.14 and 1.2.15), `send_later` three times (a wake-up after each
  of those two release messages, and a check on the test runs of 1.2.16
  and 1.2.17), and Supabase `execute_sql` once: a read of the firm's nine
  submarket names, to prepare the list of matches to Green Street's
  markets for the user's OK. No skill and no agent. The live database was
  read once and not changed.
- **1.2.17** — built in the same session. New in the record since the
  entry below: `subscribe_pr_activity` for 1.2.16's pull request. The
  Green Street comps, grades and cap rate files were read with Claude's
  built-in tools on its own machine, outside the repository, to check the
  readers; no connector saw them and no figure from them is in the
  repository. No connector, no skill and no agent. The live database was
  not read or changed.
- **1.2.16** — built in the same session. New in the record since the
  entry below: `subscribe_pr_activity` for 1.2.15's pull request. No
  connector, no skill and no agent. The live database was not read or
  changed.
- **1.2.15** — built in the same session. New in the record since the
  entry below: `subscribe_pr_activity` and `send_later` (twice) for
  1.2.14's pull request (watching it, and a check-in set again when its
  tests restarted after a one-line fix GitHub's security check asked for).
  No connector, no skill and no agent. The live database was not read or
  changed.
- **1.2.14** — built in the same session. New in the record since the
  entry below: `subscribe_pr_activity`, `send_later`, `delete_trigger` and
  `unsubscribe_pr_activity` for 1.2.13's pull request (watching it, a
  check-in, the check-in removed once the tests were green, and the watch
  ended at the merge); and Supabase `execute_sql` once, read-only: a count
  of the submarkets in your firm's saved market data (nine, all nine the
  sample ones), to confirm that this release's sample step has something
  to match on the live firm. No figure was read and nothing was changed.
  The 14 Green Street files you attached were read with Claude's built-in
  tools on its own machine, outside the repository; no connector saw them.
  No new connector, no skill and no agent.
- **1.2.13** — built in the same session. New in the record since the
  entry below: the Context.dev `web-scrape` tool, called by Claude itself
  (five reads of one Bureau of Labor Statistics series, for the mockup's
  construction cost figure); `get_environment` and `update_environment`
  (at Claude's request and with your approval, `api.bls.gov` was added to
  the hosts this cloud environment may reach; nothing else changed);
  `subscribe_pr_activity`, `unsubscribe_pr_activity`, `send_later` and
  `delete_trigger` for the pull requests of 1.2.11 and 1.2.12. One more
  Context.dev read (the Bureau's page on how its key is sent) and
  `read_documentation` once (how a key is stored in a cloud environment),
  after you offered to register for a Bureau of Labor Statistics key. You
  stored the key yourself; `create_session` and `get_session` then ran a
  short helper session that could read it, which downloaded the indexes
  and pushed the one data file. When you asked how to hand over research
  files from your hard drive: `read_documentation` once more and
  `list_computer_folders` once (your Mac lists two folders, neither
  offered to a cloud session; nothing was connected). No new skill and no
  agent. The live database was not read or changed.
- **1.2.11 and 1.2.12** — built in the same session as 1.2.10. New in the
  record since 1.2.10's entry: the Supabase tools `list_projects`,
  `execute_sql` (three read-only queries: the Chat tables and functions
  after you ran script 17; the month's Chat usage count after your first
  question; how many Library documents of four kinds have a PDF),
  `list_edge_functions` and `deploy_edge_function` (the Chat function, at
  your request; the note under the connector table); the `update-config`
  skill and the change to `.claude/settings.json` (your request); one
  **general-purpose** agent (free public data sources), which used the
  Context.dev `web-scrape` tool; `read_documentation` once (how approvals
  work in a cloud session); and `subscribe_pr_activity`,
  `unsubscribe_pr_activity`, `send_later` and `delete_trigger` for the pull
  requests. No row of your firm's data was changed; the one change to the
  live project was adding the Chat function.
- **1.2.6** — no agent, skill or new connector. The session record shows
  two connector calls, both cloud-session tools already in the table:
  `subscribe_pr_activity` (watching this release's pull request) and
  `unsubscribe_pr_activity` (ending the watch on 1.2.5's pull request once it
  was merged). The pull requests were opened, read and merged with the `gh`
  command line, a built-in tool. The live database was not read or changed,
  and the release has no database script.
- **1.2.5** — no agent, skill or new connector. The session record shows
  one connector call, a cloud-session tool already in the table:
  `subscribe_pr_activity` (watching this release's pull request). The pull
  request was opened and its test runs read with the `gh` command line, a
  built-in tool. The live database was not read or changed, and the release
  has no database script.
- **general-purpose (1.1.36)** — three helper agents each corrected a set of
  browser test suites that had depended on the old save mode (eleven suites
  in all). They edited test files only, weakened no check, and reported one
  bug in the app (the asset on screen not remembered through a reload),
  which Claude then fixed. The live database was read twice, read-only, to
  confirm version 18 after 1.1.35. No new connector or skill.
- **1.1.35** — no agent, skill or new connector. The live database was read
  twice (read-only), both times to confirm that the 1.1.34 script you ran
  had taken. The release has no database script.
- **general-purpose (1.1.34)** — one helper agent corrected this manual
  against the code (the twelve items of §G in the review of 1.1.30). It
  edited this file only; Claude checked its report and fixed the wording
  slips it found in the app. For 1.1.34 the live database was only read
  (eight read-only queries, to confirm version 17 and Model Fund I's capital
  activity after 1.1.33). The release has one script for you to run,
  `supabase/release_1_1_34.sql` (§12.2).
- **general-purpose** — helper agents given a self-contained job: the code
  review behind 1.1.12, parts of the sample-document rewrite in 1.1.13, and
  the seven read-only reviewers of the end-to-end review of 1.1.30
  (calculations, tie-out, loading and saving, design, security, the manual,
  tests and dead code; two of them on a cheaper model). They changed nothing;
  their reports are in `docs/review-1.1.30/`.
- **fork** — copies of the main session that built parts of 1.1.13 in
  parallel (the sample fund pipeline, the property manager fields).
- **Explore** — a read-only search agent, used once for 1.1.21 to list every
  tab, the data each one shows and every document type, and which of them
  Model Fund I has sample material for. It changed nothing.

**Custom agents.** There are none. The four above are standard Claude Code
agent types. The repository defines no agents, skills or commands of its own
(`.claude/` holds only `settings.json`: the list of pre-approved Supabase
read tools and, since 12/1 at your request, web search and read-only
fetches of thirteen named public data hosts of the New York Fed, FRED, the
Bureau of Labor Statistics, the Census Bureau, the Treasury and the Federal
Reserve Board; nothing else is pre-approved). If one is ever added, for example an agent that runs the
release checks, it is listed here with what it does and what it may touch.

### Useful next to the app

These are optional and not wired into the app:

- **CREparser Lease Abstraction** — abstracts lease PDFs; the Leases tab's
  **Abstract with Claude** prompt drives it (§7.24). The "Light industrial
  (Model Fund I)" template is saved in the connector for Excel / CSV exports.
- **OloLand** (`run_cre_debt_sizing`, `run_cre_stress_test`) — an independent
  check of the Debt and Stress tabs.
- **Supabase connector** — lets Claude read the database directly: check the
  setup, list the firm's members, query the audit log and run the
  security and performance advisors. Add it at claude.ai → Settings →
  Connectors, then start a new Claude session. It acts as your Supabase
  account, so prefer read-only access and ask for changes explicitly.
  The repository's `.claude/settings.json` pre-approves its read tools
  (list projects, get project, list tables, run SQL) so Claude can check the
  live data without a prompt each time; writes still happen only when you
  ask.
- **Claude with your documents** — Claude can read an LPA, PPM or credit
  facility term sheet and fill in the terms template (Setup & Maintenance →
  New Portfolio Setup → Download template), which you then upload.

---

## 4. Plugins and code dependencies

### Claude Code plugins

The repository has no plugins of its own. The skills above come from plugins
installed in the Claude Code environment (OloLand DD, CREparser Leases,
dataviz). The app does not need them to run.

### Runtime dependencies (`package.json`)

| Package | Version | Role |
|---|---|---|
| `next` | 16.2.4 | App Router framework, static export (`output: "export"`). |
| `@supabase/supabase-js` | 2.x | Database sign-in and storage (§12). |
| `react`, `react-dom` | 19.2.4 | UI. |
| `jspdf`, `jspdf-autotable` | 2.5.2, 3.8.4 | PDF reports, built in the browser and loaded only when you export (Valuation → Export PDF). |
| `@vercel/speed-insights` | 2.x | Vercel Speed Insights: page-load timings on the live site, in the Vercel dashboard (added by Vercel's bot in PR #113; `<SpeedInsights />` in `app/layout.jsx`). No firm data is sent. |
| `@vercel/analytics` | 2.x | Vercel Web Analytics (1.1.25, your request 11/27): visits to the live site, in the Vercel dashboard (`<Analytics />` in `app/layout.jsx`). It counts page views, with the visitor's country, device, browser and referring site; it sets no cookies and sends none of your firm's data. Nothing is collected until Web Analytics is switched on for the project in Vercel (Project → Analytics → Enable), and nothing on other hosts or in local runs. |
| `tailwindcss`, `@tailwindcss/postcss` | 4 | Styling (dev). |
| `eslint`, `eslint-config-next` | 9 / 16.2.4 | Linting (dev). |

There are no other runtime libraries. The Excel reader/writer (`lib/xlsx.js`),
CSV parser, IRR/XIRR solvers, cap pricer and charts are all written in this
repository. Excel files are unzipped with the browser's built-in
`DecompressionStream`.

> `AGENTS.md`: this Next.js version has breaking changes from older
> versions. Read `node_modules/next/dist/docs/` before changing framework
> code.

---

## 5. External data sources

| Source | How it gets in | Used for | Notes |
|---|---|---|---|
| **Pensford forward curve** (pensford.com/forward-curve, Floating tab) | Built-in snapshot, plus **Update from Pensford** to import a newer export (Excel, CSV, or pasted table) | Projected SOFR for each year of the hold (loan interest, cap pricing, sub line interest) | Snapshot as of **11/20/2026**: 121 monthly resets of 1-Month Term SOFR and 30-Day Average SOFR (`lib/forwardCurve.js`). Pensford's data API only serves its own site, so the app can't fetch it live; you download the Excel and import it. |
| **Pensford cap pricer** (pensford.com/calculators/cap-pricer) | Calibration only | The volatility surface for market-priced caps | Six quotes from 11/21/2026 ($7.3M notional, 30D Avg SOFR, 12–48 months, strikes 3.91% / 4.50% / 5.50%) were used to back out normal vols. The model reproduces all six within 3% (§7.5). |
| **Supabase** (nydqmigxorahfkfpkjnq.supabase.co) | Sign-in, then saves and opens | Your firm's data, record history, the verified change log, documents | Needed to enter or change data; see §12 |
| **NY Fed Markets Data API** (markets.newyorkfed.org) | Fetched live when the page opens, and on **Refresh** | Current SOFR and the 30/90/180-day SOFR averages; anchoring the curve to the live 30-day average | Public, free and allows browser requests. If it is unreachable, the app keeps working on the snapshot curve. |
| **CME SOFR futures via Yahoo Finance** | **Fetch CME** button (optional) | A per-year manual SOFR curve (December 3-month SOFR futures; rate = 100 − price) | Goes through public CORS proxies and may fail; Pensford is the default. |
| **CoStar** (and Crexi, LoopNet, RCA, broker sheets) | Upload an export on Acquisitions → Comps | Sale comps: $/SF, cap rates, exit cap check | CoStar has no public API. In CoStar, run a Sale Comps search, then Export → Excel. Column names are recognized automatically (§7.14). |
| **Your files** | Upload | Rent roll CSV or Excel (Rent Roll), fund terms template (.xlsx / .csv), Pensford export, comps | All read in the browser. |

The sample portfolio and the example comps are **made up for illustration**
and are not market data.

---

## 6. File structure

```
underwriting-calculator/
├── app/
│   ├── layout.jsx            Page shell, fonts, metadata, Vercel analytics
│   ├── page.jsx              Main screen: header, Functions bar, every tab's wiring,
│   │                         opening and saving the firm's data, backup and restore,
│   │                         the automatic sample load, the Sample data (test) menu
│   ├── globals.css           Tailwind + base styles
│   └── favicon.ico
├── components/               One file per tab or panel (React, client side)
│   │  Header, Home and shared parts
│   ├── Home.jsx              Home page (the firm figures, Actions Needed, Upcoming Events, Asset Watch List) and the Setup & Maintenance row
│   ├── CardSwitch.jsx        Cards | Table on a phone list (1.2.1)
│   ├── ClosingCalendar.jsx   Closing Calendar tab: Month, List, By deal (1.2.2); Add event and the Done tick (1.2.5)
│   ├── LoanRecourse.jsx      Debt tab: Recourse and guarantees, from the loan document or by hand (1.2.5)
│   ├── IcMemoPage.jsx        IC memos of a purchase or a sale; the loan quotes of a purchase (1.2.6)
│   ├── HowThisWorks.jsx      The "How this works" link of a tab (1.2.6)
│   ├── SoldLockBar.jsx       The bar on a sold asset: locked, unlock, lock history (1.2.7)
│   ├── MemoFiles.jsx         IC memos listed with the documents (1.2.7)
│   ├── IcMemosTab.jsx        The IC Memos tab of Acquisitions and of Dispositions (1.2.7)
│   ├── UnderwriterDetail.jsx Underwriter: Quick | Detailed, and Detailed's sub-tabs (five in 1.2.3; Capital, Debt and Exit in 1.2.4)
│   ├── LoanSetup.jsx         Loan setup on the Debt tab and the Underwriter: from a document, typed, a refinance (1.2.21; a first card in 1.2.20)
│   ├── ProfitSplit.jsx       Where an asset's profit comes from: income, sale, loan paid down (1.2.18)
│   ├── UnderwriterMarket.jsx A pipeline deal's submarket and zip code, the suggested match, the market view (1.2.20)
│   ├── ServiceComps.jsx      The data service's sales comps, rent comps and market view, beside the firm's own (1.2.17)
│   ├── SetupPage.jsx         Setup as its own page, in tabs since 1.3.1: Setup, People, Roles, Workflows, Chat, Firm (1.2.4)
│   ├── SetupPeople.jsx       Setup → People: the firm's people and their roles (1.3.1)
│   ├── SetupRoles.jsx        Setup → Roles: the table of what each role can do (1.3.1)
│   ├── SetupWorkflows.jsx    Setup → Workflows: the list, a new workflow, the step editor (1.3.1)
│   ├── WorkflowCard.jsx      The workflow card on a purchase and a sale; the approvals record on the IC memo (1.3.1)
│   ├── Manual.jsx            The user manual inside the app: sections, search (1.2.0)
│   ├── MoneyInput.jsx        The one box for a dollar amount: commas as you type (1.2.0)
│   ├── CloudPanel.jsx        Database panel (sign in, password, Save now, people with access)
│   ├── ChangeLog.jsx         Change log (Revert, Restore as of a date, Recently deleted)
│   ├── AssetPicker.jsx       Asset dropdown above the single-asset tabs, with Edit inputs
│   ├── DealInputs.jsx        Asset inputs panel: full-model inputs (NOI source, costs, loan, fees…)
│   ├── AssetFacts.jsx        Asset inputs: industrial characteristics (Building; Location and site)
│   ├── CapitalProjects.jsx   Asset inputs: the capital projects that make up the Capex Budget
│   ├── FundTermsEditor.jsx   New Portfolio Setup / Edit Portfolio dialog, template upload
│   ├── FundTypeBadge.jsx     Portfolio type tag badge
│   ├── InfoNote.jsx          A section's one-line note with its rules behind "ⓘ How this works"
│   ├── PageIndex.jsx         "On this page" index for long tabs (not used on a screen since 1.2.1: Portfolio Return has sub-tabs)
│   ├── WorkflowDocs.jsx      Documents panel shown inside a workflow tab
│   │  Acquisitions
│   ├── Pipeline.jsx          Pipeline tab
│   ├── QuickUnderwrite.jsx   Underwriter tab, forward-curve and Pensford import panels
│   ├── PipelineDealPicker.jsx Underwriter's Pipeline Deal dropdown
│   ├── ScreenerFundImpact.jsx Underwriter: the pipeline deal card and the portfolio summary line
│   ├── FundImpact.jsx        Portfolio Impact tab
│   ├── Research.jsx          Comps tab (Acquisition Comps, Third-Party)
│   ├── SalesComps.jsx        Sales comps tool inside Acquisition Comps
│   ├── AcquisitionDocs.jsx   Acquisition Documents tab
│   │  Dispositions
│   ├── DispositionCandidates.jsx Disposition Candidates tab
│   ├── SellHold.jsx          Sell/Hold Analysis tab
│   ├── Dispositions.jsx      Assets for Sale, Offers, Track Record and Disposition Documents tabs
│   ├── SaleComps.jsx         The comps of one sale (Assets for Sale)
│   │  Asset Management
│   ├── AssetSummary.jsx      Asset Summary tab (one row per asset + totals)
│   ├── UwVsActual.jsx        Underwritten vs. actual (asset Details, Portfolio Return ranking)
│   ├── BusinessPlan.jsx      Asset Business Plan tab (plan revisions, budget vs actual) and the portfolio NOI card
│   ├── MarketCheck.jsx       Market check on the Asset Business Plan and Valuation
│   ├── MarketHistory.jsx     Market Data: history for stress testing, and the source data export (1.2.13)
│   ├── DataServiceUpload.jsx Market Data: upload from a data service, the matching and what is held (1.2.14)
│   ├── AssetMedia.jsx        Photos, location map, floor plan, demise / combine
│   ├── UnitRoll.jsx          Rent Roll tab: rent roll editor and CSV / Excel import
│   ├── LeaseHistory.jsx      Rent Roll: leases in effect today, a unit's lease history, move-outs
│   ├── UnderwritingBar.jsx   Model in, the underwriting tabs, the comparison and the conversion choice (1.1.35)
│   ├── UnitMix.jsx           Office and industrial mix (Rent Roll editor; Asset Business Plan view)
│   ├── Delinquency.jsx       The aged receivables upload (any accounting system) and the Rent Roll's delinquency line
│   ├── RentDelinquency.jsx   Property Management → Rent Delinquency tab (1.1.37)
│   ├── Leases.jsx            Leases tab (lease documents, abstracts, apply to rent roll, mismatch flags)
│   ├── LeaseViews.jsx        Leases tab: Critical dates and Risk flags views
│   ├── SndaView.jsx          Leases tab: SNDA status by lease
│   ├── TenantCredit.jsx      Tenant credit section on each lease
│   ├── TenantCreditTab.jsx   Tenant Credit tab
│   ├── CreditForm.jsx        Credit screening / credit record form (Active Leasing, Tenant Credit)
│   ├── Leasing.jsx           Active Leasing tab (leasing pipeline, rent comps)
│   ├── VacantUnits.jsx       Vacant Units section of Active Leasing
│   ├── Valuations.jsx        Valuation tab (fair value marks, asset NAV, valuation PDF)
│   ├── ValueByMethod.jsx     Valuation tab: a value worked out by a chosen method, beside the value carried (1.2.11; DCF (10yr), 1.2.15)
│   ├── DebtSizing.jsx        Debt tab: sizing, rate schedule, covenants, TI reserve
│   ├── RateCapSchedule.jsx   Rate cap settings and schedule (Debt tab)
│   ├── LoanAgreement.jsx     Debt tab: loan agreement terms, covenant tests, executed rate caps
│   ├── CashFlowAnalysis.jsx  Cash Flow tab: statement, levered/unlevered, chart
│   ├── ReturnsAnalysis.jsx   Asset Return tab
│   ├── SubTabs.jsx           Sub-tabs on a long screen: Portfolio Return, Asset Business Plan (1.2.1)
│   ├── CashYield.jsx         Cash-on-cash yield charts and table
│   ├── SensitivityTables.jsx Return Sensitivity tab
│   │  Property Management
│   ├── PropertyMgmt.jsx      Property Taxes, Insurance, Property Condition and Service Contracts tabs
│   ├── TiSpend.jsx           Construction jobs and TI spend by unit (Property Condition, business plan)
│   │  Portfolio Management
│   ├── FundSummary.jsx       Portfolio Summary tab
│   ├── FundPlan.jsx          Plan vs. actual (on Portfolio Summary)
│   ├── FundAnalysis.jsx      Portfolio Return tab (portfolios, waterfall, sub line, dry powder)
│   ├── FundNav.jsx           Portfolio NAV and interim returns (top of Portfolio Return)
│   ├── CapitalActivity.jsx   Capital activity ledger (Portfolio Return)
│   ├── FundDebt.jsx          Portfolio Debt tab
│   ├── DistributionAnalysis.jsx Distribution Analysis tab
│   ├── StressTest.jsx        Return Stress Testing tab
│   ├── Benchmarking.jsx      Benchmarking tab
│   │  Finance, Research, Library
│   ├── GpEconomics.jsx       GP Economics and Operator Economics tabs
│   ├── FirmEconomics.jsx     Total Economics tab
│   ├── GpPartners.jsx        GP Partners tab
│   ├── MarketData.jsx        Market Data tab
│   ├── Documents.jsx         Documents tab (Document Library, review, apply, IC conditions)
│   ├── Reports.jsx           Reports screen: the report chooser, the Performance Report, the list of issued reports (1.2.9)
│   ├── ReportPartsView.jsx   The Operations, Debt and risk, and Activity parts of a report, as tables (1.2.9)
│   ├── CustomReport.jsx      Reports: the Custom Report builder, its chart, saved reports and filed runs (1.2.9)
│   ├── ReportFiles.jsx       Issued reports and custom runs listed in the Document Library (1.2.9)
│   ├── ChatPanel.jsx         Chat: the box at the top of every tab and the panel it opens (1.2.10)
│   ├── ChatSetup.jsx         Setup → Chat: the month's cost and limit, who may use it, the model (1.2.10)
│   ├── AssetReportPanel.jsx  Reports: the Performance Report for one asset
│   ├── FundLimits.jsx        Reports: portfolio limits, actual vs. limit
│   ├── RiskReport.jsx        Reports: the internal risk report
│   └── StateTileMap.jsx      Assets by state on a drawn grid (risk report)
├── lib/                      Calculation engine and data (no UI)
│   │  The model
│   ├── calculations.js       Core engine: underwrite(), loan math, IRR, waterfall, sensitivity
│   ├── defaultInputs.js      The default asset inputs (DEFAULT_INPUTS)
│   ├── quickUnderwrite.js    Underwriter model (QUICK_DEFAULTS), cap schedule, SOFR by year, toMainInputs()
│   ├── forwardCurve.js       Pensford forward-curve snapshot, annual averaging
│   ├── pensfordImport.js     Read a Pensford export (xlsx/csv/pasted)
│   ├── nyfed.js              NY Fed live SOFR, curve anchoring
│   ├── sofr.js               CME SOFR futures fetch (optional)
│   ├── capPricer.js          Bachelier cap pricer and vol surface
│   ├── covenants.js          The one place a loan's covenants come from (1.1.33)
│   ├── capitalProjects.js    Capital projects: the list behind the Capex Budget, plan vs. budget
│   ├── unitMix.js            Office and industrial mix by unit: at purchase, target, today
│   ├── assetMetrics.js       Price per SF, break-even occupancy, the comps of a sale
│   ├── assetFees.js          GP profit, GP promote, GP ROE (Asset Return); projected fee revenue (no screen shows it since 1.2.1)
│   ├── cashYield.js          Projected cash-on-cash yield (asset and portfolio)
│   ├── stress.js             Return Stress Testing: applies the sliders to a deal's inputs
│   ├── stressSigma.js        Stress tests in standard deviations, and the simulation
│   ├── format.js             The one set of number and date formats for the screens (1.1.33)
│   ├── tableHints.js         "Swipe for N more columns" on a table wider than its box (1.2.1)
│   ├── moneyInput.js         Reading and showing a typed dollar amount: commas, 7.2M, (1,250) (1.2.0)
│   ├── miniMarkdown.js       Reads the manual's text for the in-app manual (1.2.0)
│   ├── tabs.js               The areas and tabs in order, Asset Management's groups, the one-portfolio screens
│   ├── today.js              Today's date on the person's own clock
│   ├── xlsx.js               Dependency-free .xlsx reader and writer
│   │  Assets, leases and tenants
│   ├── assetSummary.js       Asset Summary rows, portfolio totals, Excel export
│   ├── assetStatus.js        Whether an asset has been sold (sold assets drop off the operating screens)
│   ├── assetFacts.js         Industrial characteristics of an asset (building; location and site)
│   ├── assetLocations.js     Model Fund I asset addresses; state list
│   ├── assetMedia.js         Photos, map, floor plan, demise / combine, actual NOI (§7.31)
│   ├── assetPhotos.js        asset-photos bucket: upload, signed links, delete
│   ├── propertyManager.js    The property manager of an asset (person and firm)
│   ├── leases.js             Unit counts, occupancy, WALT, expirations, critical dates, rent roll import/export
│   ├── leaseHistory.js       Leases signed after purchase, the lease in effect today, move-outs
│   ├── leaseDocs.js          Lease documents in Supabase (table + storage bucket), save abstract
│   ├── leaseAbstract.js      Abstract template, prompt, parsing and grouping
│   ├── leaseApply.js         Abstract → rent roll unit fields, comparison, apply, mismatch flags
│   ├── leaseViews.js         Critical dates, risk flags, per-asset lease summary, Excel rows
│   ├── leaseReportPdf.js     Printable lease abstraction report (PDF)
│   ├── snda.js               SNDA status of each lease against the loan's rule
│   ├── sicCodes.js           SIC codes for tenant industries
│   ├── tenantCredit.js       Credit figures, checks, flags, statement requirements
│   ├── creditDocs.js         Tenant credit documents (Supabase rows and files)
│   ├── creditReview.js       Tenant Credit tab: the credit review of every tenant
│   ├── agedRent.js           Aged Rent: past-due rent by age from the Yardi upload
│   ├── delinquency.js        Aged receivables import (Yardi, MRI, AppFolio, other) and matching to units
│   ├── rentDelinquency.js    Rent Delinquency tab: totals, charges, property managers, status and notes (1.1.37)
│   ├── sampleDelinquency.js  Its sample status, next step and notes (1.1.37)
│   ├── tenantInsurance.js    Tenant insurance: what each lease requires and the proof on file
│   ├── leasing.js            Active Leasing: leasing pipeline and rent comps
│   ├── leasingDocs.js        Documents on leasing prospects and rent comps
│   ├── leasingPdf.js         Active Leasing PDF
│   ├── logo.js               The Baywise logo as one drawing, and the subtitle (1.2.16)
│   ├── logoData.js           That logo as two small pictures for the PDFs (1.2.16)
│   ├── pdfHeader.js          The header on every PDF: logo, date created, version (1.2.16)
│   ├── businessPlan.js       Business plan revisions, budget from the model, actuals import, variance
│   ├── businessPlanExtras.js What the full business plan PDF adds (cover, photos, floor plan…)
│   ├── businessPlanPdf.js    Business plan PDF for a revision
│   ├── uwActual.js           Underwritten vs. actual + projected, IRR gap by cause (§7.32)
│   ├── uwActualPdf.js        Asset-management report PDF
│   ├── marketCheck.js        An asset's assumptions against its submarket (Valuation, business plan)
│   ├── propertyMgmt.js       Property taxes, insurance, property condition, service contracts
│   ├── pmDocs.js             Documents in each Property Management section
│   ├── pmPdf.js              Property Management tab PDFs
│   ├── construction.js       Construction jobs and invoices (Yardi-style uploads), TI spend by unit
│   ├── tiFunding.js          Whether each asset can fund its coming TI and commissions (risk report)
│   │  Acquisitions and dispositions
│   ├── pipeline.js           Pipeline deals, stages, CoStar / spreadsheet import
│   ├── pipelineReport.js     Pipeline report for a portfolio
│   ├── screenerPicker.js     Underwriter's Pipeline Deal dropdown
│   ├── pipelineUnderwritings.js  A pipeline deal's underwritings, one per portfolio (1.1.35)
│   ├── fundImpact.js         Portfolio Impact: a portfolio with and without candidate deals
│   ├── fundImpactPdf.js      Portfolio Impact PDF
│   ├── comps.js              Sales comps import, mapping, adjustments, stats
│   ├── research.js           Comps tab: the asset's comps and third-party research
│   ├── researchPdf.js        Third-Party research PDF
│   ├── acquisitionDocs.js    Acquisition document types by deal stage
│   ├── contractDates.js      Contract dates on a purchase or a sale
│   ├── underwriterDetail.js  The detailed Underwriter: the NOI built from leases and expenses (1.2.3)
│   ├── noiOverride.js        The NOI of a year when it is entered directly; read by both models (1.2.3)
│   ├── sampleUnderwriterDetail.js  Sample property details and one sample detailed underwriting (1.2.3)
│   ├── underwriterHandover.js  At closing: a detailed underwriting's rent roll as the asset's units (1.2.4)
│   ├── loanRecourse.js       Recourse, guarantees, guarantor covenants and crossed loans (1.2.5)
│   ├── icMemo.js             IC memos: the four kinds, the acquisition memo, loan quotes, the memo record (1.2.6)
│   ├── icMemoSale.js         The disposition IC memo, from the sale and its offers (1.2.6)
│   ├── icMemoPdf.js          An IC memo as a PDF (1.2.6)
│   ├── icMemoDocx.js         An IC memo as an editable Word file (1.2.6)
│   ├── sampleMemos.js        Sample loan quotes, draft memos, SIC codes and offer key terms (1.2.6)
│   ├── howItWorks.js         The "How this works" notes of nine tabs (1.2.6)
│   ├── soldLock.js           A sold asset's lock: when it applies, unlocking, the history, the guard (1.2.7)
│   ├── sampleSoldLock.js     The sold sample asset's lock history (1.2.7)
│   ├── icMemoFiles.js        The IC memos as a list for the document screens (1.2.7)
│   ├── reportParts.js        The Operations, Debt and risk, and Activity parts of a report, for screen, PDF and Excel (1.2.9)
│   ├── customReport.js       The Custom Report: measures, rows and totals, saving and filing (1.2.9)
│   ├── customReportPdf.js    The Custom Report as a PDF (1.2.9)
│   ├── reportFiles.js        Issued reports and custom runs as one list (1.2.9)
│   ├── chatTools.js          Chat's four tools, answered in the browser by each screen's own function (1.2.10)
│   ├── chatTalk.js           A Chat conversation: it only grows; what the person sees of it (1.2.10)
│   ├── chatClient.js         Chat's calls to the firm's Supabase project: the function, past chats, settings (1.2.10)
│   ├── signIn.js             Sign in with Google or Apple: the providers, the ways a person signs in, what a failed sign-in says (1.2.8)
│   ├── sampleLoans.js        Sample recourse terms for the sample loans with no loan agreement (1.2.5)
│   ├── roles.js              The four roles, their names and what each can do (1.3.1; the names since 1.2.4)
│   ├── workflows.js          Workflows as data: steps, runs, approvals, checks, what shows on Home (1.3.1)
│   ├── sampleWorkflows.js    The sample purchases' and sales' workflow runs (1.3.1)
│   ├── closingCalendar.js    The closing calendar: milestones of a purchase and a sale, deals in process, month grid (1.2.2)
│   ├── sellHold.js           Sell / hold / refinance analysis and portfolio scenarios
│   ├── dispositionCandidates.js Assets whose planned exit is within 12 months or has passed
│   ├── dispositions.js       Sales in progress, offers, closing a sale, track record
│   ├── dispositionDocs.js    Documents on sales, offers and closed sales
│   ├── dispositionApply.js   Apply BOVs, LOIs, PSAs and closing statements to a sale
│   ├── dispositionsPdf.js    Assets for Sale and Track Record PDFs
│   │  Portfolios and the firm
│   ├── fundTerms.js          Portfolio terms defaults, template, import/export, CSV parser
│   ├── fundTypes.js          Portfolio type tag (Fund / Separate Account / Joint Venture)
│   ├── fundNames.js          One spelling per portfolio name
│   ├── portfolioSetup.js     New Portfolio Setup / Edit Portfolio: steps and what each type records
│   ├── workingOn.js          The Portfolio Picker (the portfolio list)
│   ├── fundTimeline.js       Dates, XIRR, quarterly asset events, dated waterfall
│   ├── subLine.js            Subscription line simulation (monthly interest and unused fees)
│   ├── fundFlows.js          Portfolio LP cash flows: model or actuals to date + model after
│   ├── fundExpenses.js       Portfolio expenses: management fee, sub line costs, cash, expense calls
│   ├── capitalActivity.js    Actual capital calls, distributions and sub line draws / repayments
│   ├── valuations.js         Fair value marks, asset/portfolio NAV, interim returns, appraisal schedule,
│   │                         quarter-over-quarter change, effect of adjustments on returns
│   ├── valuationPdf.js       Valuation adjustments PDF report (jsPDF)
│   ├── valuationMethods.js   Value by method: DCF (Remaining Hold), DCF (10yr), initial yield, term and reversion, hardcore (1.2.11, 1.2.15)
│   ├── cashFlowStatement.js  The asset's cash flow statement, read by the Cash Flow tab and the discounted cash flow (1.2.11)
│   ├── sampleValueMethod.js  A valuation method on the sample assets (1.2.11)
│   ├── fundSummary.js        Portfolio Summary: key dates, capital, terms, legal entities
│   ├── fundSummaryPdf.js     Portfolio fact sheet (PDF)
│   ├── fundPlan.js           Plan vs. actual: the frozen plan, re-forecasts, attribution
│   ├── fundPlanPdf.js        Plan vs. actual quarterly report (PDF)
│   ├── fundDebt.js           Portfolio Debt: every loan, maturities, extension tests, refinance planner
│   ├── fundDebtPdf.js        Covenant compliance certificates and Portfolio Debt PDFs
│   ├── fundLimits.js         Investment limits, actual vs. limit
│   ├── distributions.js      Distribution Analysis: distributable cash, LP / GP split, proposals
│   ├── distributionPdf.js    Distribution analysis PDF
│   ├── benchmarks.js         Benchmarking: uploads, time-weighted returns, quartiles, PME
│   ├── benchmarkPdf.js       Benchmarking PDF
│   ├── gpEconomics.js        GP Economics and Operator Economics; portfolio parties
│   ├── gpEconomicsPdf.js     GP Economics PDF
│   ├── firmEconomics.js      Total Economics: what the firm earns as GP and sponsor, counted once
│   ├── gpPartners.js         Outside GP partners and their agreements
│   ├── enterprise.js         The firm figures on Home (AUM, SF, assets, tenants, occupancy)
│   ├── home.js               Home page: actions, upcoming events, asset watch list
│   ├── market.js             Market Data: submarket statistics by quarter, trends
│   ├── dataService.js        A paid data service's files: the reader (Green Street's layout), matching, what is kept, the ladder's rung (1.2.14)
│   ├── sampleDataService.js  A made-up data service for the sample portfolio, and its workbook for the tests (1.2.14)
│   ├── publicHistory.js      Public history for the stress odds: yearly changes, standard deviations, the rate refresh, the source data (1.2.13)
│   ├── publicHistoryData.js  Generated: the public figures as received (scripts/build-public-history.cjs) (1.2.13)
│   ├── marketPdf.js          Market Data PDF
│   ├── quarterlyReport.js    Quarterly performance report (portfolio)
│   ├── quarterlyReportPdf.js Quarterly performance report PDF
│   ├── assetReport.js        Quarterly performance report for one asset
│   ├── assetReportPdf.js     Asset quarterly report PDF
│   ├── riskReport.js         Internal risk report
│   ├── riskReportPdf.js      Risk report PDF
│   │  Documents
│   ├── dealDocs.js           Deal documents (Supabase rows and files, deal-docs bucket)
│   ├── dealDocTypes.js       Document types, templates, prompts, local checks
│   ├── dealDocApply.js       Compare and apply documents: deal inputs, T-12, rent roll, IC, closings, insurance, LPA
│   ├── docLibrary.js         Document Library: every document and lease across the firm
│   │  Saving and history
│   ├── cloud.js              Supabase: sign-in, members, audit log (and the old whole-file save)
│   ├── records.js            The firm's data saved record by record (firm_records), merges, live updates
│   ├── audit.js              Change log: detect changes, merge repeat edits, bulk entries
│   ├── revert.js             Revert a logged change; restore a record as of a date
│   ├── workspace.js          Checks a backup file; clears data older versions left in the browser
│   ├── tabs.js               The tabs, by area (TAB_GROUPS)
│   ├── version.js            Version number and release date
│   │  Sample data (all fictional)
│   ├── sampleFund.js         Model Fund I, built in one place (the app and the tests use it)
│   ├── samplePortfolio.js    The nine sample assets, deal snapshots, SAMPLE_DATA_VERSION
│   ├── backtest.js           Each stress factor's history of yearly moves: odds counted from history, the held-up table, the replay of a real year (1.2.18)
│   ├── riskAdjusted.js       One asset's return for the risk taken: Sharpe, Sortino, the chance of missing the target, the worst 5% (1.2.19)
│   ├── saleShare.js          The share of each asset's DCF (10yr) value that is the sale, by portfolio; where the profit comes from (1.2.18)
│   ├── refinance.js          A refinance as a new loan: its year, the loan in force on a date, the loan history, the form's preview (1.2.21)
│   ├── sampleRefinance.js    The planned refinance on one sample asset, worked out from the asset (1.2.21)
│   ├── loanTerms.js          A read loan document into the refinance form or the Underwriter's loan fields (1.2.21)
│   ├── loanRead.js           Sends a loan document to be read in the app, with the person's own sign-in (1.2.21)
│   ├── serviceStore.js       A data service's files kept whole (public.service_files): split, save, load, match a market later, remove (1.2.20)
│   ├── serviceComps.js       A data service's sales comps, rent comps, grades and local cap rates for one asset, read-only (1.2.17)
│   ├── sampleRentRolls.js    Model Fund I rent rolls with a 20–40% mark to market
│   ├── sampleLeaseSteps.js / .json  The rent steps each sample lease states
│   ├── sampleDocTerms.js / .json    What the sample documents add to Model Fund I
│   ├── sampleDocChanges.json, sampleTermChanges.json  By sample data version: documents and figures to replace
│   ├── sampleDocs.js         Add sample documents: uploads the bundled sample documents
│   ├── sampleAssetFacts.js   Building and site facts and SNDA status for the sample assets
│   ├── sampleCapital.js      Sample capital projects and unit mix
│   ├── sampleComps.js        Sample sales comps and rent comps
│   ├── sampleConstruction.js, sampleConstructionLoad.js  Sample construction jobs and invoices
│   ├── sampleCredit.js, sampleCreditReports.json  Sample tenant credit, screenings and aged rent
│   ├── sampleFundData.js     Portfolio-level sample records on Model Fund I (plan, proposals, reports…)
│   ├── sampleBenchmarks.json The sample benchmark series
│   ├── sampleLeasing.js      Sample prospects, leasing managers and rent comps
│   ├── sampleMarket.js       Sample marks and market data
│   ├── sampleMedia.js        Drawn photos and floor plans for the sample assets
│   ├── samplePipeline.js     Sample pipeline deals
│   ├── samplePipelineUw.js   Their sample underwritings (1.1.35)
│   ├── samplePlans.js        Sample business plans and actuals
│   ├── samplePropertyMgmt.js Sample Property Management rows
│   ├── sampleResearch.js     Sample third-party research
│   ├── sampleRiskData.js     Sample lenders, cap providers and environmental entries
│   ├── sampleTenantInsurance.js  Sample tenant insurance records
│   ├── sampleVentures.js     The sample joint venture and separate account
│   ├── sampleVentureData.js  Their business plans, leasing, credit, property management, proposals
│   ├── sampleRefresh.js      Re-makes saved sample records after the 1.1.32 loan holdback
│   └── testScenario.js       "Load test scenario" data
├── supabase/                 Database scripts, run by hand in the Supabase SQL Editor (§12.2)
│   ├── setup.sql             Firms, members, invites, the change log, sign-in rules
│   ├── leases.sql            Lease documents table and the private "leases" file store
│   ├── tenant_credit.sql     Tenant credit documents (owners and editors only)
│   ├── deal_documents.sql    Deal and portfolio documents table and the "deal-docs" file store
│   ├── deal_documents_fund_audit.sql  Logs moving an LPA / PPM to another portfolio
│   ├── asset_photos.sql      The "asset-photos" file store
│   ├── firm_records.sql      The firm's data record by record, save_records, live updates
│   ├── firm_record_versions.sql  History of every replaced record version
│   ├── dispositions_doc_types.sql, acquisition_doc_types.sql, portfolio_doc_types.sql  More document types
│   ├── release_1_1_15.sql    1.1.15: every member reads documents; a save can't replace a new record
│   ├── release_1_1_31.sql    1.1.31: confirmed-email invites; a firm can't be deleted; old save refused
│   ├── model_fund_capital_activity.sql  One-off (11/29): clears hand-typed capital activity on Model Fund I
│   ├── release_1_1_34.sql    1.1.34: the database's own change-log line per save; a changed credit row re-checked
│   ├── release_1_2_7.sql     1.2.7: a sold asset is locked in the database too
│   ├── release_1_2_10.sql    1.2.10: Chat's settings, its list of people, the month's usage and each person's past chats
│   └── functions/chat/       1.2.10: the Chat function (index.ts, core.ts). It is deployed to Supabase, not run by hand; the only place the Anthropic key is read
├── scripts/                  Generators for the fictional sample material (run by hand; not part of the site); `copy-manual.cjs` copies this manual into the site before each build (1.2.0)
│   ├── sample-deal-docs/     export_fund.cjs (Model Fund I as the app builds it → fund.json), deal_docs.py,
│   │                         disposition_docs.py, more_docs.cjs, asset_facts.cjs, pm_docs.cjs, research_docs.cjs,
│   │                         gp_agreements.cjs, tenant_credit.cjs, tenant_screening.cjs, venture_docs.cjs (the
│   │                         documents and their abstracts), print_html.cjs (HTML → PDF), make_terms.cjs
│   │                         (→ lib/sampleDocTerms.json), copy_public.cjs (→ public/sample-docs)
│   ├── sample-leases/        leases.py, generate.py, build_fund.py, pdf.cjs (the sample leases), abstract_all.py,
│   │                         abstract_07.py (draft abstracts), make_steps.cjs (→ lib/sampleLeaseSteps.json)
│   ├── sample-yardi/generate.cjs       Yardi-style sample exports (aged receivables, tenant ledger, income statement and others)
│   ├── sample-media/generate.cjs       Drawn photos and floor plans (→ public/sample-media)
│   └── sample-benchmarks/make_benchmarks.cjs  → lib/sampleBenchmarks.json
├── tests/
│   ├── run-node.cjs          Runs every check in tests/node (npm test)
│   ├── run-e2e.cjs           Serves the built site and runs every browser test in tests/e2e (npm run test:e2e)
│   ├── node/                 Checks of the calculations and data (no browser), one file per phase or release:
│   │   ├── sampleTieOut.test.cjs      Sample documents against the app (runs every time; fails on any difference)
│   │   ├── screenTieOut1133.test.cjs  One screen against another
│   │   ├── coverage1122.test.cjs      Every tab and document type has sample data
│   │   ├── coverage1133.test.cjs      Underwriter model against the full model, and other money maths
│   │   ├── defs1133.test.cjs, format1133.test.cjs  One definition per figure; one set of formats
│   │   ├── waterfall.test.cjs, review1112/1115/1131.test.cjs  Waterfall and XIRR worked cases; review fixes
│   │   ├── holdback1132.test.cjs, capitalMix1130.test.cjs  Loan holdback; capital projects and unit mix
│   │   ├── phaseC … phaseZ, phaseI2, phaseT3, phaseU2, phasePicker  One per phase (§13 Phases)
│   │   ├── phaseQ.test.cjs, recordsMerge.test.cjs  Record-by-record storage and merged saves
│   │   ├── revert.test.cjs, hosting.test.cjs, layout.test.cjs, stress.test.cjs
│   │   ├── acqdocs, dispositionDocs, dispositionCandidates, docLibrary, docs1123, research, research1121,
│   │   │   marketCheck, metrics1116, facts1117, lenderInsurance, portfolioTypes, setup1129, quarterSummary,
│   │   │   assetReport, screenerPicker  Documents, comps, setup and reports
│   │   ├── credit118, leasehist1124, leasetoday1125, tenantIns1129, steps1121, pm1113, pmdata1121, pmfee1119
│   │   │                              Tenants, leases and property management
│   │   ├── firmEconomics, gpPartners, sponsorEconomics, fund1122  Finance and portfolio-level sample records
│   │   └── sampleComps, sampleCreditReports, sampleDocs, sampleLeasing, sampleMarket, samplePipeline,
│   │       samplePlans, ventures1126/1127/1128  Each piece of sample data
│   ├── e2e/                  Browser tests (Playwright; the database is mocked), one file per phase or release:
│   │   ├── fixture.cjs, clock.cjs     The fictional test firm; "today" fixed at 11/27/2026
│   │   ├── mockFirm.cjs               The firm's database for the browser suites, saved record by record (1.1.36)
│   │   ├── sampleSync.e2e.cjs, sampleSyncRecords.e2e.cjs, sampleUpgrade1132/1133.e2e.cjs,
│   │   │   sampleLoadFail1133.e2e.cjs The automatic sample load, checked on what is saved
│   │   ├── sampleDocs.e2e.cjs, samplePlans.e2e.cjs  Sample data menu actions
│   │   ├── phaseC … phaseZ, phaseI2, phaseP2, phaseT3, phasePicker  One per phase
│   │   ├── phaseO.e2e.cjs, portfolioSetup1129.e2e.cjs  New / Edit asset and portfolio
│   │   ├── phaseQ.e2e.cjs, leaveDialog.e2e.cjs, revert.e2e.cjs  Saving, leaving with unsaved changes, revert
│   │   ├── layout.e2e.cjs, review1131.e2e.cjs  Header and tabs; review fixes on the screens
│   │   ├── design120.e2e.cjs  The design release: bar, menu, Home, Choose a portfolio, manual, dollar boxes, empty new asset, phone
│   │   └── acq116, acqdocs, research, metrics1116, v11, ventures1126, credit118, facts1117, gpPartners,
│   │       leasehist1124, leasetoday1125, moveout1127, tenantIns1129, capitalMix1130, pm1113  By release
│   ├── regression/           regression.test.cjs: the nine sample deals' returns against expected.json
│   └── fixtures/             Fictional files the tests read (documents, leases, Yardi exports, saved firms)
├── docs/
│   ├── USER_MANUAL.md        This manual
│   ├── DEAL_DOCUMENTS_PLAN.md  The plan: what was decided and built, and what is next
│   ├── review-1.1.30/        The end-to-end review of 1.1.30 (findings and mockups)
│   ├── mockups/              Mockups shown before bigger features
│   └── sample-…/             The sample leases, deal documents, Yardi files, benchmarks, market and pipeline files
├── public/                   Static icons; sample-docs/ and sample-media/ (the bundled sample files)
├── vercel.json                    Vercel: redirects the .vercel.app address to https://baywise.baysidecre.com
├── .github/workflows/tests.yml    Lint, Node, regression and browser tests (browser tests with today fixed at 11/27/2026: tests/e2e/clock.cjs) on every pull request and push to main (Vercel builds and hosts the site, §10)
├── next.config.js            Static export; served at the root on Vercel, under /underwriting-calculator elsewhere
├── package.json / package-lock.json
├── eslint.config.mjs, postcss.config.mjs, jsconfig.json ("@/..." path alias)
├── AGENTS.md / CLAUDE.md     Notes for coding agents
└── README.md
```

**How data flows:** `page.jsx` holds the deals. Each deal has `quick`
(Underwriter inputs), `inputs` (full-model inputs) and a `linked` flag. Every
tab calls `underwrite(inputs)` from `lib/calculations.js`. The Portfolio
Return tab snapshots each deal (`snapshotDeal`) into dated quarterly flows
(`lib/fundTimeline.js`). Those flows go through the subscription line
(`lib/subLine.js`) and the dated waterfall.

---

## 7. Calculation logic and assumptions

> No connector or skill feeds these calculations: every figure is computed
> by the app's own code in your browser from your data (§3 lists what Claude
> used to build and check the app).

Conventions used throughout:

- Year 0 is closing. Years 1…N are annual periods from the acquisition date.
  Deal-level cash flows fall at the end of each year.
- Percentages are entered as percents (6.5 = 6.5%).
- Deal IRR uses annual periods. Fund returns use actual dates (XIRR,
  Actual/365).

### 7.1 Net operating income

**Direct-NOI mode** (Underwriter and all linked deals):

```
NOI_gross(y) = Year-1 NOI × (1 + g)^(y−1)          g = NOI growth %
PM fee(y)    = pmFeePct × NOI_gross(y)             basis "noi" (default)
             = pmFeePct × purchase price           basis "value"
NOI(y)       = NOI_gross(y) − PM fee(y)
```

- The NOI you enter is **before** property management. The PM fee (5%) is an
  operating expense, so NOI, value and DSCR are all net of it.
- Year-1 NOI is the forward 12 months from acquisition.
- Rent-roll TI/leasing is set to zero in this mode.

**Rent-roll mode** (unlinked deals with Rent roll selected), per year:

```
Gross revenue  = (market rent/SF × (1+esc)^(y−1) + other income/SF) × SF
                 + custom income − TI concessions
Vacancy        = gross revenue × vacancy %
EGR            = (gross − vacancy) × (1 − credit loss %)
OpEx           = landlord-paid taxes, insurance (MG, Gross), utilities,
                 maintenance, janitorial (Gross only) + mgmt fee % × EGR
                 + leasing fees/SF + capital reserves/SF + custom opex + AM fees
NOI            = EGR − OpEx
```

- **NNN:** the tenant pays all of these. **MG:** the landlord pays taxes and
  insurance. **Gross:** the landlord pays everything.
- **Rollover (TI/LC)**, normalized:
  - Rolling SF per year = SF ÷ average lease term.
  - The new and renewal shares are set by the renewal probability.
  - TI cost = SF × TI/SF.
  - Leasing commission = SF × rent × term × LC %.
  - TI/LC is deducted below NOI ("adjusted NOI").
- **With a rent roll (Rent Roll tab):** each unit is simulated month by month:
  - Contract rent escalates monthly at (1+esc)^(1/12).
  - At expiry, the unit renews with the renewal probability (blended
    expected values).
  - Expected downtime = round((1 − renewal %) × downtime months), counted
    as vacancy at market rent.
  - **TI and leasing commissions are charged to each unit when it rolls,**
    using that unit's own rent roll figures (TI new / renewal $/SF, LC new /
    renewal %): the renewal share at expiry; the new-lease share at expiry
    if there is no downtime, otherwise in the month the unit is re-let. A
    unit that starts vacant is charged the full new-lease TI and commission
    in the month it is leased. (New-lease TI falls back to the construction
    cost budget, then the property default, only when the unit has none.)
  - Free rent and TI concessions are booked at each rollover.
  - The unit re-leases at market rent (market rent in force that month).
  - Credit loss is applied to net revenue.

### 7.2 Underwriter model (`lib/quickUnderwrite.js`)

```
Loan             = purchase price × LTV            (the full loan; since 1.1.32
                   lender-funded capex is inside it, held back at closing,
                   and no longer added on top)
Equity           = price − loan + closing costs + initial cap cost + capex
AM fee (yearly)  = AM % × equity                   (flat, on invested equity)
CM fee           = CM % × purchase price           basis "value" (the default):
                                                   asset value, every year
                 = CM % × capex, in year 1 only    basis "spend": construction
                                                   spending, which in this model
                                                   is the capital budget

Rate(y)          = min(SOFR(y), cap strike(y)) + spread
Debt service(y)  = balance × rate(y)               (interest-only)
                 or level payment re-amortized each year at that year's rate
                 over the remaining amortization term

Operating CF(y)  = NOI(y) − debt service − AM fee − CM fee
                   − replacement cap cost(y) − extension fee(y)
Sale (year N)    = NOI(N) ÷ exit cap
Sale costs       = sale price × sale cost %
Net CF(N)        = operating CF(N) + sale − sale costs − loan balance
IRR              = IRR of [−equity, net CF(1) … net CF(N)]
Equity multiple  = Σ net CF ÷ equity
Going-in cap     = year-1 NOI (before PM) ÷ price
```

**Extensions.** Extensions needed = min(available extensions, ⌈(hold −
initial term) ÷ extension term⌉). The fee is charged in the last year of
the term being extended (year 3, then year 4 if needed). It is never charged
in the sale year.

**Warnings** appear when:
- capex pushes the loan above the LTV;
- the hold is longer than the fully extended loan;
- equity must fund a shortfall in some year;
- the exit cap is more than 25 bp below the going-in cap ("returns rely on
  cap-rate compression").

**Sensitivity grid:** NOI growth 0–35% (steps of 5) × exit cap
4.0–7.5%.

### 7.3 Linking Underwriter to the full model (`toMainInputs`)

A linked deal runs the full engine in direct-NOI mode with:
- closing costs as a single line;
- debt sizing limits off (LTV only);
- interest-only for the whole hold (when amortization = 0);
- a floating rate with the per-year SOFR curve;
- a cap hedge whose all-in strike = SOFR strike + spread, with the per-year
  strike schedule, the initial cap premium and the per-year replacement
  costs;
- extension fee as a dollar amount;
- sale costs as one % of the sale price;
- AM fee as % of equity, plus the PM and CM fees.

The quick model and the full engine produce the same cash flows (checked by
a parity script during development).

### 7.4 SOFR by year (`lib/forwardCurve.js`)

- **Pensford source (default):**
  - Year *k* of the hold = the average of the monthly curve resets dated
    in [acquisition + (k−1) yrs, acquisition + k yrs).
  - Months before the curve's first reset (an acquisition date in the
    past, like 2/13/2026) count at the first reset.
  - Years past the curve's end use the last reset.
- **Index:** 30-Day Average SOFR (default) or 1-Month Term SOFR.
- **Manual:** a per-year list, or a flat SOFR % if the list is empty.
- **Anchoring to live:** shift = live NY Fed 30-day average − the curve's
  first 30-day point. Both columns of the curve move by that shift
  (`anchorCurveToLive`).

### 7.5 Rate caps (`lib/capPricer.js`)

**Where it's set.** The rate cap is set on the **Debt** tab (moved from
Underwriter, then called Quick Underwrite, on 11/22/2026; Underwriter
shows a one-line summary).
The settings are initial strike (on SOFR), cap term, renewal strike (reset
to market or same as initial), and pricing (market with an optional vol
shift, or manual costs). A change reprices the caps and updates the cash
flows and returns on every tab:
- **Linked deals:** as before, through Underwriter's mapping.
- **Unlinked deals** (every Model Fund I asset): priced on the deal's own
  loan amount, hold, spread and acquisition date (`capEngineFields`,
  `capSettingsFor` in `lib/quickUnderwrite.js`).

The schedule table shows, for each hold year, the cap in force (initial,
renewal or held), its SOFR strike, the all-in strike (SOFR strike +
spread, the rate each year's interest is capped at), the cost of each
cap when bought, with the total, and the **provider**: the bank or
institution that wrote each cap (typed per cap; years where a cap is only
held show its provider in grey). Providers are saved with the deal
(`quick.capProviders`, keyed by the hold year the cap was bought in) and
changes appear in the change log.

**Schedule.**
- One cap is bought at closing, then a replacement every cap term (1 year)
  while the loan is outstanding. No cap is bought in the exit year.
- **Cost of each replacement** (`capReplacementCostAt` in
  `lib/calculations.js`): the cost entered for that year, when there is
  one; otherwise the flat replacement cost at the end of each cap term. A
  cost of 0 entered for a year is kept as 0. (1.1.15: an empty or short
  list of yearly costs used to make the later replacements free while the
  rate was still capped.)
- Notional = loan amount.
- The initial strike is the cap strike input (3.91%).
- **Reset** renewals are struck at-the-money: the forward SOFR on the
  purchase date, rounded to 0.01%.
- **Same** keeps the initial strike.

**Market pricing** — a strip of monthly caplets, normal (Bachelier) model:

```
caplet = N × τ × DF(pay) × [ (F − K)·Φ(d) + σ√T·φ(d) ],   d = (F − K)/(σ√T)
F   forward SOFR for the month (from the curve)
K   strike
τ   accrual, Actual/360
DF  discount factor from valuation date, compounding monthly curve forwards
T   years from valuation (curve date, 11/20/2026) to caplet start
σ   normal vol: term structure (122–148 bp) × (1 + 4.5% per 1 pt the
    strike is above the forward), plus any "vol shift"
Cost when bought = PV ÷ DF(start)        (forward value at purchase)
```

- A cap whose purchase date is before the valuation date is priced as if
  bought today. Today's market is the only one available.
- **Manual pricing** uses fixed costs instead (initial $350K, replacements
  $250K).

### 7.6 Full engine debt (`lib/calculations.js`)

- **Loan sizing** = the smallest of the enabled limits:
  - LTV × price;
  - year-1 NOI ÷ (loan constant × min DSCR);
  - LTC × (price + closing costs + the capital budget);
  - year-1 NOI ÷ min debt yield.
- **The loan is made in the full amount (1.1.32, your rule of 11/28).**
  The tests are met by the whole loan. Lender-funded capex and the TI
  reserve are **inside** it: held back at closing and drawn as the work is
  done. They are no longer added on top.
  - **Funded at closing** = loan − capital holdback − TI holdback.
  - **Capital holdback** (base case) = the lender-funded capital budget.
    Each listed capital project's budget is drawn evenly over its months,
    from its start month; an undated contingency is drawn with the last
    project month. With no project list the whole amount is drawn at
    closing.
  - **Interest** runs only on what has been drawn (each month's draw from
    mid-month), unless the loan charges interest on undrawn dollars.
  - **From the loan documents:** a loan term sheet or loan agreement
    applied on Documents states its own loan amount, capital holdback, TI
    holdback, whether interest runs on undrawn dollars, and the release
    conditions. Those replace the base case for that asset and feed the
    final underwriting and the IC memo. The Debt tab says which is in use.
- **Default tests:** min DSCR 1.25×, max LTC 75% and min debt yield 8% are
  on for every Model Fund I asset and for new deals (Deal inputs → Loan
  Sizing Constraints; each can be switched off or changed per asset).
  Data saved earlier got them once when it opened (`sizingModel`, values
  already entered kept). At these levels LTV (65%) still sets every Fund I
  loan, so loans and returns did not change; the Asset Summary shows the
  cushion to the next test. Deals linked to Underwriter size on LTV
  only.
- **Loan constant** = the rate if IO, else annual payment ÷ loan.
- **Effective rate** = (SOFR(y) + spread), capped at the strike while a cap
  is in force. A swap fixes it at the swap rate for the swap term. Fixed-rate
  loans use the fixed rate.
- **Equity** = price + closing costs + cap premium + capex − loan. (At
  closing the loan funds less than its full amount by the holdbacks, and
  the capex the loan pays for is not yet spent, so this is the same as
  price + costs + any capex the loan does not fund − the loan funded at
  closing.)
- **TI reserve** (optional): the lender holds back $/SF **inside the loan**
  (1.1.32; it was extra money on top) and releases it toward TI/LC when
  that year's DSCR ≥ the draw test (1.10×). Draws are added to the loan
  balance, which never passes the full loan.
- **Covenants** (Debt tab):
  - DSCR = NOI ÷ debt service.
  - Debt yield = NOI ÷ balance.
  - LTV = balance ÷ (NOI ÷ exit cap).
  - Occupancy = (gross − vacancy) ÷ gross.
  - "Warn" means within 5% of the limit.

**How this works (the link under the page's heading, since 1.3.2).** The asset's loan, the tests that size it, and its rate protection.
- The loan is the smallest that the tests switched on allow: loan to value, debt service coverage, loan to cost and debt yield. A loan agreement that states its own amount replaces them.
- DSCR = NOI ÷ debt service. Debt yield = NOI ÷ the loan balance.
- A floating rate is SOFR plus the spread, limited by the rate cap's strike while a cap is in force. A fixed loan uses its fixed rate.
- Equity = price + closing costs + the rate cap's cost + capital spending − the loan.
- All tests pass needs both the DSCR and the LTV to be good. Otherwise the answer names the weak one.
- Loan setup holds the loan in force, and the buttons to read a term sheet or loan agreement or to type the terms.

### 7.7 Deal cash flow and returns

```
Pre-tax CF(y)  = NOI − (TI/LC − TI reserve draw) − debt service − extension fee
                 − replacement cap − AM fee (direct NOI) − CM fee
Exit value     = NOI(final year) ÷ exit cap
Sale costs     = broker % + transfer % + title % of exit value + legal + misc
Reversion      = exit value − sale costs − loan balance
CM fee(y)      = CM % × purchase price                       basis "value" (default)
               = CM % × (capital budget in year 1            basis "spend" (1.1.26)
                         + that year's tenant improvements)
                 (not leasing commissions or free rent; with Direct NOI
                 there are no modelled tenant improvements)
IRR flows      = [−equity, CF1, …, CF(N) + reversion]
Equity multiple = (Σ CF + reversion) ÷ equity
Cash-on-cash   = CF(y) ÷ equity;  year-1 and average
NPV            = at 8%
DSCR (year 1)  = NOI ÷ debt service
```

IRR is solved by bisection between −99.99% and 1,000%. It shows "—" when the
flows never change sign.

**Unlevered** (Cash Flow tab):
- Invested = price + closing costs (excluding lender title and origination)
  + capex.
- Annual flow = NOI − TI/LC − CM fee.
- Exit = exit value − sale costs.

**Peak equity** = the lowest cumulative levered cash; **payback** = the first
year cumulative cash turns positive.

**Actual loan.** When a loan agreement has been applied
(`loanAmountActual` > 0), the loan is that amount instead of the lesser of
the sizing tests (§7.28).

**Realized sale.** When a disposition closing statement has been applied
(`realizedSalePrice` > 0), the exit value is the actual sale price instead
of exit NOI ÷ exit cap, and `realizedSellingCosts` (when given) replaces
the modelled selling costs.

**How this works (the link under the page's heading, since 1.3.2).** The asset's cash flows by year, from closing to sale.
- Uses and sources at closing show what is paid at closing and where the money comes from.
- Levered figures are on the equity invested. Unlevered figures treat the asset as bought all in cash.
- Cash flow to equity each year is NOI less tenant improvement and leasing costs, debt service, rate cap and extension costs, and fees.
- Sale value = the final year's NOI ÷ the exit cap rate. Net sale proceeds = sale value − sale costs − the loan balance.
- Peak equity is the most cash out at any point. Payback is the first year the cumulative cash turns positive.

### 7.8 Deal-level waterfall (Asset Return tab)

Since 1.1.12 this is the same engine as the fund waterfall (§7.10), run on
the deal's annual IRR flows a year apart, with all income treated like
sale proceeds. Negative flows are called pro rata.

**How this works (the link under the page's heading, since 1.3.2).** The asset's returns, and how they split between investors and the GP.
- Gross IRR is worked out on the equity in and each year's cash to equity, sale included, before promote.
- Equity multiple = total distributions ÷ equity. Year 1 cash-on-cash = year 1 cash flow before tax ÷ equity.
- Going-in cap rate = year 1 NOI ÷ purchase price. DSCR = NOI ÷ debt service.
- The LP / GP waterfall is the one the portfolio uses, run on the asset's yearly cash flows.
- IRR, equity multiple, year 1 cash-on-cash and DSCR are flagged below 14%, 2.0x, 7% and 1.25x.

### 7.9 Fund timeline and quarterly distributions (`lib/fundTimeline.js`)

**Dates.**
- Investment period end = final close + 2 years.
- Fund end = final close + 5 years.
- Fully extended = + 2 × 1 year.
- Defaults (12/31/2025 close): 12/31/2027, 12/31/2030, 12/31/2032.
- Deals bought outside the investment period, or exiting after the extended
  end, are flagged.

**Asset flows.**
- Each asset's annual operating cash is spread evenly by day across its hold
  year.
- It is paid at each calendar quarter end; the final stub is paid at exit.
- Sale proceeds (reversion) are a separate capital event on the exit date.

**Distribution policy.**
- **Reserve (default):**
  - Each asset keeps a reserve = reserve years (1) × that hold year's
    (debt service + TI/LC + AM fee + PM fee + CM fee).
  - Positive quarterly income first tops the reserve up; the rest is
    distributed.
  - Negative quarters draw on the reserve first, then become capital calls.
- **Payout %:** distribute that % of each positive quarter and reserve the
  rest.
- Either way, the reserve left at exit is released on the exit date as
  income (pref, then return of capital), ahead of the sale proceeds.

### 7.10 Fund waterfall (dated)

Events run in date order: calls, then income, then capital, then fees on the
same date.

- **Calls** are split LP / GP by the GP commitment (5% GP, 95% LP).
- **LP pref (9%)** compounds annually by actual days on outstanding LP
  capital plus unpaid pref: pref += (capital + pref) × ((1+9%)^(days/365) − 1).
- **Income events** (incomeTreatment "pref then ROC", the default):
  1. Pay accrued pref.
  2. Return capital, LP then GP.
  3. Anything left is held and added to the next capital event.
  - Promote is never paid from income.
- **GP capital is paid pro rata (1.1.12).** The GP's capital takes its
  share (5%) of every distribution, with no pref and no promote on it. The
  steps below run on the LPs' share only. Before 1.1.12 the GP's capital
  came back after the LPs' and the catch-up counted its profit, which
  overpaid the promote.
- **Capital events** (sales), on the LPs' share:
  1. Pref.
  2. Return of LP capital.
  3. **GP catch-up:** the GP takes the catch-up % (100%) of each dollar
     until its promote equals the first tier's GP share (20%) of the LPs'
     profit plus the promote. With a catch-up below 100% the LPs get the
     rest of each dollar.
  4. **Tier splits.**
- **Tiers (1.1.12): marginal by default.** 80/20 until the LPs reach a 12%
  IRR, 70/30 from there to an 18% IRR, 60/40 above. Each split applies only
  to the dollars inside its tier, so more proceeds never pay the LPs less.
  The engine keeps a balance per hurdle that grows at the hurdle rate, rises
  with LP contributions and falls with LP distributions; a tier ends when
  its balance reaches zero.
  - **Fund terms → Promote tier method** can be set to **Cliff** (the method
    before 1.1.12): one tier, chosen from the whole project's IRR, applies to
    all of the profit above the pref.
  - When Claude reads an LPA, the tiers and the tier method are read from it
    and offered as fund terms. The sample Model Fund I LPA states marginal
    tiers.
- **The promote** shown everywhere (GP Economics, Total Economics, sale
  distributions) is the carry from steps 3 and 4 only. The GP's return on
  its own capital is shown separately.
- **Worked example** (in `tests/node/waterfall.test.cjs`): $100 in ($90 LP,
  $10 GP), $200 back a year later, 8% pref, 100% catch-up, 80/20. GP capital
  gets $20. Of the LPs' $180: pref $7.20, capital $90, catch-up $1.80, then
  $81 split 80/20. Promote $18 (20% of the $90 profit on the LPs' side); LP
  profit $72; GP profit $28.
- **Fund expenses:** the management fee and sub line costs are fund-level
  expenses, paid from fund cash, then the line, before income is
  distributed (§7.20). Capital for them is assumed called only when both are
  exhausted (fee part LP-only); the waterfall adds no fee of its own.

**Returns shown:**
- **Gross:** XIRR of the assets' gross quarterly flows, before the
  reserve policy, fund fees and promote. Multiple = distributions ÷
  contributions.
- **Net fund:** XIRR of LP + GP flows after the waterfall, the sub line and
  fund fees.
- **Net LP:** XIRR of LP flows. Multiple = LP distributions ÷ LP
  contributions.

**How this works (the link under the page's heading, since 1.3.2).** The portfolio's NAV, its returns before and after fees and promote, its capital and its cash flows.
- The four sub-tabs are NAV, Returns, Capital and Cash flows.
- Gross return is worked out on the assets' own cash flows, before the portfolio's reserves, fees and promote.
- Net to investors is worked out on the investors' cash flows, after the waterfall, the subscription line and the portfolio's fees.
- The waterfall pays the investors' preferred return, then returns capital, then the GP catch-up and the promote tiers set in the portfolio's terms.
- Each asset's yearly operating cash is spread across its year and paid at each quarter end. Sale proceeds are paid on the sale date.

### 7.11 Subscription line (`lib/subLine.js`)

Simulated day by day from final close:

- **Facility** = 80% × total commitments (or × planned calls if no
  commitments are entered).
- Each capital call draws on the line up to its remaining room. Anything
  above that is called from LPs that day.
- Each draw is repaid by an LP capital call **365 days** later.
- **Interest** = balance × (forward 30-day average SOFR that day + 1.75%)
  ÷ 360, accrued daily.
- **Unused fee** = undrawn amount × 0.25% ÷ 360, accrued daily from final
  close until the later of the investment-period end and the last repayment.
- Accrued interest and fees are added to each repayment call, so they are a
  cost to LPs.
- The card shows net returns with and without the line.

### 7.12 Capital called and dry powder

There are two modes, depending on whether the fund has any **capital
activity** entered.

**Model only (no entries).** The model assumes every purchase draws on the
sub line and is repaid by a capital call after the max days (365):

- **Called to date** = LP + GP capital calls (including fee and sub-line
  repayment calls) dated on or before today.
- **Dry powder today** = commitments − called to date − modelled sub line
  balance.
- **Planned calls** = all modelled calls for the fund's current deals.
- **Uncommitted** = commitments − planned calls.
- **Dry powder at IP end** = commitments − calls through the
  investment-period end − line balance then.

**With capital activity (actuals).** Open Portfolio Return → Capital & dry
powder → **Capital activity (actuals)**, and enter each:

| Type | Purpose |
|---|---|
| Capital call | An acquisition (pick the asset), fees & expenses, sub line repayment, sub line interest & fees, or other |
| Sub line draw | Usually an acquisition (pick the asset) |
| Sub line repayment | Pay-down of the line (usually alongside a capital call tagged "Sub line repayment") |

Amounts are LP + GP. **Import…** reads Excel or CSV. It needs Date and
Amount columns; Type, Purpose (asset name or description) and Notes are
optional, and "paydown"/"draw"/"call" wording is recognized. **Export**
writes the ledger, with the running totals below as extra "(calculated)"
columns that **Import…** ignores, and doubles as a template.

**Running totals.** The ledger lists entries in date order (same-day
entries in the order entered). After each entry it shows:

```
Called to date   = Σ capital calls up to and including this entry
Line balance     = Σ draws − Σ repayments up to and including this entry
Dry powder       = commitments − called to date − line balance
                   (shown when the fund has commitments)
```

A **Total** row repeats the final figures with total calls, draws and
repayments. Running totals include entries dated after today, so the last
row can differ from the card's "today" figures; a negative line balance or
dry powder is shown in red.

Then:

```
Called to date        = Σ capital calls dated ≤ today
Sub line today        = Σ draws − Σ repayments dated ≤ today
Dry powder today      = commitments − called to date − sub line today
Future needs          = model capital needs dated after today: purchase
                        equity (except assets an entry is tagged to),
                        shortfall calls and fund fees, before any sub line
Commitments used      = called + sub line + future needs
Uncommitted           = dry powder today − future needs
Dry powder at IP end  = dry powder today − future needs up to the IP end
                        (after the IP: commitments − calls − line at IP end)
```

- **Untagged purchases:** if the model dates a purchase on or before today
  and no entry is tagged to that asset, the card flags it. Until you tag it,
  its equity is assumed called on the model date: it counts against dry
  powder and appears as an LP call in fund returns. Tag the call or draw that
  funded it, or move the asset's acquisition date if it hasn't closed.
- **Model comparison:** the card also shows what the model alone assumed
  for called capital and the line balance, for comparison.
**Net returns and valuations with actuals** (`lib/fundFlows.js`). The fund
waterfall (§7.10), the header's Net fund / Net LP figures, the quarterly
schedule and the Valuation tab's net LP interim returns (§7.15) all run on
the same LP cash flows:

- **Up to today:** the actual capital calls entered (including fee, line
  repayment and line interest calls). The model's capital needs dated on or
  before today are dropped, except untagged purchases (above).
- **Line draws still outstanding today:** actual draws less repayments,
  first in first out. Each is repaid by an LP call max days after its draw
  date (or tomorrow if that has passed). Interest accrues from tomorrow at
  the forward 30-day average SOFR + spread.
- **After today:** the model's capital needs (unfunded purchases and
  shortfalls) draw on the line's remaining capacity as in the model.
- **Fund expenses** (§7.20): calculated over the whole life. Up to today the
  expenses, their line draws and repayments appear as **Automatic** entries
  (Source column); capital calls never do. A capital call you enter for
  fees or sub line interest replaces the model's assumed expense call for
  that quarter.
- **Asset income and sale proceeds:** always the model's. Actual
  distributions are not entered.
- **Sub line balance:** the actual balance up to today, then the projection.
  Valuations deducts it before the hypothetical liquidation.

The Net fund and Net LP tiles and the Valuations net LP card show an
**actual calls** tag in this mode. The Subscription line card shows the
model-only figures for comparison, and its peak, interest and fees cover
tomorrow onward.

- **Saving:** entries are stored with the fund's terms and saved with
  your firm's data.
- **Not modeled:** recycling of returned capital.

### 7.13 Sample portfolio (`lib/samplePortfolio.js`)

**Everything ties out (1.1.13).** Model Fund I is built in one place
(`lib/sampleFund.js`), and every sample document, lease, sale document,
Yardi file and construction job is written from it, so a document and the
app never disagree. `tests/node/sampleTieOut.test.cjs` (111 checks) runs with
every test run and fails on any difference; it has no exceptions list. The
steps to rebuild the documents are in `docs/sample-deal-docs/README.md`.
- **What the fund now also holds:** the facts that used to exist only in the
  documents (lender, covenants and reporting, executed rate caps, contract
  dates and deposits, the IC approval and its conditions, closing figures,
  the LPA's investment limits, each lease's start date and deposit), read
  from the documents with the app's own apply functions
  (`lib/sampleDocTerms.json`). None of them changes a modelled number: the
  fund's returns are the same with and without them, and the test checks it.
- **Sales:** three sales in progress (Route 9 Small Bay under contract;
  Harbor Light Industrial and Mill Creek Business Park with an offer), each
  with its broker opinion of value and offers. No asset is sold, so there is
  no sample sale closing statement.
- **Legal entities:** the fund, the GP and nine property companies, with an
  ownership chart on Portfolio Summary; the documents use the same names.
- **Property managers:** every sample asset has one, at the sponsor.
- **Version 10 (1.1.23):** a sample document for each document type that
  had none: 23 new documents and five research copies (below), a leasing
  prospect with fixed terms on Airport Flex Park's vacant unit (Example Bike
  Works LLC) for the leasing documents, and third-party research items of
  the remaining types (appraisal, environmental, property condition, tenant
  credit and zoning on Airport Flex Park; the broker opinion on Harbor
  Light). A leasing document is filed only when the asset has that prospect,
  the rent comp report only when the asset holds the comps it lists, and a
  research file only on a research item the asset holds.
- **Version 11 (1.1.26):** the sample joint venture and separate account
  (below).
- **Version 12 (1.1.27):** their 13 documents, building and site facts on
  their four assets, and a tenant that moved out (below); Model Fund I's
  construction management fee moves to construction spending, and its IC
  memo and IC presentation are replaced with copies that state the return
  on that basis.
- **Version 13 (1.1.28):** the two portfolios' business plans, leasing
  prospects, tenant credit stories and aged receivables, Property Management
  rows and distribution proposals (below).
- **Version 14 (1.1.29):** what New Portfolio Setup records on the joint
  venture and the separate account (the investor, target return, agreement
  dates and restrictions), with their two agreements replaced by copies that
  state it; and, on Model Fund I, when proof of insurance was requested and
  received for the nine tenants with a sample lease. The tenant with the
  sample certificate (Blue Mesa Fulfillment, Airport Flex Park) shows as in
  place; the other eight as proof requested; every other tenant as no lease
  on file.
- **Version 15 (1.1.30):** on all 13 sample assets, the Capex Budget as a
  list of capital projects (the same total, to the dollar; in the closing
  model and in the business plan's Capital plan), and a use and office SF on
  every unit, adding up to the building's Office SF, with mix targets. Model
  Fund I also gets the sample capital jobs its plans' "Spent" is read from
  (§7.67).
- **Version 16 (1.1.32):** the loan holdback (§7.6). On all 13 sample
  assets the loan is the smallest of its sizing tests, with the
  lender-funded capital budget held back inside it; equity is higher by
  that budget. The two loan agreements, their rate caps, the IC memo and
  presentation, the acquisition closing statement, the lender appraisal,
  the term sheet, four SNDAs and the joint venture's sale closing statement
  and distribution notice are rewritten to state the new figures. Sample
  records that were saved with the old loan (the joint venture and separate
  account assets' plan budgets, the sold asset's loan payoff, each
  portfolio's sample capital activity, original plan and targets, issued
  report and distribution proposals) are rebuilt by the load. Only the
  sample's own records are touched: a plan you revised, your own proposal
  or capital activity row, and any figure you changed are left as they are.
- **Version 19 (1.1.36):** the sample IC memo for Airport Flex Park lists
  the underwriting's four capital projects, one line each (roof replacement
  $180,000, LED lighting $50,000, exterior painting $40,000, contingency
  $30,000), and says they total the $300,000 capex budget. The load removes
  the earlier copy of that one document and files the new one. Nothing else
  in the sample data changes, and the memo's approved figures are the same.
- **Version 20 (1.1.37):** Rent Delinquency's sample records. Every tenant
  past due in Model Fund I, the sample joint venture and the sample separate
  account gets a collection status (from how old its balance is), a "next
  step by" date and dated notes, marked "Sample data (fictional)"; a tenant
  you have already given a status or a note is left alone. Model Fund I's
  latest sample aged report also gains two charges for the tenant that is
  furthest behind: its CAM share for two months (15% of its rent) and a late
  fee (5% of its rent past due), so the tab's charges have sample rows.
- **Version 18 (1.1.35):** the sample pipeline deals' sample underwritings
  (§7.69). The five sample pipeline deals no longer carry a target
  portfolio. Each has one underwriting, in its sample portfolio (Model Fund
  I for three, the sample joint venture for two), and the deal under
  contract, Example Crossroads Logistics, has a second one in the sample
  joint venture: a copy of the first at a loan-to-value five points lower,
  so the comparison and the conversion choice have something to show. On a
  firm that already has the sample deals, every model it holds is kept (a
  deal with a model and a target portfolio reads as that portfolio's
  underwriting); only what is missing is added. No sample document changed.
- **Version 17 (1.1.33):** one definition per figure (§7.68). No sample
  document changed (each was re-made and its text compared). On a firm that
  already has the sample data, the load rebuilds the sample records that
  were saved under the old definitions, each only where it is still the
  sample's own: every sample asset's one plan revision (its WALT target is
  now weighted by rent), the sample actuals (their lines now add up to NOI
  to the cent), and each portfolio's original plan, issued report and
  Portfolio Impact scenario (the gross multiple, and the value of an asset
  held at cost). Where Model Fund I has no capital activity, one line draw
  per purchase is added, each the asset's own equity at closing. Three
  rules of the load changed: a limit you changed on Model Fund I is kept
  and one you removed stays removed; the steps that add "only where there
  is none" no longer run again on a fund that has been through this
  release, so a sample item you removed stays removed; and the removal of
  superseded sample documents is recorded on its own
  (`sampleDocsRemovedFor`), so a failed upload no longer causes the
  documents to be deleted and uploaded again at every open.

**Model Fund I's construction management fee (1.1.27).** The fund's nine
assets now charge construction management at 1.5% of construction spending
(the capital budget and tenant improvements), as the joint venture and
separate account do, instead of 1.5% of the purchase price every year. The
fee is below NOI, so NOI and values do not move; cash flow and returns rise
(test copy: Airport Flex Park 31.0% to 33.7%; the fund's fee over the holds
$5,184,000 to $121,068). The load switches an asset only where it still
holds the earlier sample fee (1.5% on asset value): a fee or basis you
changed is left alone. With the lower fee the fund has cash to distribute
for last quarter, so Distribution Analysis now has a sample proposal.

**Sample joint venture and separate account (1.1.26, `lib/sampleVentures.js`).**
Two more fictional portfolios load beside Model Fund I, so the joint venture
and separate account screens, a sold asset, an asset behind its plan and
assets owned for several years can be tested without typing anything in.

| Portfolio | Type | Set up | Commitments | Investor | Outside GP partner |
|---|---|---|---|---|---|
| Sample Industrial Venture I | Joint venture | 2022 | $80,000,000 | Example Pension Fund | Placeholder Capital Partners LP |
| Sample Separate Account A | Separate account | 2023 | $25,000,000 | Fictional Insurance Company | Demo Holdings Family Office |

- **Terms (as you set them, 11/27).** Asset management 0.75% a year (joint
  venture) and 1.25% (separate account), charged on invested equity as the
  portfolio's fee; property management 5.0%; construction management 1.5%
  of construction spending (the capital budget and tenant improvements;
  §7.13 below).
  An 8% preferred return, then 20% of profit to the sponsor side up to a 14%
  IRR and 30% above, with no catch-up. The sponsor co-invests 10%; the
  outside GP partner funds half of that and takes 25% of the promote.
- **Assets.** Each is about $50,000,000 with 60 to 80 units and a four-year
  hold, with fixed past dates:

  | Asset | Portfolio | Bought | Units | Price | Story |
  |---|---|---|---|---|---|
  | Example Gateway Industrial Park, Phoenix | Joint venture | 6/15/2022 | 72 | $49,500,000 | Sold 6/30/2026 for $85,650,000 (Track Record): 23.6% IRR against 20.2% underwritten |
  | Example Summit Business Center, Las Vegas | Joint venture | 2/28/2023 | 64 | $51,000,000 | On plan: 18.8% against 15.9% underwritten |
  | Example Foundry Flex Park, Salt Lake City | Joint venture | 11/15/2023 | 78 | $48,000,000 | Behind plan: bought 68% leased to reach about 92%, now about 76%; −15.3% against 18.4% underwritten; marked $47,650,000 against a cost of $51,500,000; one tenant moved out with no replacement (1.1.27) |
  | Example Orchard Commerce Center, Denver | Separate account | 6/30/2023 | 68 | $50,500,000 | On plan: 18.0% against 15.4% underwritten |

- **How each is built.** First as it was underwritten at purchase, which is
  kept as the asset's underwriting baseline (the closing model). Then what
  happened since, through the functions the tabs call: the leases signed
  since purchase (the Rent Roll's Add lease), the sale (Dispositions), and,
  for the asset behind plan, the vacant units' longer lease-up, a higher
  exit cap rate and a lower market rent. Each asset has its own fixed rate
  path and cap costs, so neither today's date nor the live rate curve moves
  its figures.
- **Marks.** Year-end appraisals and quarterly internal marks, moving from
  cost toward the value each asset's model now reaches.
- **Tenant credit.** Every tenant in place has its own clean screening
  record (a tenant that moved in since purchase has one in its own name), so
  none shows as missing on Tenant Credit. The credit stories (weak, watch,
  late rent) come with the rest of the tab data in 1.1.28.
- **Pipeline.** Two joint venture deals: Example Ironworks Distribution
  Center (under contract) and Example Prairie Commerce Park (LOI).
- **Their documents** came in 1.1.27 and **the rest of their tab data** in
  1.1.28 (both below).
- **Loading.** Automatic, like the rest of the sample data: a firm that has
  Model Fund I gets them the next time an owner opens Baywise. Only what is
  missing is added; a portfolio, asset or mark you already have is left
  alone.
- **Version 9 (1.1.22):** fund-level records on Model Fund I, each made by
  the same function its tab runs when you press the button, from the fund as
  it is: one subscription line draw per purchase in the capital activity
  ledger (Portfolio Return); the fund model frozen as the **Original plan**
  with its returns as the targets; **Sell now** on the assets with a sale in
  progress (Sell/Hold Analysis); last quarter's internal report, issued
  (Reports); a saved Portfolio Impact scenario for the sample pipeline deal
  under contract (when the firm has it in the Underwriter); and the
  fictional benchmark series for the Benchmarking tab (three indexes, two
  vintage sources, seven monthly series). Only what the fund or firm does
  not have is added. There is no distribution proposal: nothing is
  distributable while every purchase is on the subscription line.
- **Version 8 (1.1.21):** Property Management rows on all nine sample assets
  (a parcel, tax bills, the owner's three policies, four condition findings,
  four service contracts; one tax appeal and one insurance claim in the fund)
  and nine documents on three assets (a tax statement, insurance
  declarations and an HVAC service agreement each); third-party research on
  every asset (a market report and a rent survey) with three market report
  PDFs; and each sample lease's rent steps on its unit. A section or list you
  have started is left alone. Five sample documents whose figures moved with
  the rent steps are replaced, and the saved sample figures they state are
  updated only where the asset still holds the earlier sample value
  (`lib/sampleTermChanges.json`), so anything you changed is kept. A market
  report is filed only on an asset that has its research item.
- **Version 7 (1.1.18), a fix:** version 6 saved the two loans' SNDA rule
  but lost the status of each lease. The step that adds sample tenant credit
  put the unit list back as it was at the start of the load, which wiped
  what an earlier step had set on a unit. It now changes only the credit
  fields (`mergeCreditUpdate`), and this load repairs a firm left that way.
- **Version 6 (1.1.17):** building and site facts on all nine sample assets;
  SNDA statuses on the two assets with a sample loan agreement (Airport Flex
  Park and Route 9 Small Bay); and 16 documents: a property condition report,
  a Phase I report, a survey and a roof warranty on three assets, and four
  signed SNDAs. Facts are added only to a section with nothing in it.
- **Version 5 (1.1.16):** each of the three sample sales gets its own comps
  (its disposition set), copied from that asset's acquisition comps, so they
  are the fund's figures. A sale you started yourself is left alone.
- **Version 4 (1.1.14), a fix:** the load now saves the asset changes
  before it uploads documents, and applies them again before recording the
  version. In 1.1.13 they sat unsaved for about a minute while documents
  uploaded; moving to another tab then showed the unsaved-changes box, and
  **Discard changes** threw them away while the load carried on, so the fund
  was marked up to date with the nine assets' changes missing. Version 4 runs
  the same steps again, so a firm left that way is completed on its next open.
- **Version 3 of the automatic load (1.1.13):** on an owner's open it fills
  those document terms where empty, adds the entities, limits and property
  managers, and replaces the earlier sample documents and leases with the
  rewritten set. It finds the earlier ones only by their old sample file
  names (`lib/sampleDocChanges.json`) and never removes a document you
  uploaded, a lease with tenant credit documents, or a sale you have worked
  on.

**Sample material loads by itself (1.1.12).** When an owner opens a firm
that has Model Fund I and its sample material is older than the app's
(`SAMPLE_DATA_VERSION`, 2 in 1.1.12, 3 in 1.1.13, 4 in 1.1.14, 5 in 1.1.16, 6 in 1.1.17, 7 in 1.1.18, 8 in 1.1.21, 9 in 1.1.22 and 10 in 1.1.23), Baywise adds what is missing with no clicks:
sample tenant credit and aged rent, the sample documents (credit report
PDFs included) and the two sample GP partners with their agreements. It adds
only what isn't there, keeps your own records, logs the update in the Change
log, records the version on the fund and shows a notice. If an item fails it
tries again on the next open. The two GP agreements are **switched on**
(user, 11/27): each is saved as checked with the terms in the document, and
Model Fund I's GP parties are rebuilt from them (Fictional Capital Partners:
40% of the GP capital and 50% of the GP's promote, fund-wide from 1/15/2026;
Sample Family Office: 50% and 40% on Granite Ave Industrial only, from
3/1/2026). The firm's share of the GP capital and promote falls by those
amounts. The Sample data menu still works by hand (its GP agreements stay
"to check").

Model Fund I has **$100M of total commitments** (LP + GP). It holds your
deal plus nine illustrative assets, all owned: acquired 1/30/2026 – 11/13/2026:

| Assumption | Value |
|---|---|
| Size | 18,000–50,000 SF |
| Price | $5.4M–$14.8M |
| Year-1 NOI | $365K–$962K |
| NOI growth | 20–35% |
| Hold | 4 years (all exit in 2030, within the fund term) |
| Exit caps | 6.25–7.00% |
| Spreads | 1.75–2.25% |

Structured like the base deal:
- 65% LTV, lender-funded capex;
- closing costs = 4% of price;
- extension fee = 1.25% of the loan;
- manual cap costs scaled to the loan ($350K / $250K per $7.3M).

### 7.14 Sales comps (`lib/comps.js`)

- **Import.**
  - Finds the header row: the row in the first 25 that matches the most
    known column names.
  - Maps columns by name (CoStar names: Property Address, Sale Date, Sale
    Price, RBA, Price Per SF, Actual Cap Rate, Secondary Type, Ceiling
    Height Range, Percent Leased, True Buyer / Seller Company…). You can
    change any match.
  - Rows with no price, $/SF or cap rate are skipped.
  - $/SF = price ÷ SF when missing (and price = $/SF × SF).
  - Cap rates entered as decimals (0.065) become percents.
- **Adjusted $/SF** = $/SF × (1 + market growth)^(years from sale date to
  your acquisition date) × (1 + comp adjustment %). Sales after the
  acquisition date are discounted back.
- **Statistics:** median, mean, min and max of adjusted $/SF, cap rate and
  size for the included, filtered comps.
- **Comparison with your deal:**
  - Price/SF = price ÷ SF.
  - Going-in cap = year-1 NOI (after PM) ÷ price.
  - Value at comps $/SF = median adjusted $/SF × SF.
  - Value at comps cap = year-1 NOI ÷ median cap.
  - A warning appears if your exit cap is below the comps median.
- **Apply to deal:** exit cap = median cap + spread (25 bp default), rounded
  to 0.01%.

### 7.15 Fair value and interim returns (`lib/valuations.js`)

*Since 1.2.11 the Valuation screen also shows a value worked out by a method you choose, beside the value described here (§7.84). It changes none of the rules in this section.*

Every completed calendar quarter end (on or before today) that an asset is
held, from its acquisition quarter to the quarter before its sale, gets a
mark:

| Quarter | Value used |
|---|---|
| First 6 months: every quarter ending within 6 months of the acquisition date (the acquisition quarter and usually the next), whatever the quarter | Cost = purchase price + the capital budget spent by the quarter end (1.1.33, §7.68: lender-funded capex as it is drawn from the holdback), plus capex entered since. No appraisal is due, and a value entered for these quarters is not used (shown struck through) |
| Q2 and Q4 after that | The independent appraisal you enter or import |
| Q1 and Q3 after that | Last mark rolled forward + capex entered since |
| Any later quarter | An entered value overrides the rule |

For example, an asset bought 1/30/2026 is held at cost at 3/31 and 6/30/2026
(6/30 is within 6 months), and its first appraisal is due at 12/31/2026; one
bought 8/14/2026 is held at cost at 9/30 and 12/31/2026, with its first
appraisal at 6/30/2027 (`COST_HOLD_MONTHS = 6`).

**Appraisal schedule.**
- An appraisal is required at each Q2 and Q4 end after the first 6 months
  (none while the asset is held at cost).
- It is "due" for 60 days after the quarter end, then "overdue".
- Until an appraisal is entered, the asset stays at its roll-forward value.

**Per asset, each quarter:**

```
Equity NAV        = fair value − loan balance + asset cash reserve
Unrealized gain   = fair value − (cost basis + capex since)
Implied cap       = forward 12-month NOI (current hold year) ÷ fair value
Contributions     = asset capital calls to date
Distributions     = asset income + sale distributions to date
Interim IRR       = XIRR of actual flows to date + NAV on the quarter end
TVPI              = (distributions + NAV) ÷ contributions
DPI               = distributions ÷ contributions
RVPI              = NAV ÷ contributions
```

- The loan balance is the balance at the start of the hold year.
- The cash reserve is the balance kept under the distribution policy (§7.9).

**Fund, each quarter:**
- **Fund NAV** = Σ asset NAV.
- **Gross** interim returns use all assets' flows plus fund NAV.
- **Net LP** assumes a hypothetical liquidation on the quarter end:
  1. NAV less the subscription line balance becomes a capital event.
  2. That event runs through the fund waterfall (§7.10) with the actual
     flows to date.
  3. LP NAV is the LP share of that event.
- Net LP shows "n/m" while LPs have funded nothing (purchases still on the
  sub line).
- IRRs over less than one year show "n/m".

Closing costs and cap premiums are not in fair value, so TVPI starts below
1.0× (the J-curve).

**Quarter-over-quarter value change** (`valueTrend`). A table under the
assets shows each asset's fair value for the last four completed quarters up
to the **As of** quarter (fewer if the fund is younger), and under each value
its change from the prior quarter:

```
Change $   = fair value this quarter − fair value last quarter
Change %   = change $ ÷ fair value last quarter
```

- The acquisition quarter has no prior value and shows "Acquired".
- The change includes capex added to the value (roll-forward adds capex).
- **Exit cap (plan)** is the exit cap rate in the asset's plan (the deal's
  exit cap input; the business plan's exit cap once phase I is built).
  **Implied cap now** is forward NOI ÷ fair value at the As of quarter.
- **Fund total:** gross asset value each quarter and its change, which
  includes acquisitions and sales, plus the **same-store** change: only
  assets valued in both quarters. The fund exit cap is weighted by value.

**PDF report: valuation adjustments** (**Export PDF**, `lib/valuationPdf.js`).
A landscape PDF for the As of quarter and the three before it:
1. **Fund summary:** gross asset value, change in $ and %, and same-store %
   by quarter, with the fund's value-weighted exit cap.
2. **By asset:** value, change $ and change % each quarter, exit cap (plan)
   and implied cap.
3. **Adjustment detail:** every asset-quarter whose value changed: prior and
   new value, change, basis (appraisal, internal mark, roll-forward, cost)
   and support (appraiser, cap rate, capex, notes).
4. **Effect on returns** (`valuationImpact`): for each quarter with
   adjustments, returns with the adjustments against returns with each
   adjusted asset carried at its prior-quarter value plus capex (everything
   else unchanged; the whole fund is rerun), for each adjusted asset, the
   fund (gross) and the fund (net LP):

```
Adjustment      = fair value − (prior-quarter value + capex this quarter)
Interim IRR     = without / with, and the change in points
Equity multiple = TVPI, without / with, and the change
Cash-on-cash    = trailing-12-month distributions ÷ contributions
                  (cash-based, so the same with or without)
Cash yield on equity NAV = trailing-12-month distributions ÷ equity NAV
                  (without / with)
```

   IRRs under one year show "n/m", as elsewhere on the tab.

**Import / export.**
- **Import:** Excel or CSV with Asset, Quarter end, Fair value, and
  optionally Source, Appraiser, Cap rate, Capex since last mark and Notes.
  Assets are matched by deal name. Any date in a quarter, or "2026 Q2", is
  filed at that quarter end.
- **Export history:** writes every asset-quarter (the importable columns
  first, then the computed values, including the change from the prior
  quarter in $ and % and the exit cap) and the fund-by-quarter table (with
  the change in gross asset value).
- Marks are saved with your firm's data and included in Download backup /
  Restore from backup.

**How this works (the link under the page's heading, since 1.3.2).** Each asset's fair value by quarter, and what it does to NAV and returns.
- For the first 6 months after purchase an asset is held at cost: the price plus the capital spent.
- After that, Q2 and Q4 are independent appraisals you enter or import. Q1 and Q3 roll the last mark forward and add the capital spent since.
- An appraisal is due for 60 days after the quarter end, then overdue. Until it is entered the asset stays at its rolled-forward value.
- Equity NAV = fair value − the loan balance + the asset's cash reserve. Unrealized gain = fair value − cost and the capital spent since.
- TVPI = (distributions + NAV) ÷ contributions.
- The portfolio's NAV and interim returns are on Portfolio Return.

### 7.16 Asset Summary (`lib/assetSummary.js`)

One row per asset in the selected fund.

| Column | Source |
|---|---|
| Status | Pipeline (acquisition date after today), Owned, or Sold (exit date on or before today) |
| Acquired / Exit, hold | The deal's acquisition date and hold |
| SF, price, $/SF | Deal inputs |
| Location | City and state from the deal's Location |
| Units | Rent roll unit count, else the deal's Units field |
| Occupancy | Leased SF ÷ rent roll SF; — without a rent roll |
| Vacancy | Vacant SF ÷ rent roll SF (100% − occupancy); — without a rent roll |
| WALT | Rent-weighted remaining lease term from today (§7.19); — without a rent roll |
| Loan, loan / price, equity | The full engine. The loan is the full amount (1.1.32: lender-funded capex is held back inside it), so loan / price is never above the LTV input unless a loan agreement states a larger loan. |
| Sized by | The loan sizing test that sets the loan: LTV, DSCR, LTC or Debt Yield (§7.6) |
| Sizing cushion | How much the loan could grow before the next-tightest test binds: next limit ÷ binding limit − 1; amber under 5%; — when only one test is on. The Details panel lists each test's target, the loan it allows and its room. |
| Funding | From capital activity tags: Capital call, Sub line, Call + line, Not tagged, or — when the fund has no activity |
| Yr-1 NOI, going-in cap, exit cap, exit value, IRR, multiple, yr-1 CoC, yr-1 DSCR | The full engine on the deal's current inputs (gross, before fund fees and promote) |
| Fair value, NAV, unrealized, TVPI | The Valuation tab (§7.15), as of the last completed quarter |

**Fund total row:**
- **Summed:** SF, units and all dollar figures.
- **Occupancy, vacancy and WALT:** across assets with a rent roll only
  (occupancy and vacancy weighted by SF, WALT by annual rent).
- **Weighted:** $/SF = total price ÷ total SF; loan / price = total loan ÷
  total price; going-in cap = total year-1 NOI ÷ total price; exit cap =
  total exit NOI ÷ total exit value.
- **IRR:** pooled XIRR of all assets' dated equity cash flows.
- **Multiple:** total distributions ÷ total equity.
- **TVPI:** (total distributions to date + total NAV) ÷ total
  contributions.

**Details.** The Details button under an asset's name opens a panel below
the table with:
- **Terms:** acquisition (price, closing costs, capex and how it's funded,
  cap premium, total cost, year-1 NOI and growth); debt (loan, rate, payments,
  term and extensions, extension fee, cap strike, year-1 DSCR and debt
  yield); fees and exit (AM, PM, CM, exit cap, exit value, sale costs, net
  proceeds).
- **Returns:** equity, peak equity, profit, IRR, multiple, cash-on-cash.
- **Year-by-year cash flow:** NOI (before and after PM), debt service, fees,
  caps, extension fees, cash flow, then the sale, loan payoff and net cash
  flow to equity. Below it: interest rate, DSCR, debt yield, cash-on-cash and
  loan balance by year.
- **History:** the asset's valuation history and the capital activity
  tagged to it.

**Export to Excel** writes every row plus the total.

**How this works (the link under the page's heading, since 1.3.2).** One row for each asset in the portfolio: its status, capital, underwriting and latest valuation.
- Loan, equity, year 1 NOI, cap rates, IRR and multiple come from the asset's model on its current inputs, before the portfolio's fees and promote.
- Occupancy = leased square feet ÷ the rent roll's square feet. WALT is the lease term remaining, weighted by rent. Both show a dash without a rent roll.
- Fair value, NAV, unrealized gain and TVPI come from the Valuation tab, as of the last completed quarter.
- The total row adds up square feet, units and dollars. Its IRR is worked out on all the assets' dated equity cash flows together.
- Click a column to sort. Details opens an asset's full breakdown. Export Excel writes every row and the total.

### 7.17 Change log (`lib/audit.js`)

**The database's own lines (1.1.34).** Once `supabase/release_1_1_34.sql`
has been run, the database itself writes one line for every record that is
created, changed, deleted or restored (area **Saved record**, note "Recorded
by the database"). The app's field-by-field lines are sent by the browser
with each save; someone going around the app could leave them out or make
them up. The database's own line cannot be left out or altered, so it shows
that a save happened, who made it and when, whatever came with it. The
Change log leaves these lines out of the list unless **Show the database's
own lines** is ticked (the box shows how many there are), since an ordinary
save already has its field-by-field lines.

**How changes are detected.** A moment after each edit (a fraction of a
second; this is the change log noticing the edit, not the save to the
database, which follows within 2 minutes: §1, Saving your work), the app
compares what's tracked with what it held before and records one entry per
changed field:

| Entry field | Meaning |
|---|---|
| When | Date and time of the change (this computer's clock in the working log; the database's clock in the verified log) |
| Who | Your signed-in email. Signed out, nothing is saved, and the Change log shows a **Your name** box for what is on screen ("Unknown user" if blank) |
| Area | Deal, Saved deal, Fund terms, Capital activity, Valuation, Sales comps, Forward curve and others |
| Item | The deal, fund, asset or comp |
| Field | What changed, e.g. "Underwriter › Exit cap (%)" or "2026-06-30 › Fair value ($)" |
| From → To | Old and new value ("added" / "removed" for whole items) |

**What is tracked:**
- **Deals:** Underwriter inputs and the deal's own inputs. For linked
  deals, fields that come from Underwriter are logged only on the
  Underwriter side.
- **Everything else:** saved copies, fund terms, capital activity entries,
  valuation marks, sales comps, the pipeline, GP partners and the imported
  forward curve.
- **Not tracked:** which tab or deal is open, the live SOFR shift, and
  calculated results.

**Rules:**
- **Typing merges:** repeated edits to the same field by the same person
  within one minute merge into one entry. An edit that ends where it started
  is dropped.
- **Bulk actions are one entry:** restoring from a backup, loading Model
  Fund I or the test scenario, and clearing test data. Any single save that
  changes more than 60 fields is also one "Bulk change" entry.
- **Size:** the working log keeps the latest 10,000 entries.

**Database (verified) log.** Each save to the database sends the fields
changed since the previous save. The database stamps every row with the
signed-in user's email and the server time, and rows can't be changed or
deleted. The Change log shows this verified log by default (**Database:
Baywise (verified)**), with **Working log** for the app's own working log.

**Storage.** The verified log is the `audit_log` table (§11.13). The
working log is kept on screen while Baywise is open and goes into a
**Download backup** file (`auditLog`). Since the firm's data moved to
record-by-record saving (11/22) the working log is no longer saved back to
the database: what the database holds of it (the `local_log` record) is the
history up to the move, kept for reading. Nothing is kept in the browser.

**Limitations.**
- **The working log isn't tamper-proof.** Anyone who can edit a backup file
  can edit the log in it. Treat it as a working record; the verified log is
  the one to rely on.
- **The verified log records what the app sent with a save.** The database
  stamps who and when; the list of changed fields comes from the app.

### 7.18 Stress test and sensitivity

**Stress sliders:**
- **Vacancy +x pts:**
  - Asset with a rent roll (units): x points of gross rent are lost to
    vacancy each year, on top of the vacancy the unit leases produce
    (`stressVacancyPct`, read only by the rent-roll path of the model).
    **Changed in 1.2.12 (your decision, 12/1):** before, the points went
    to the asset-level vacancy, renewal probability and downtime, which a
    rent-roll asset does not read when its units carry their own settings,
    so the slider, and the Risk Report's "Vacancy +10 pts" line, left the
    return unchanged.
  - Asset without units: vacancy % + x, renewal probability − 2x, downtime
    + 0.15x months.
  - Direct NOI: year-1 NOI × (1 − x%).
- **Rent / NOI growth −x pts** (Lower Rent Increases, 0–15%): cuts market
  rent growth (or NOI growth on direct-NOI deals); a cut larger than the base
  growth means rents fall. Rent bumps written into existing leases are
  unchanged.
- **Rate +x bp:** added to the spread (floating) or the fixed rate.
- **Exit cap +x pts.**
- **Opex +x%:** scales each expense line and the management %.
- **Construction / TI / capex +x%.**
- The portfolio impact re-runs the stressed asset's quarterly flows and
  recomputes the portfolio XIRR.

**Sensitivity:** a 5×5 grid around the base value for any two inputs:

| Input | Step |
|---|---|
| Exit cap | 0.25% |
| Rent / SF | $0.50 |
| Price | 5% |
| NOI growth | 5 pts |
| Year-1 NOI | 5% |

Cells are colored by their difference from the base case.

**How this works (the link under the page's heading, since 1.3.2).** How the asset's return moves when two inputs change together.
- The grid is 5 by 5 around the asset's own value of each input. The whole model is rerun for every cell.
- Choose IRR, equity multiple or year 1 cash-on-cash at the top, then the input for the rows and the input for the columns.
- A step is 0.25 points of exit cap rate, $0.50 of rent a square foot, or 5% of the purchase price.
- An asset on Direct NOI offers NOI growth (5 points a step) and year 1 NOI (5% a step) in place of rent.
- Cells are colored by their difference from the base case.

---

### 7.19 Units and leases (`lib/leases.js`)

**The two portfolios' documents (1.1.27, `scripts/sample-deal-docs/venture_docs.cjs`).**
Thirteen fictional documents load with the two portfolios, each with its
abstract, and each written from the portfolios as the app builds them:

| Document | Filed on | Where it shows |
|---|---|---|
| Joint venture agreement (JVA) | Sample Industrial Venture I | Document Library; Portfolio Summary → the governing document |
| Separate account agreement (SMA) | Sample Separate Account A | The same |
| GP co-investment agreement, one per outside GP partner (2) | Each portfolio | Finance → GP Partners, linked to the agreement already on the list |
| Closing statement, post-closing true-up, distribution notice (3) | Example Gateway Industrial Park's closed sale | Dispositions → Disposition Documents; the closing statement also in the Document Library |
| Phase I and Phase II environmental reports (2) | Example Foundry Flex Park | Asset Summary → building and site facts |
| Appraisal as of 12/31/2025 (4) | Each of the four assets | Valuation: the 12/31/2025 mark |

- **Building and site facts** are on all four assets. Example Foundry Flex
  Park's Phase I recognized a condition (a former dry cleaner next door);
  its Phase II came back clean. A clean Phase II closes the condition, so
  the asset is not flagged for an open environmental item.
- **The separate account agreement** carries a preferred return and promote
  (the SMA document type gained those fields in 1.1.27).
- **The distribution notice** states the amount, which is the sale's net
  proceeds, and, since 1.1.28, what each party receives under the
  waterfall (below).
- **Not included:** a broker opinion, offer or P&S for the sold asset (the
  sale record holds none), and leases for the four assets.

**The two portfolios' remaining tab data (1.1.28, `lib/sampleVentureData.js`).**
Each piece is made from the assets as they are, and loads only where the
asset or portfolio has none.

| Screen | What loads | Where the figures come from |
|---|---|---|
| Asset Business Plan | A plan, closing budget and monthly actuals on all four assets | The plan and budget are the closing model; the actuals are the asset's model today, with the leases signed since purchase |
| Active Leasing | Prospects on the units vacant today and one renewal, on the three held assets | The rent roll as of today; asking rents are the asset's market rent |
| Tenant Credit | One story on each held asset: an open flag, a conditional screening, a tenant with no record | A tenant in place today |
| Aged rent | Two months of aged receivables on each portfolio | Those tenants' rent |
| Property Management | A parcel, tax bills, three policies, property condition items and four service contracts on the three held assets; one tax appeal, one closed claim | The asset's own tax, insurance and repairs assumptions, and its building and site facts |
| Distribution Analysis | Last quarter's proposal on each portfolio; on the joint venture, the sale's net proceeds recorded as paid | What the tab itself finds distributable; the sale's net proceeds, split by the portfolio's waterfall |

- **Plan against actual is underwriting against what happened.** Since
  closing (test copy): Example Gateway Industrial Park +1.6% of budgeted
  NOI, Example Summit Business Center +2.3%, Example Orchard Commerce Center
  +1.7%, and Example Foundry Flex Park −44.7%, with its lease-up milestones
  late and a risk noted. The Asset Watch List shows it for that reason.
- **The sold asset** gets its business plan, with actuals to the sale, and
  nothing else: its leases, credit and property management are the buyer's.
- **Distribution proposals** (test copy): $569,960 for the joint venture and
  $571,355 for the separate account, each split 90 / 10 by capital.
- **The sale's proceeds are distributed to the capital partners per the
  waterfall** (your decision, 11/28). Example Gateway Industrial Park's net
  proceeds of $45,967,456 are recorded on the joint venture as a
  distribution paid on 7/15/2026, the way Distribution Analysis records a
  paid distribution: a paid entry for Q2 2026 and a "Distribution paid"
  entry in capital activity. The waterfall is run on the joint venture's
  cash flows before the sale: $41,370,710 to Example Pension Fund and
  $4,596,746 to the sponsor side. There is no promote on it, because the
  partners have not yet had their capital and the 8% preferred return back,
  so the proceeds go by capital share (90 / 10). The distribution notice
  now states the same amounts (it replaces the 1.1.27 copy). Recording it
  does not change the joint venture's returns, fees or promote.

**Leases signed since purchase (1.1.24, `lib/leaseHistory.js`).** The rent
roll rows are the leases in place on the day the asset was bought: the model
counts each one down from the purchase date and then applies the rollover
assumptions. A lease signed afterwards is added to its unit's history:

- **Where:** Rent Roll → open a unit (▸) → **Leases signed since purchase** →
  **+ Add lease**. Enter renewal or new tenant, the tenant, start and end,
  the rent per SF at the start, the yearly increase, free rent, TI per SF and
  the commission (blank uses the unit's renewal or new-lease rate). A lease
  that started by the purchase date belongs on the rent roll row itself, and
  two leases on a unit may not overlap.
- **Leases in effect today.** On an owned asset, once a lease has been added
  or a lease has ended, the Rent Roll shows a table above the rent roll with
  each unit's lease today: **At purchase**, **Renewal, signed**, **New
  tenant, signed**, **Vacant, next lease recorded**, **Vacant**, or **Ended,
  no lease recorded**. The lease expirations and weighted average lease term
  on the Rent Roll and Asset Summary use the lease today.
- **The model.** For the months a signed lease covers, the unit earns that
  lease's rent (its yearly increase compounds monthly from the lease's
  start; rent steps, when it has them, set each month). The time between
  the earlier lease and the signed one is vacant, at market rent, for the
  actual gap. The signed lease's TI, commission (rent × term × rate) and free
  rent (months ÷ 12 × rent) are charged in the month it starts. The rollover
  assumptions (renewal probability, downtime, market rent) apply only when
  the last signed lease ends. A unit with no signed lease is modelled as
  before.
- **Ended, no lease recorded.** A lease that has ended with nothing newer
  recorded is flagged on its rent roll row, and Home lists one
  action per asset ("N leases have ended with no newer lease recorded").
- **Tenant moved out (1.1.27).** When a tenant leaves and no lease replaces
  it: Rent Roll → open the unit (▸) → **Tenant moved out**. Enter the
  tenant's last day, the reason (lease expired, early termination, default
  or eviction, other) and a note. The lease running that day ends then,
  whether that is early or after holding over. The unit shows **Vacant,
  tenant moved out** and names who left; it is no longer flagged as an
  ended lease. In the model the unit is vacant from the next month, with no
  renewal chance, and is re-let after the unit's downtime as a new lease
  (new-lease TI and commission, at market rent). A lease added later takes
  over from its start date. Because a re-let is at market rent, a move-out
  from a below-market lease can raise later income while lowering the
  months it is vacant. The move-out can be edited or removed, which puts
  the model back exactly as it was.
  Until a lease is added the model keeps using the rollover assumptions.
- **Active Leasing.** Marking a prospect **Signed** adds its lease to its
  unit automatically, with the prospect's start, term, rent, increase, free
  rent and TI. If it cannot be added (no start date, term or rent; a start
  on or before the purchase date; an overlap) the prospect is still signed
  and a message says why.
- **Every screen that lists leases reads the lease today (1.1.25).** For a
  unit with a signed lease, the tenant, rent, lease end and whether it is
  occupied come from the lease in effect on the screen's date: the risk
  report (rollover, tenant and industry concentration, large tenants
  expiring, renewal notice deadlines), the fund limits (largest tenant;
  Fund Limits, the risk report and the internal quarterly report agree),
  Tenant Credit, the SNDA list and its coverage on Portfolio Debt, the
  asset report and the asset KPIs (occupancy, average rent, WALT, as of the
  quarter end), Vacant Units, aged rent (the monthly rent a balance is
  compared with, as of the report's date) and a prospect's downtime
  against the plan. The model itself still takes the rent roll at purchase
  plus the signed leases; none of these screens changes a model figure.
- **SNDAs and a change of tenant.** An SNDA belongs to a lease. When a new
  tenant's lease is in effect, a status recorded for the former tenant no
  longer counts: the lease follows the loan's rule again and the row is
  marked "former tenant's SNDA on file". A status set (or a signed SNDA
  applied) for the new tenant is recorded with that tenant's name. A
  renewal keeps its tenant's SNDA.
- **Lease documents (Leases tab).** A lease document's "rent roll matches"
  flag compares it with the lease at purchase and with the lease today,
  and uses whichever it agrees with better, so a renewal's document is not
  flagged against the lease it replaced.


Reference figures from each deal's rent roll (`inputs.units`), shown on the
Rent Roll tab and in the Asset Summary. They don't change the cash flow.

**Lease end and months remaining.** The engine (§7.1) runs each unit from
its **months remaining**, counted from the analysis start: the deal's
acquisition date, or today when it has none.
- Entering a **Lease end** date sets months remaining = whole months from
  the analysis start to that date (at least 1 for an occupied unit).
- Editing months remaining clears the entered date; the date then shown
  (grey) is the analysis start + months remaining.
- Importing a rent roll with lease end dates does the same.

| Figure | Calculation |
|---|---|
| Units, leased | Rent roll rows; rows with status Occupied |
| Occupancy | Leased SF ÷ total rent roll SF |
| Annual rent (per lease) | Contract rent $/SF × SF |
| WALT | Σ (years from today to lease end × annual rent) ÷ Σ annual rent, over occupied units; expired leases count 0 years |
| In-place rent | Σ annual rent ÷ leased SF |
| Mark to market | Market rent (deal input) ÷ in-place rent − 1 |
| Rolling 12 mo | Annual rent of leases ending within 12 months ÷ total annual rent |
| Expirations by year | Leases, SF and annual rent by calendar year of lease end; leases already past their end (holdover) fall in the current year; % and cumulative % of rent |

**Critical dates** (from 30 days ago to 12 months ahead; amber within 90
days, red when past):
- **Lease expires:** the lease end.
- **Renewal notice due:** lease end − renewal notice months, when the unit
  has renewal options and a notice period.
- **Termination notice date:** early termination date − termination notice
  months, when a termination date is entered.

**Tenant SIC codes.** Each unit has an **SIC** column (4-digit Standard
Industrial Classification code, `lib/sicCodes.js`) next to Business and a
separate, optional **NAICS** column.
- **Suggested from the business:** typing or changing a unit's Business
  description fills the SIC code when it is blank or still the code
  suggested for the previous business; a code you typed yourself is kept.
  The placeholder shows the suggestion. Matching is by keywords, specific
  first (e.g. "HVAC equipment wholesale" → 5075, "HVAC installation" →
  1711, "stainless brewing equipment" → 3443, "craft brewery" → 2082);
  a business it can't place stays blank.
- **Picking a code:** the SIC cell offers a list of about 90 codes common in
  light industrial and flex tenants (manufacturing, trades, wholesale,
  warehousing, auto and repair services); any other 4-digit code can be
  typed. The industry name shows under the code.
- **Tenant industries (SIC):** a table under the lease summary with leases,
  SF, % of leased SF and annual rent by SIC code, largest first (units
  without a code show as "—").
- **Sample tenants:** generated sample units named "Tenant 001", … were
  given fictional businesses with SIC codes (names like "Summit Cabinet
  Works"); every other tenant with a business got the suggested code.
  Data saved earlier gets this once when it opens (`sicModel`), saved as a new
  version. Lease abstracts record the tenant's business and SIC code from
  the permitted-use clause (Leases tab).

**Rent roll import and export.** **Import CSV / Excel** reads `.csv` or
`.xlsx`; only an SF column is required (§11.5 lists every column and the
header names accepted). Numbers may include `$`, `,` and `%`; dates may be
`YYYY-MM-DD`, `M/D/YYYY` or Excel dates. Missing values take the deal's
defaults. Importing over an existing rent roll asks first. **Download
Excel** (or **Download template** when empty) writes the same columns, so a
downloaded file can be edited and imported back.

**How this works (the link under the page's heading, since 1.3.2).** The asset's units and leases, one row a unit.
- Occupancy = leased square feet ÷ total square feet.
- WALT is the lease term remaining from today, weighted by annual rent. An expired lease counts as zero years.
- In-place rent = annual contract rent ÷ leased square feet. Mark to market shows how far the market rent is above or below it.
- Rolling 12 mo is the share of annual rent in leases ending within 12 months.
- Generate from settings builds a roster from the asset's settings. You can also import a rent roll file or add a unit by hand; Download template gives the columns.
- With no units, the model uses the asset's overall vacancy and rollover assumptions instead.

### 7.20 Fund expenses and fund cash (`lib/fundExpenses.js`)

Fund-level expenses are the **management fee** and the **sub line's
interest and unused fees**. Property management and construction management
fees stay at the asset level. Model Fund I's former 1.5% asset management fee
(on each asset's equity) was removed when the fee moved to the fund, so it
is charged once.

**Management fee** (Model Fund I: 1.5% a year):

```
Fee each quarter = fee % ÷ 4 × basis, charged on the first day of the
                   quarter (in advance), from the day after final close
                   until the last asset is sold
Basis            = LP commitments (total commitments × (1 − GP %))
                   while the quarter starts on or before the investment
                   period end; then LP invested capital in assets still
                   held (purchase equity × (1 − GP %))
                   ("Invested" basis: LP invested capital throughout)
```

Model Fund I: $100M × 95% = $95M of LP commitments → $356,250 a quarter
through 2027. Fees are borne by LPs only.

**Sub line costs:** interest on the balance (forward 30-day average SOFR +
spread, Actual/360) and the unused fee on the undrawn facility, added up by
month and due at month end. With actual activity, past months use the actual
line balance; future months the projected one. Draws made to pay expenses
bear interest at the line rate until repaid.

**Fund cash and payment order.** All fund cash and all sub line capacity
are used before capital is called:

1. Each expense is paid from fund cash, down to zero.
2. The rest is drawn on the sub line that day, up to the line's undrawn
   capacity. Expense draws stay on the line, bearing interest at the line
   rate, until repaid.
3. Only if cash and the line are both exhausted is capital needed: the model
   assumes one call at quarter end (the fee part from LPs only, the rest
   from LPs and GP by commitment). Calls are never generated as activity:
   you enter them, bundled no more than quarterly. Portfolio Return flags
   any past quarter that needed a call you haven't entered.
4. At quarter end the assets' operating income (after their own reserves,
   §7.9) comes into fund cash. It first repays expense draws, then rebuilds
   the minimum cash balance of `cashReserveQuarters` (2) quarters of
   projected expenses; the rest is distributed.
5. Sale proceeds repay any expense draws before they are distributed.
   After the last sale nothing is kept.

Portfolio Return shows this in **Fund expenses & fund cash**: lifetime fees,
sub line costs, capital needed, distributions, cash and expense draws now,
this quarter's fee, and **Show by quarter** for the full schedule (fee
basis, costs, paid from cash, drawn, income, draws repaid, capital needed,
distributed, cash and expense draws at end, minimum). Valuations adds fund
cash to NAV and deducts expense draws in the net LP liquidation.

**Automatic capital activity.** For every completed month and quarter up to
today, the ledger lists the fee and sub line cost entries (**Fund expense
paid**), the line draws that paid them and their repayments from income or
sale proceeds, with Source **Automatic** (hover for how each was paid). No
capital call is ever automatic. They are recalculated
whenever the model changes and are not stored. **Keep** turns a quarter's
automatic entries into stored entries (Source "Automatic, kept"); a quarter
with fee or sub line interest entries of your own is not generated. Entries
you add or import are never changed. Fund expense paid entries don't change
called capital or the line balance.

### 7.21 Projected cash-on-cash yield (`lib/cashYield.js`)

**Asset** (Asset Return tab): each hold year's pre-tax cash flow (after debt
service, caps and asset-level fees) ÷ the equity invested at closing, with
the average, low and high over the hold.

**Fund** (Portfolio Return), by calendar year:

```
Equity invested  = Σ each asset's purchase equity × days held in the year
                   ÷ days in the year (time-weighted)
Gross yield      = assets' operating cash flow in the year ÷ equity invested
Net yield        = operating income distributed to investors in the year
                   (after fund expenses, sub line costs and the fund cash
                   reserve) ÷ equity invested
Life average     = Σ cash ÷ Σ equity-years (gross and net)
```

The life averages also appear in the fund's header, in a **Cash-on-cash**
box to the right of Net LP (gross · net). Sale proceeds are excluded.
Under the fund's payment order (§7.20), income
first repays expense draws and rebuilds fund cash, so net yield can be zero
for years; the year of the last sales includes the release of asset
reserves and fund cash.

### 7.22 Cost of capital (hurdle rate)

Each fund's **hurdle rate** (cost of capital: the annual return investors
require) defaults to its **preferred return** (`prefPct`, Model Fund I: 9%)
and follows it. To override it, type a rate on the card or in the fund
terms (`hurdleRatePct`); **Use pref** (or a blank field) returns to the pref. Portfolio Return → **Cost of
capital** measures the gross, net fund and net LP cash flows against it:

```
NPV               = Σ dated cash flows ÷ (1 + hurdle)^(days from final close ÷ 365)
Spread            = IRR − hurdle
Profitability idx = PV of money returned ÷ PV of money invested
```

Positive NPV (index above 1.0x) means the fund creates value above its cost
of capital. (Asset Return's NPV still uses its own 8% rate.)


### 7.23 Sell / hold analysis (`lib/sellHold.js`)

On a **decision date** (default today; saved per fund), each fund asset is
analysed three ways. Hold years are counted from the purchase date, up to the
fund's final extended term.

```
Year-ahead NOI     = NOI over the 12 months after the date (pro rata of the
                     hold years it spans, from the rent-roll cash flow)
Value              = year-ahead NOI ÷ cap rate (the asset's exit cap, editable
                     per asset on the tab)
Net proceeds       = value − sale costs (the asset's sale cost %) − loan balance
```

- **Sell now:** net proceeds on the decision date.
- **Hold to year n:** the cash flows after the decision date (the current
  year pro rata), then a sale at the end of hold year n, valued the same way
  (year n + 1 NOI ÷ cap rate), so selling now and later are comparable.
- **Refinance and hold to year n:** on the decision date a new interest-only
  loan of the lower of **LTV × value** and **year-ahead NOI ÷ (min DSCR ×
  rate)** repays the old loan; rate = forward SOFR + spread; financing costs
  are a % of the new loan; **cash-out** (new loan − old balance − costs) is
  paid out (negative = a paydown is needed). Debt service after that date is
  the new loan's, and the sale repays it. Defaults (editable per asset): 65%
  LTV, 1.25x DSCR, SOFR + 2.00%, 1% costs, 5-year term.

For each option:

| Measure | Calculation |
|---|---|
| Forward IRR | IRR of −(net proceeds now) + the cash flows after the decision date (incl. any cash-out) + the later sale |
| Spread to hurdle | Forward IRR − the fund's hurdle rate (§7.22) |
| NPV vs selling | Those flows discounted at the hurdle to the decision date; positive = holding beats selling |
| Forward multiple | Cash from the decision date on (income, any cash-out, the later sale) ÷ equity left in (net proceeds now less any cash-out); — for Sell now |
| Total IRR, equity multiple | Since purchase, under that option: total distributions ÷ equity invested |
| Breakeven exit cap | Exit cap at which that option's NPV versus selling is zero |

IRRs over less than a year show n/m. The **Equity multiple** tile shows
the suggested option's multiple since purchase and its forward multiple;
the **Whole fund** table shows each asset's equity multiple under the
decision chosen for it. The **suggested** option is the one
with the highest NPV versus selling among options that sell within the fund
term (extension years only if nothing inside the term is better).

**Fund scenario.** Each asset gets a decision (base plan, sell now, hold to
year n, refinance and hold). The fund is re-run with those cash flows (asset
income and reserves, sale proceeds, cash-out, the sub line, fund expenses and
the waterfall) and compared with the base plan: gross, net fund and net LP
IRR and multiple, net LP NPV at the hurdle, LP and GP distributions. Base
plan sales use the underwriting (final-year NOI); scenario sales use the
year-ahead NOI above. Decisions, cap rate overrides, refinance terms and
saved scenarios are stored with the fund (`funds["Fund name"].sellHold`) and
appear in the change log.

### 7.24 Lease abstracts (`lib/leaseAbstract.js`)

Abstracts are made in a **Claude session** with the CREparser Lease
Abstraction connector, not in the app, and saved on the lease row.

**Workflow** (Leases tab, owners and editors):
1. Upload the lease and its amendments in order (base lease first).
2. **Read this lease** (1.2.41, §7.112) reads the lease here and shows it
   for you to save. The older way is folded beneath it, under "Another
   way": **Create prompt.** The prompt holds the lease id,
   asset, linked units, a 1-hour link to each document in order, the
   template below, and how to save. **Copy prompt** and paste it into a
   Claude chat with the CREparser connector. Links expire after an hour:
   **Make a new prompt** if needed.
3. The session imports the PDFs, combines them in order, reads the whole
   lease, drafts the abstract and runs the connector's validation until
   every quote, figure and date matches the PDF. It does **not** open the
   connector's viewer unless you ask: on the free CREparser plan, a document
   counts against the allowance only when its abstract is shown there, while
   validating is free. The app's **View abstract** shows it instead.
4. **Save:** paste the JSON the session returns into **Save abstract**.
   Since 1.1.31 the prompt no longer offers a direct save to the database:
   that step let a Claude session that had just read an outside party's
   document write to the database with full rights. The app accepts the stored object or the connector's
   draft (`{ "leases": [ … ] }`, also inside a code block) and checks that
   it has fields with keys, values and statuses, dated critical dates and
   titled risks. Status becomes **Abstracted – review**.
5. **View abstract** (everyone): key terms by template group; rent
   schedule; critical dates (days to go, amber within 90 days, grey once
   past) with notice and action; risk flags (high, medium, low). Each item
   shows its clause (§) and quote, and **p. N** opens that document at that
   page (combined page numbers are mapped back to the file). A term changed
   by an amendment is tagged "Amended by …" and shows the earlier value with
   its own quote. The badge says whether the connector validated it.
   **Re-abstract with Claude** replaces it; **Remove abstract** deletes it.

**Template "Light industrial (Model Fund I)"** (67 fields; also saved in
the connector for its Excel / CSV export):
- Standard: parties and premises (incl. tenant business and SIC code),
  term, rent, security, options.
- The eight added groups: permitted use, exclusives and co-tenancy;
  environmental and hazardous materials (incl. baseline); insurance (and
  indemnity); maintenance and repairs (roof, structure, HVAC, repair caps);
  operating details (hours, parking, truck court and yard, loading docks,
  signage, outside storage); operating expense terms (expenses, taxes, cap,
  management fee cap, audit rights, base year); legal (SNDA, estoppel,
  tenant and landlord default and cure, holdover, relocation, assignment,
  governing law, notices); improvements and TI (allowance, unpaid
  allowance balance, landlord's work, alterations, surrender,
  restoration).
- **Tenant business and SIC code** come from the permitted-use clause (SIC
  is a calculated field naming the business and code, from the §7.19
  list), so applying the abstract can set the unit's SIC code.

Field statuses: **Found** (quoted), **Calculated** (arithmetic shown),
**Unclear** (the ambiguous clause is quoted), **Not in lease** (no relevant
clause anywhere).

**Pilot.** The first lease abstracted this way was an earlier Mill Creek
Business Park sample lease with its first amendment, validated by the
connector on 11/22/2026 (67 fields, 12 rent periods, 10 critical dates, 6
risk flags; draft b8158a5a…). That lease was replaced in 1.1.13; it and its
abstract are kept for the tests in
`tests/fixtures/sample-leases/abstracts/07-mill-creek-snohomish-brewing.json`.

**Sample leases and abstracts (rewritten in 1.1.13).** The twelve sample
leases in `docs/sample-leases/` each have an abstract in
`docs/sample-leases/abstracts/`, one JSON file per lease. The nine Model
Fund I leases are written from the fund: each is for the tenant of Unit 005
on its asset's rent roll, with that unit's SF, lease type, dates, rent and
escalation, so the lease and the app agree (the tie-out test checks it).
Their abstracts are built from the lease text by
`scripts/sample-leases/build_fund.py` and are **not** validated by the
connector (the badge reads "Not validated"). The three test-scenario leases
are the earlier ones, and their abstracts were validated by the connector
(each has its draft id in `app.draft_id`).

| File | Asset | Tenant | Premises | Term | Year-1 rent | Notes |
|---|---|---|---|---|---|---|
| 02-airport-flex-park… | Airport Flex Park | Blue Mesa Fulfillment | Unit 005, 2,000 SF | 5/1/2022 to 4/30/2027 | $17.94/SF, NNN | |
| 03-route-9-small-bay… | Route 9 Small Bay | Sierra Coffee Roasters | Unit 005, 2,300 SF | 3/17/2022 to 3/16/2027 | $15.64/SF, NNN | |
| 04-harbor-light-industrial… | Harbor Light Industrial | Copper Canyon Tile & Stone | Unit 005, 2,250 SF | 5/31/2022 to 5/30/2027 | $17.19/SF, NNN | With a first amendment (notices; no economic change) |
| 05-ridgeway-trade-center… | Ridgeway Trade Center | Riverbend Flooring | Unit 005, 2,000 SF | 8/16/2022 to 8/15/2027 | $15.52/SF, NNN | |
| 06-canal-street-workshops… | Canal Street Workshops | Prairie Glass & Glazing | Unit 005, 2,000 SF | 3/16/2023 to 3/15/2028 | $18.06/SF, NNN | |
| 07-mill-creek-business-park… | Mill Creek Business Park | Harbor Precision Machining | Unit 005, 2,250 SF | 7/15/2022 to 7/14/2027 | $15.90/SF, NNN | With a first amendment (notices; no economic change) |
| 08-southpoint-flex… | Southpoint Flex | Desert Sky Print Shop | Unit 005, 2,100 SF | 10/31/2024 to 10/30/2027 | $16.99/SF, NNN | |
| 09-granite-ave-industrial… | Granite Ave Industrial | Granite Courier | Unit 005, 2,150 SF | 1/16/2023 to 1/15/2028 | $17.76/SF, NNN | |
| 10-lakeshore-service-center… | Lakeshore Service Center | Bayline Auto Parts | Unit 005, 2,200 SF | 11/14/2022 to 11/13/2027 | $15.66/SF, NNN | With a first amendment (notices; no economic change) |
| 12-eastside… | Eastside Distribution Hub | Inland Northwest Grocery Distributors LLC | Dock Suite D, 12,000 RSF | 7/1/2024 to 6/30/2034 | $8.40/SF, NNN | Connector-validated; right of first refusal on Dock Suite E |
| 13-northgate… | Northgate Flex Center | Hill Country Robotics Inc. | Suite 150, 1,750 RSF | 8/1/2025 to 10/31/2028 | $19.50/SF, modified gross | Connector-validated; tenant early termination right; expansion option on Suite 160 |
| 14-riverside… | Riverside Commerce Park | Citrus Belt Logistics | Building A, Suite 400, 4,000 RSF | 12/1/2023 to 11/30/2028 | $13.20/SF, NNN | Connector-validated; landlord relocation right |

Every abstract has all 67 template fields, a rent schedule, critical dates
and risk flags. The nine Model Fund I leases and their abstracts load with
the sample documents (§7.58); to use any of the twelve elsewhere, upload that lease's
PDF on the asset's Leases tab and paste the JSON into **Save abstract**.

The nine Model Fund I tenants are on the rent rolls, so their leases match
their units. The three test-scenario tenants are not on the generated rent
rolls. Attaching an abstract does not change the Rent Roll; a tenant
reaches the rent roll only when you apply the lease (§7.25), replacing a
unit or adding a new one. That is your choice to make.

**How this works (the link under the page's heading, since 1.3.2).** Each asset's lease documents, and the abstract of each lease.
- The answer at the top counts the leases, how many are abstracted and how many wait for an abstract, and the critical dates past or within 90 days.
- Add a lease takes the tenant, the rent roll units the lease covers and its PDFs.
- Read this lease reads the lease and shows the abstract for you to check. Nothing is saved before you press Save abstract.
- An abstract holds the key terms, the rent schedule, the critical dates and the risk flags, each with its clause and quote.
- Apply to rent roll compares the abstract with the rent roll field by field. A flag shows where the rent roll differs from the lease.
- Critical dates, Risk flags and SNDAs are views of the same leases.

### 7.25 Applying abstracts to the rent roll (`lib/leaseApply.js`)

**Apply to rent roll** (Leases tab, owners and editors) reads the abstract
into rent roll fields and shows them next to the chosen unit:

| Rent roll field | From the abstract |
|---|---|
| Tenant | `tenant`, the name before ", a … company/corporation" |
| SF | `rentable_area` (all suites the lease covers) |
| Status, months remaining | occupied when the expiration is on or after the analysis start; months from the analysis start to the expiration |
| Lease type | `lease_type`: modified gross → MG; gross → Gross; net / NNN → NNN |
| Lease start / end | `commencement_date` / `expiration_date` |
| Rent $/SF | the rent step in force at the analysis start (acquisition date, else today); a lease starting later takes its first step |
| Escalation % | the % in `rent_escalations`; for fixed $ increases, the % between the first two paying steps (noted; the steps drive the cash flow) |
| Rent steps | the rent schedule as dated steps, $/SF/yr on the whole leased area; abated months are $0 steps; suites with their own schedules are added up |
| Security deposit | first $ amount in `security_deposit` |
| Guarantor | `guarantor` (blank when None) |
| Expense recoveries | lease type, tenant's share and expense cap |
| Renewal options, years, notice | the counts in `renewal_option` ("One (1) option(s) of five (5) years, on at least nine (9) months' notice"); 0 when None |
| Renewal rent | "95% of market", "greater of current rent and 95% of market", or "fixed $x" |
| Early termination date, notice, fee | the termination critical dates (notice months = notice date to effective date) and any $ fee; cleared when None |
| Other rights | expansion / ROFR / ROFO, purchase option and the landlord's relocation right |
| Business, SIC | the abstract's tenant business and SIC code |

- **Existing unit**: fields that differ are ticked (untick any you want to
  keep); fields that match show "same". Months remaining always follows an
  applied lease end. **New unit**: every field from the abstract, other
  assumptions (TI, LC, renewal %, downtime, expenses) from the deal's
  defaults, named after the abstract's premises (editable).
- Before you apply, the panel shows units / vacant, occupancy (SF), WALT
  (by rent) and mark to market now → after.
- Applying sets the lease to **Applied to rent roll** (with the date and
  who applied it) and links it to the unit. The Change log records each
  field (unit › field, from → to) with the source "From lease abstract
  (tenant)", in the working log and the database's verified log.
- **Rent steps in the cash flow** (`simulateUnit`): while the lease on the
  rent roll at the analysis start runs, each month's rent is the step in
  force on that month's date (abated months $0). After the last step the
  rent escalates from it at the unit's escalation %. Once the lease rolls,
  the steps no longer apply. Units without steps are modelled as before.
- **Renewal options in the cash flow**: when the lease ends and the unit has
  options left with a readable option rent, the tenant renews on the
  option if the option rent is at or below market that month: no
  downtime, renewal TI, commissions and free rent, rent = option rent,
  term = years per option (else the unit's new-lease term). Otherwise (or
  with no options left) the usual renewal probability and re-leasing
  apply. "Greater of current rent and x% of market" uses the higher of the
  two, so it is exercised only when current rent is at or below market.
- **Mismatch flags**: each abstracted lease's card shows "✓ Rent roll
  matches the lease", "⚠ Rent roll differs: …" (hover for each value) or
  "Not on the rent roll yet". On the Rent Roll, a unit linked to an
  abstracted lease shows "✓ lease" or "⚠ n vs lease". Flagged fields: tenant,
  SF, lease start and end, rent $/SF, escalation, lease type, security
  deposit and renewal options. A lease covering two rent roll units
  compares the lease's total SF with each unit, so SF is flagged on both.
- **Rent Roll → ▸ Lease details** lists a unit's rent steps, with **Remove
  steps** to go back to rent and escalation.

### 7.26 Fund lease views and reports (`lib/leaseViews.js`)

The Leases tab has three views: **Leases** (the cards), **Critical dates**
and **Risk flags**, each for the selected asset or the whole fund
(including saved deals in the fund).

**Critical dates**: every `critical_dates` entry of every abstract
(expirations, renewal and termination notices, option and allowance
deadlines, rent increases), plus, for owners and editors, **financial
statements due** (§7.27). SNDA and estoppel response periods (e.g. "within
ten (10) days after request") run from a request, so they are listed last
as "On request". Oldest first; **red** when past, **amber** within 90 days.
Default view: upcoming dates and those past in the last 90 days, without
lease-signing and commencement history; **All dates** shows everything.
Filters: asset, type. Each row shows the notice window, action required,
clause (hover for the quote) and, for calculated dates, the arithmetic.

**Risk flags**: every flag with its severity, clause and quote, most severe
first. Types for filtering are matched on the flag's title and detail:
termination rights, relocation, expenses and caps, environmental, guaranty
and credit, options and rights, rent and concessions, other.

**Exports**: **Export to Excel** in each view (the rows shown, with
quotes and pages). **Abstraction report (PDF)**: for the asset or the whole
fund, a summary page (each lease's premises, SF, expiration, current rent,
status, validated), upcoming critical dates (amber within 90 days) and all
risk flags, then one section per lease: summary, every key term by group
with its clause and status, rent schedule, critical dates and risk flags
with quotes.

**Asset Summary**: *Leases abstracted* = abstracted ÷ leases on the Leases
tab ("—" with none; amber when some aren't abstracted). Details shows WALT
(rent roll), leases abstracted and applied, the next critical date from
today (after any past ones), the number of risk flags (high in red), and
**Open Leases tab**. The Asset Summary Excel export does not include these
yet.

**Reminders** (proposal; nothing is set up): the app never sends messages.
A Claude scheduled task could run weekly, read the critical dates through
the Supabase connector and send you a phone notification listing notice
deadlines in the next 90 days. Ask Claude to set it up if you want it.

### 7.27 Tenant credit (`lib/tenantCredit.js`)

**Tenant credit** on each lease card (owners and editors only) holds credit
reports, financial statements, tax returns and bank references for the
tenant or a guarantor: type, whose (and the guarantor's name), source
(e.g. bureau, CPA), audited or not, report date (credit reports) or period
end (statements), the PDF, who uploaded it, and key figures:

| Figure | Check |
|---|---|
| Credit score, rating | Score within 0–1,000 |
| Revenue, net income, EBITDA | Net income not above revenue; EBITDA not below net income |
| Current assets, current liabilities, current ratio | Ratio calculated from its parts if blank; flagged if an entered ratio differs by more than 2% |
| Total debt, equity, debt / equity | Same |
| Rent as % of revenue | Lease's annual rent (unit rent × SF, else the abstract's current monthly rent × 12) ÷ tenant revenue (tenant documents only) |

Figures are entered by hand or **read with Claude**: the section makes a
prompt with a one-hour link to the PDF for a Claude session; paste the JSON
it returns (figures plus the quote for each) and the app checks and saves
it ("figures read by Claude").

**Flags**: latest tenant or guarantor statements more than 12 months old;
the latest credit score below the previous report's; debt / equity up more
than 10% from the previous tenant statements; no documents on file; and a
lease clause requiring financial statements (found in the abstract's terms
and risk flags, e.g. "within one hundred twenty (120) days after the end of
each fiscal year"). For such a clause the next due date is the period after
the latest statements on file (or the last calendar year end) plus the
days; it appears in Critical dates as "Financial statements due" (red when
overdue). None of the sample leases has such a clause.

**Apply rating to unit**: when the lease is linked to a unit, the newest
credit report's rating can be applied to the unit's Credit rating, logged
as from the credit report.

**Privacy**: rows are in `lease_credit_documents` and files under the
lease's `credit/` folder in the `leases` bucket; both are owners and
editors only (viewers can't list or open them). The change log records
that a document was added, changed or deleted, never its figures.

**Sample documents**: `docs/sample-deal-docs/tenant-credit/` (fictional):
two Desert Aero Parts credit reports (score 78 → 64), FY2024 and FY2025
statements (debt / equity 0.60 → 1.05), the guarantor's June 2024
personal statement (stale) and a Cascade Cabinet report; the expected
figures and flags are in `expected.json`.

### 7.28 Deal and fund documents (`lib/dealDocTypes.js`, `lib/dealDocApply.js`)

Each document is stored with its PDFs (in order) in `deal_documents` and
the private `deal-docs` bucket; fund-level documents (LPA, PPM) have no
asset and are kept with the fund's name. The abstract has `fields` (each
with value, status, clause and quotes), `critical_dates`, and per type a
list: `units` (rent roll), `policies` (insurance), `limits` (LPA / PPM),
`conditions` (IC memo).

**Checks.** Nine document types can be validated by the CREparser Deal
Review connector: OM, rent roll, T-12, LOI, loan agreement, appraisal,
tenant estoppel, CAM reconciliation and tenant billing (`om_validate`,
`rentroll_validate`, `t12_validate`, `loi_validate`,
`loan_validate_abstract`, `appraisal_validate`, `estoppel_validate`,
`cam_validate`, `billing_validate`; the prompt forbids the `*_show` tools so
no free documents are used). A sale's offer letter uses the LOI validator.
The other types (PSA, IC memo, closing statements, insurance certificate,
rate cap confirmation, LPA, PPM, JVA, SMA and the rest) have no validator. Every abstract is also
checked in the app: each figure and date in a found value must appear in
its quote ("checked locally"; problems listed in the viewer). The badge
reads "✓ Marked validated by the Claude session" (the abstract says the
connector validated it; the app can't check that itself) or "Not
connector-validated".

**What each type applies** (field → model):

| Document | Applies to |
|---|---|
| Offering memo | Property name, street, city, state, ZIP, square footage, unit count, year built, purchase price (asking; the note shows the difference from the underwritten price), year-1 NOI (used with Direct NOI), vacancy = 100 − occupancy. **New deal from this OM** creates a deal with all of them (in the current fund) and moves the OM to it. |
| Rent roll | Units matched by name: new, changed (tenant, SF, status, lease type, rent, lease end, escalation) and not in the document. **Merge** updates and adds; **Replace** also removes units not in the document. New units take the deal's assumptions; SIC is suggested from each business; months remaining follow the lease end. |
| T-12 | Each expense line ÷ the deal's SF → real estate tax, insurance, utilities, maintenance, janitorial $/SF; other income $/SF; management fee % = fee ÷ (rent + other income + recoveries). Lines more than 10% from underwriting are highlighted. |
| LOI | Purchase price; deal terms (`dealTerms`): deposit, due diligence and closing days, financing contingency, LOI date. |
| PSA | Purchase price; deal terms: deposits, the date they go hard, due diligence expiry, closing date, reps survival and cap, PSA date. Title, survey, closing and other deadlines go to critical dates. |
| Final IC memo | The as-approved baseline (`icApproved`: approval date, approvers, price, total cost, loan, equity, year-1 NOI, going-in and exit caps, IRR, multiple, cash-on-cash, hold, capex), a reference that doesn't change the model, and the conditions of approval (`icConditions`). **IC approved vs current** compares the baseline with the current model (Documents tab and Asset Summary → Details); each condition is ticked off with who and when (logged). |
| Closing statement (acquisition) | Purchase price and acquisition date (actual); closing costs replaced by one line for the statement's total; `actualBasis` (loan proceeds, equity funded, seller credits, prorations, deposits transferred), shown in Asset Summary → Details. |
| Closing statement (disposition) | `realizedSalePrice` and `realizedSellingCosts` replace the modelled exit value and selling costs (§7.7); hold = whole years from acquisition to the sale; sale date, loan payoff and net proceeds recorded. |
| Loan agreement / rate cap confirmation / appraisal | See below. |
| Insurance certificate | Owner or tenant (linked to the lease). **Check coverage**: policies lapsed or expiring within 60 days; for a tenant, the lease's requirements (general liability per occurrence and aggregate, umbrella, auto, pollution, workers' comp, additional insured, waiver of subrogation, read from the lease abstract) against the certificate. Expiry dates go to critical dates (amber 60 days before, red when lapsed). Loan insurance covenants come with phase F. |
| LPA / PPM | Fund terms: commitments, GP commitment, management fee, preferred return, catch-up, investment period, term, extensions and their length, sub line size. Investment limits (single investment, tenant, state, metro, property types, non-core, fund and asset leverage, hold, other), each with its clause and quote, stored in the fund's `limits` (phase L checks actual vs limit). Also shown in **New Portfolio Setup / Edit all terms** (LPA / PPM panel: upload, then **Use** each term or limit). |

**Loan agreement** (the CREparser connector's check for it is
`loan_validate_abstract`; the sample one is not connector-validated): loan amount → `loanAmountActual` (the engine
uses it instead of the sizing tests; "Loan agreement" is shown as the
binding test), spread, floating rate, initial term, extensions, extension
fee, IO and amortization years; covenants (`loanCovenants`: DSCR, debt
yield, LTV, testing, cure); the holdbacks (1.1.32: capital holdback, TI
holdback, whether interest runs on undrawn dollars, and the release
conditions, §7.6); and `loanTerms` (lender, maturity, index floor,
the rate cap requirement: maximum index strike, minimum counterparty rating
and days before expiry a replacement is due; prepayment, reserves,
reporting). The Debt tab's **Loan agreement and executed rate caps** panel
shows the terms and the covenant tests by year from the model (DSCR = NOI
÷ debt service, debt yield = NOI ÷ loan balance, LTV = loan balance ÷
purchase price; failures in red). Maturity, extension notice deadlines and
other dated terms go to critical dates.

**Rate cap confirmation** (the executed trade confirmation; read and
checked locally): counterparty and rating, trade, effective and
termination dates, notional, index, strike, premium and payment date, day
count, calculation agent, assignment to the lender. Upload it on the Debt
tab (**Upload cap confirmation**) or the Documents tab; apply it on the
Documents tab. Applying records it in `executedCaps` for the hold year its
effective date falls in and puts its terms in the cash flows: the premium
(initial cap: `capPremiumAmount`; a renewal: that year's replacement cost)
and the all-in strike (index strike + spread) for the years it covers. The
rate cap schedule marks that year **executed** with the provider; renewals
not yet bought stay modeled, and changing the cap settings keeps executed
caps. **Checks** against the applied loan agreement: strike above the
maximum, notional below the loan, counterparty rating below the minimum
(S&P / Fitch scale; Moody's mapped), term under a year, and expiry before
the loan matures (a replacement is needed). The cap's expiry and the
replacement deadline (expiry minus the loan's days, 30 if none) go to
critical dates.

**Appraisal** (the CREparser connector's check for it is `appraisal_validate`;
the sample ones are not connector-validated):
appraiser, effective date of value, report date, interest appraised, market
value, direct cap rate, NOI and the value by each approach. **Apply** sets
the mark of the quarter the effective date falls in (Valuation tab):
fair value, source "appraisal", appraiser, cap rate, a note citing the
document and page, and the document link (`docId`, `page`); the Valuations
tab's marks show a **PDF p. n** link. It warns when that quarter is inside
the 6-month cost hold (the asset is held at cost, so the value isn't used),
says which mark it replaces, and compares the appraisal with the
underwriting: NOI vs the underwritten NOI of that hold year, the cap rate
vs the going-in and exit caps (bp), and the value vs the purchase price.

**Applying** marks the document "Applied" with the fields taken
(`applied_fields`) and logs each change (field, from → to) with the source
"From <document>" in the working log and the database's verified log.

**Critical dates**: every document's dated deadlines and insurance
expirations appear on Leases → Critical dates (type "Document deadline" /
"Insurance expires").

**Samples**: `docs/sample-deal-docs/deals/` (fictional) has a full set for
Airport Flex Park, a test sale of Route 9 Small Bay and Model Fund I's LPA
and PPM, with abstracts (see its README).

### 7.29 Rent delinquency, estoppels, CAM and billing (`lib/delinquency.js`, `lib/dealDocApply.js`)

**Aged receivables.** Upload the accounting system's aged receivables report
(CSV or Excel), one per month-end, on **Property Management → Rent
Delinquency** or from the Rent Roll (1.1.37: the tab, the accounting systems
and the charges are in §7.70). For Yardi: The report date comes from the
title ("as of 10/31/2026"); the header row is found by its column names
(Property, Tenant Code, Tenant, Unit, Charge Code, Current, 0-30, 31-60,
61-90, 91-180, Over 180, Prepayments, Total). Property codes are mapped to
assets by name or Yardi code, and tenant codes to units by tenant name or
unit; the map is kept for later months. Credits (prepayments) are negative.

| Measure | Calculation |
|---|---|
| Past due | 1–30 + 31–60 + 61–90 + 91–180 + over 180 (current charges are not late) |
| % of monthly rent | past due ÷ the monthly rent of the asset's (or fund's) occupied units (rent PSF × SF ÷ 12) |
| Months owed | a tenant's past due ÷ its monthly rent |
| Net of deposits | past due − the unit's security deposit (not below zero) |
| Change vs last month | this month's fund past due − last month's |
| Collections (tenant ledger) | payments ÷ charges, vs 100% − the asset's credit loss % |

Stored on the fund as `funds[name].delinquency` (§11.7). Since 1.1.37 the
Rent Roll shows one line for the open asset (past due, % of monthly rent,
tenants, 61+ days, the report's date), a link to Rent Delinquency and the
same upload; the tenant and asset tables are on the new tab.

**Estoppel check.** Each estoppel row compares the estoppel with the lease
abstract and the rent roll unit: expiration and commencement dates, monthly
base rent (the abstract's rent schedule on the estoppel date), security
deposit, number of renewal options, amendments, tenant defaults, landlord
defaults or claims (high), and prepaid rent. **CAM reconciliation:** for each
tenant with an abstracted lease, recoverable = lease share × (total expenses
− management fee above the lease's cap × gross revenue) − base year amount;
over-recovery (billed above recoverable) is owed back to the tenant. A billed
share different from the lease's, or a fee over the cap, is flagged.
**Billing:** each month's billed base rent vs the lease's rent for that month.
Each estoppel, CAM and billing card on the Documents tab shows a red
**⚠ n issues** badge with the differences, without opening **Check**.


### 7.30 Business plan and budget vs. plan (`lib/businessPlan.js`)

**Revisions.** Revision 1 is the plan at closing, seeded from the IC memo
(thesis, strategy) and the closing model: a leasing row per unit (vacant →
lease up; a lease ending within the hold → renew if its renewal probability
is 50% or more, else re-tenant; target rent = in-place × 1.03, vacant at the
unit's rent), the capex budget as a project, milestones (each lease action
three months before expiry, lease-up within six months, the capital plan,
the annual review), KPI targets from the model and the exit from the hold
and exit cap. A revision is never edited: every save adds the next one with
who, when, the note, the reason and the list of changes from the previous
revision. The model's rent roll, loan, hold / exit cap and capex budget are
fingerprinted with each revision; when they change, the tab offers a new
revision (reason "Model change").

**Budget.** Locked from the model at closing: each hold year's lines from the
cash flow (§7.9), signed like an income statement, ÷ 12 for a month, from
the acquisition month. On NNN deals the model nets recoverable expenses out;
the budget grosses them back up (inputs $/SF × SF) as both an expense and a
recovery so lines compare with an income statement. NOI is the model's.
A re-forecast ("2027 budget") is saved with a new revision; revision 1's
budget stays the plan.

| Line | Budget (from the model) | Actual (income statement columns) |
|---|---|---|
| Base rent and other income | gross revenue | Base Rent, Rental Income, Other Income |
| Expense recoveries | NNN gross-up | Expense Recoveries, Reimbursements, CAM Income |
| Vacancy and credit loss | EGR − gross revenue | Vacancy, Credit Loss, Bad Debt, Concessions |
| Taxes, insurance, utilities, repairs | model lines (or the gross-up) | matching columns |
| Management fee | model | Management Fee |
| Other operating expenses | leasing fees, reserves, AM fees in opex | any other negative column |
| NOI | model NOI | EGR + expenses (checked against the statement's NOI) |
| TI, leasing and capital; debt service; cash flow | model | not imported |

**Variance** = actual − current budget for the months with actuals in the
period (month, quarter, year to date, since closing); positive is favorable
for every line. Flag: amber when unfavorable by more than the threshold
(default 5%), red over twice it. Also vs plan (revision 1) and $/SF.
**KPIs:** NOI (last 12 months of actuals, annualized), occupancy and average
rent from the rent roll, WALT, capex spent vs budget.

**How this works (the link under the page's heading, since 1.3.2).** The asset's business plan by revision, and its budget against what happened.
- Revision 1 is the plan at closing: seeded from the IC memo and the closing underwriting, with the budget locked from the model. It is never overwritten.
- A revision is never edited. Edit plan, then Save as revision, adds the next one with who, when and why.
- When the model changes after a revision, a banner says what changed and offers to save a new revision.
- Upload actuals brings in the monthly income statement. Variance = actual − budget for the months that have actuals; positive is favorable on every line.
- A line is amber when it is unfavorable by more than the threshold (5% unless changed) and red at more than twice that.
- The four sub-tabs are Plan, Leasing, Capital, and Photos and map.

### 7.32 Underwritten vs. actual (`lib/uwActual.js`)

**Baseline.** Asset Summary → Details → **Freeze underwriting baseline**
keeps a copy of the asset's model inputs as underwritten (do it at closing;
"IC" is noted when the IC-approved figures are on the deal). It is stored as
`inputs.uwBaseline` and never changes unless you **Replace baseline**
(confirmed and logged). Its figures are recalculated from the frozen inputs,
so the baseline always runs through the same model as today.

**Actual + projected.** For each hold year (year 1 starts in the acquisition
month): NOI from the Asset Business Plan's actuals for the months that have
them, and today's model for the rest (status actual, partial or projected).
Cash flow moves with NOI; capital and debt service come from the model (the
income statement import has none). Occupancy for the current year is the
rent roll's today. Returns: levered IRR and multiple on these cash flows
with today's model's exit; unlevered IRR on NOI less TI and leasing, with
the exit net of sale costs.

**Comparison.** By year: NOI, occupancy, capital, cash flow, cash-on-cash,
DSCR; returns: levered and unlevered IRR, multiple, exit value, exit cap,
total cost, loan; each with its variance.

**IRR gap by cause.** Starting from the baseline, each group of inputs is
switched to today's values in turn, and the change in IRR is credited to it:
price and closing costs → rent and leasing (rent roll, rents, vacancy,
leasing costs, NOI overrides) → operating expenses and fees → capex →
financing (loan, rate, curve, caps) → timing (acquisition date, hold) → exit
(exit cap, sale costs, realized sale). **Other inputs** is anything not in a
group; **Operations to date** is actual + projected vs. today's model. The
causes add up to the gap. The order matters a little (a later group is
measured with the earlier ones already changed).

**Views.** Asset Summary → Details (with **Excel** and a **PDF report**, the
printable asset-management report) and, on Portfolio Return, every asset with a
baseline ranked by IRR gap, largest shortfall first (Excel).

### 7.31 Asset photos, map, floor plan and actual NOI (`lib/assetMedia.js`)

Shown under the business plan on the **Asset Business Plan** tab (phase I
part 2). Owners and editors change them; viewers see them.

**Photos.** **Add photos** uploads JPEG, PNG, WebP or GIF files (up to 25 MB
each) to the private `asset-photos` bucket. Each photo has a caption, a date
(today when added) and an order (← / → to move it). One photo is the
**cover** (the first added, until **Make cover** picks another; deleting the
cover makes the first photo the cover). Photos open through one-hour signed
links.

**Location map.** A Google Maps map of the address in the Property inputs
(Google finds the address itself), with **Map** / **Satellite** views and
**Open in Google Maps**. If the pin is off (for example a street Google
doesn't know), **Enter coordinates** sets the point by hand; **Use the
address** goes back. The map uses Google's keyless embed (user's choice,
11/23, after trying the Maps Embed API key). The code still accepts a key
through `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` if one is wanted later; the
deploy workflow doesn't pass one now.

**Floor plan.** Without an uploaded plan, a **schematic** shows the rent roll
units in order as boxes in rows, each as wide as its share of the row's SF.
**Upload plan** (an image; save a PDF page as PNG or JPEG) shows the plan;
choose a unit under **Place unit** and drag a box over it. Boxes are colored
by status: leased (green), lease ending within 12 months (amber), vacant
(red); hover for the unit, SF, tenant and lease end.

**Demising and combining** (vacant units only). Click units on the plan to
select them. **Demise** one unit into 2–10 units (sizes must add up to its
SF): the new units are named 014-A, 014-B, …, take its place in the rent
roll, are vacant at its market rent, and split its box left to right by SF.
**Combine** two or more units into one named 012/013, at the SF-weighted
market rent, in the first unit's place, with a box covering theirs. The rent
roll, cash flow and every tab update, and each change is in the change log.

**Actual NOI.** From the business plan's imported actuals: the trailing 12
months on or before today, annualized when fewer months are in. The
**Valuation** tab shows the cap rate on actual NOI (actual NOI ÷ the
quarter's fair value) under each asset's implied cap; **Sell/Hold Analysis**
shows an **Actual NOI** tile with its difference from the year-ahead NOI and
the value at the same cap. Neither changes the underwritten model.

### 7.32a The full Asset Business Plan PDF (phase L)

The business plan's **PDF** button prints the whole plan in one file:
- page 1 with the **cover photo** at the top right;
- the plan, KPIs, leasing, capital, operating, financing and exit,
  milestones, risks;
- **the asset**: address, coordinates (when entered), a Google Maps link
  (clickable; no map picture, since the free map can't be printed), size,
  and **actual NOI** (annualized from the months imported);
- **photos**, two across with captions and dates (up to 12);
- the **floor plan**: the uploaded plan (or the schematic) with each unit
  coloured by lease status (leased, expiring within 12 months, vacant), a
  legend and a unit table;
- the budget and budget vs. actual;
- **underwritten vs. actual + projected** (phase J) when the asset has a
  frozen baseline: returns, the IRR gap by cause and the by-year table;
- changes since the previous revision.
Stored photos are included when you're signed in; drawn sample photos
always. A PDF upload as the floor plan prints as the schematic.

### 7.32b Reports: the quarterly performance report (phase L)

**Since 1.2.9 this report is the Performance Report**, chosen from one chooser on the Reports screen, with three added parts. §7.82 describes the screen, the parts and the Custom Report; what follows describes the Performance part.

**Since 1.2.10 the report has no letter** (you, 12/1: "remove the letter section from the quarterly performance report. this is internal only. … As of this release all reports are internal only."). The letter box, **Redraft from the figures** and the letter's page in the PDF and rows in Excel are gone, for the portfolio and for one asset. The amber line that said the report was for use inside the firm is gone too: every report is. The **Notes** box stays (it was "Internal notes"). A report issued before 1.2.10 keeps the letter it was saved with in your firm's data, but no screen, PDF or Excel file shows a letter any more. PDFs and Excel files keep their small "INTERNAL - not for distribution" marking, since those leave the app.

The **Reports** tab (Library) builds each quarter's performance report from
the app's own figures. Choose the fund and the quarter (default: the last
completed one). Since 1.1.8 the report is **Internal only** (user, 11/25:
Baywise is used inside the firm and doesn't produce official client
documents; reports issued as "shareable" before 1.1.8 stay in the issued
list, marked **Shareable (retired)**). Everyone with access, viewers too,
sees the Internal version and its issued copies. It contains:
- fund
  summary (net LP IRR, TVPI, DPI, RVPI, gross IRR and TVPI since
  inception); the quarter's LP NAV movement (start, contributions,
  distributions, change in value, end) and gross asset value; capital
  called and distributed against commitments; property debt and loan to
  value; the portfolio table; plan vs. actual once a fund plan is frozen
  (§7.33); and a half page per asset with its cover photo, value, occupancy,
  NOI (actual and plan), business plan status and loan;
- underwritten vs. actual by asset (§7.32), flagged budget variances with their comments
  (§7.30) and **notes**; every page of the PDF is marked "INTERNAL - not for
  distribution".

Notes and the parts left out are saved per quarter. **PDF (draft)** and
**Excel** download the report. **Issue report** freezes the
figures and notes as an issued version (v1, v2…) with who and when;
later changes never alter it, and its PDF can be downloaded again from the
issued list. Before LPs have funded capital, net returns show as not yet
meaningful. The app never sends anything. (Until 1.2.9 the report opened
with a letter to investors drafted from the figures; removed in 1.2.10.)

**Summary on top** (11/24, like the risk report, §7.32d). Three cards open
the report, and the same summary is on the first page of the PDF and at the
top of the Excel:
- **Watch list**: the risk report's flagged assets and their scores, on
  screen and in the PDF and Excel.
- **Change vs. last quarter**: LP NAV, net LP IRR, TVPI, DPI, LP capital
  called (%), occupancy (weighted by SF), loan to value and the number of
  assets, now against the previous quarter end, with the measures that
  moved. Open **Change vs. last quarter: all measures** for the full table.
- **Issued reports**: how many versions have been issued for the quarter
  and the latest (version, date and who). An issued
  version keeps the summary as it was when issued.

**Report on: the portfolio or one asset (user, 11/24).** The **Report on**
picker chooses *Portfolio: whole fund* (the report above) or any one asset
in the fund (`lib/assetReport.js`). An asset report, as of the quarter end:
- **Value:** value and its basis (appraisal, internal, roll-forward or
  cost), the change over the quarter, cost basis and unrealized gain,
  implied cap rate and the last appraisal.
- **Returns to date at the mark:** the asset's equity IRR and multiple (n/m
  while it is held at cost after acquisition).
- **Operations:** occupancy, average rent per SF and WALT against the
  business plan's targets; NOI year to date against the plan; vacant SF;
  leases expiring in the next 12 months; active leasing prospects.
- **Business plan:** the latest revision's recommendation, milestones with
  their status and capital projects; **debt:** loan, lender, rate, maturity
  and LTV; **benchmark:** the asset's time-weighted return against NCREIF
  NPI Industrial since it was bought (when benchmarks are loaded and allowed
  in that version).
- Underwritten vs. actual IRR and the asset's budget variances, with notes.
It has its own PDF and Excel (no letter since 1.2.10),
and is issued and versioned on its own (kept with the fund's issued reports,
tagged with the asset); the portfolio report's issued list shows only the
fund's own versions.

### 7.32c Fund limits, actual vs. limit (phase L)

On the Reports tab (owners and editors), **Fund limits** lists every
investment limit applied from the fund's LPA / PPM (Documents tab, phase E:
with its clause; hover ⓘ for the document's words) and every **internal
limit** you add, each with the fund's actual figure, what drives it (the
largest asset, tenant, state…), the headroom and a status: **within**,
**near** (90% of the limit or more), **breached**, or **review** (text
limits such as permitted property types, and limits the app can't measure
yet).

| Limit | Actual figure |
|---|---|
| Single asset, % of commitments | largest asset's equity ÷ commitments |
| Single tenant, % of fund rent | largest tenant's rent (all its units) ÷ fund rent |
| Single state / metro, % of fund value | largest state's (city's, until ZIPs map to metros) share of value |
| Fund leverage (LTV) | property loans ÷ value |
| Single-asset LTV | highest loan ÷ value |
| Total borrowing, % of commitments | sub line balance ÷ commitments |
| Maximum hold | longest planned hold |

Values are each asset's mark for the quarter (else cost). **Pre-acquisition
check:** pick a pipeline deal (a deal not yet in a fund) and each limit shows
its status with the deal added, flagging any **new breach**. Excel export.
The internal quarterly report includes the limits table.

### 7.32d Risk report (internal, phase L)

Since 1.2.10 the Risk Report opens with one plain line (its date and where the Performance Report is); the red "Internal — not for distribution" box is gone (you, 12/1), because every report is internal. Its PDF and Excel keep their marking.

On the Reports tab, choose **Risk Report** in the **Report** chooser (1.2.9; it was the inner tab "Risk report (internal)"). Owners and editors see it. It shows,
as of the quarter end, grouped by similar risks (user, 11/24). Since 1.1.8
it is **risks first** (user, 11/26): each group opens with only what needs
attention, worst first (red, then amber), and the full tables are collapsed
underneath as **(reference)**. The screen, the Excel and the PDF all use the
same order:
1. **Summary** (on top of every risk report). It starts with four cards:
   the watch list (assets flagged and the top three), **KRI Trending** (KRI
   means key risk indicator; the card lists those that rose since last
   quarter), **Rent 60+ days past
   due** (1.1.8, from Aged Rent) and whether the report has been issued for
   this date. Then the full **Watch list** and **KRI Trending**. **Issued
   risk reports** are at the bottom of the report (1.1.5).
2. **Tenant and Leasing:** **Leasing Risks** (a unit vacant 180+ days,
   12-month rollover of 30%+ of an asset's rent, a tenant of 10%+ of an
   asset's rent expiring within 18 months with no renewal in the pipeline, a
   renewal notice deadline within 90 days, a fund rollover cliff of 25%+ in
   one year), **Tenant Credit** (flagged tenants; §7.62), **Aged Rent**
   (§7.62), then lease expirations (reference) and lease risk flags.
3. **Financial:** **Debt Risks** (maturity within 18 months, DSCR below or
   within 0.10x of its test, floating with no cap, a cap expiring within 12
   months, LTV vs. 75%, debt yield vs. 8%, DSCR at the cap strike, a
   refinance gap at maturity sized at today's tests), the loan schedule
   (reference), TI funding coverage, stress tests, **Valuation Risks** (an
   asset marked 5%+ below cost; assets inside the threshold aren't listed)
   and marks vs. cost (reference).
4. **Concentration:** **Limit Checks**, one row per limit (internal and LPA /
   PPM), worst first: Breached, **Near limit** (at 90% of a limit or more)
   or OK, with the KRI change; then fund limits, tenants, industry,
   geography, lenders and cap counterparties (reference), the concentration
   limits and the **risk thresholds** (each editable per portfolio, with the
   weak-credit score thresholds).
5. **Operational:** execution (the IRR gap, budget variances, the plan gap),
   and insurance certificates. (Environmental and climate was removed in
   1.1.5 as not critical; the entries stay on each asset.)

Each section in detail:
- **Watch list:** assets ranked by a risk score (each flag weighs 1–3), with
  the reasons; and **fund-level flags** (concentration limits, fund limit
  breaches).
- **Fund limits** (§7.32c).
- **Leasing:** lease expirations by year as % of rent, the 12-month rollover
  and vacancy, for the fund and each asset (flags: 30%+ of rent rolling in
  12 months, 15%+ vacant).
- **Largest tenants** by rent (flag above 10% of fund rent).
- **Industry (SIC 2-digit):** share of fund rent and each asset's largest
  industry (limits 20% of the fund, 40% of an asset).
- **Geography:** a drawn map of the states (no map image), each state's
  circle sized by its share of fund value and red above the limit, and
  states and metros (cities) by share of value and NOI (limits 30% / 25%).
- **Debt:** each loan's balance, LTV, lender, spread, maturity, DSCR vs. its
  test, cap strike, expiry, provider and the cap's market value (flags:
  maturing within 18 months, DSCR below or near the test, no cap, cap
  expiring within 12 months).
- **Debt by lender** and **rate cap counterparties:** balance or notional,
  share, loans, spread, maturities or expiries, the exposure (cap value, what
  the fund would lose if the counterparty failed) and a concentration index
  (HHI: each lender's or counterparty's share in percent, squared and added
  up; 10,000 means everything is with one party, a low figure means it is
  spread out); limits 35% of debt per lender and 50% of capped notional per
  counterparty; caps with no provider listed.
- **Valuation:** marks vs. cost (flag 5%+ below cost), implied vs. exit cap.
- **Execution:** IRR gap to underwriting (phase J), budget lines over the
  threshold (phase I), the fund plan gap (phase K).
- **TI funding coverage** (heat map): for each asset and the next 8
  quarters, the TI and leasing commissions due (expiring leases at the
  renewal / new-lease mix the cash flow uses, vacant units leased in the
  first quarter, and planned TI entered for the asset) and how they're
  covered, in order: the loan's TI facility (what's left, if the asset
  passes the draw test that quarter: DSCR at or above the minimum, a debt
  yield minimum where set, and the facility not yet expired), the asset's
  cash flow, the fund's sub line (active to the end of the investment period,
  room = size less the model's balance, shared across assets), then a
  capital call. Green = facility, light green = asset cash flow, amber =
  needs the sub line, red = capital call or the draw test fails, grey = no
  TI due. Hover a cell for the need, each source, and how far NOI could fall
  before draws stop. A fund row shows the capital call needed each quarter.
  Draw-test failures and capital calls go on the watch list.
- **Stress tests:** each asset's levered IRR under five standard shocks
  (rent growth −3 pts, vacancy +10 pts, exit cap +75 bps, rates +200 bps,
  all four together) and the fund's equity-weighted IRR; red where DSCR
  falls below the asset's test in some year (combined-shock breaches go on
  the watch list). The Return Stress Testing tab has the sliders.
- **Insurance certificates** (from the Documents tab, signed in): expired or
  expiring (60 days) policies, no owner's certificate, leases with no tenant
  certificate, and tenant coverage below the lease's requirements; expired
  policies go on the watch list.
  **Against the loan (11/24):** when a loan agreement has been read in, the
  owner's certificate is also checked against the lender's insurance
  requirements, now read from the loan (property limit and coverage basis,
  maximum deductible, general liability, umbrella, loss of rents, flood,
  minimum insurer rating, lender as mortgagee / loss payee). Gaps show as
  "Lender: …"; high ones (a missing or short policy) go on the watch list.
  Loans read in before 11/24 don't have these terms: read the loan in again
  to check them.
- **Lease risk flags** (abstracted leases): counts by type and the high ones,
  which go on the watch list.
- **KRI Trending (vs. the previous quarter end)** (1.1.5, formerly Change vs.
  last quarter): one row per key risk indicator (**KRI**): the largest
  lender, cap counterparty, state, metro, industry and tenant shares, the
  12-month rollover, vacancy and both HHIs, now and at the previous quarter
  end, with the change (red = more concentrated). In the Excel export the
  column reads "KRI (KRI Trending vs. last quarter)".
- **TI actions (modeling only):** click a heat-map cell to postpone its TI to
  a later quarter, cut it by a percentage, or plan a capital call (shown
  blue). Actions are saved as the fund's TI scenario; tick **With scenario
  actions** to see the heat map with them. Nothing changes on the asset;
  carry chosen actions into the business plan as a new revision.
- **Concentration limits used here** can be changed per fund.
**PDF** (watermarked "Internal - not for distribution" on every page),
**Excel**, and **Issue risk report** (frozen, v1, v2…).

**Sample data (test) → Add risk test data to the sample assets** (owners) gives the
sample assets made-up lenders (one over the 35% limit), cap counterparties
(one writing most caps, one asset with none), environmental entries (an
open REC, flood zones, high heat, an old Phase I), TI facilities on the
loans and one planned re-tenanting, set so the heat map shows every colour,
only where empty. Still to
come: insurance against loan requirements (once loan agreements carry
them).

### 7.35 Pipeline (phase M)

> **Since 1.2.3: the property's details.** A **Details** link beside each deal's name opens the property's description: total square feet, number of units, occupancy today, office share, year built, clear height, dock doors, drive-in doors, land and parking spaces, with one line summing it up (size, units, average unit size, occupancy, price per square foot). They are fields of the pipeline deal (`PROPERTY_FACTS` in `lib/pipeline.js`), filled by hand or from an imported list (a CoStar export's or a broker's columns: Number of Units, Percent Leased, Year Built, Clear Height, Dock Doors and so on are matched by name). The Underwriter's Property sub-tab shows the same fields and writes to the same deal.

The **Pipeline** tab (first under Acquisitions) lists every deal being
watched, one row each: name, address, market, SF, asking price, $/SF, cap
rate (or NOI), broker or source, seller, **stage**, probability of closing,
deal lead, **Underwritten in**, next step and date, expected close, notes,
and the date added. **Since 1.1.35 a pipeline deal belongs to no portfolio**
(§7.69): every deal shows here whatever portfolio is selected in the header,
and Underwritten in lists the portfolios the deal has a saved underwriting
in, with the day each was last changed. Nothing is typed in that column.
- **Stages:** Watching → Screening → LOI → Under contract (PSA) → Closed,
  plus Passed / lost (with a reason). Changing the stage sets its default
  probability (10 / 20 / 40 / 75 / 100 / 0%), which you can change.
- **Adding deals:** **Add deal** by hand, or **Upload** a CoStar export or an
  internal spreadsheet (CSV or Excel). Columns are matched by name like the
  Sales Comps import, and the match is remembered for each source; **Template**
  downloads the columns. A re-upload **updates** the deal with the same name
  and address instead of adding a copy (the stage, lead and next steps set in
  the app are kept unless the file has them).
- **Totals by stage** (count, value, SF, probability-weighted value); click
  one to filter. Filter by stage (default: active, Watching to PSA), the
  portfolio a deal is underwritten in (default: any), market or lead.
  **Excel** exports what's shown.
- **Underwrite** (1.1.35; it was Screen, then Open in Underwriter) opens the
  deal on the Underwriter. A deal with no underwriting gets its first one,
  built from the asking price, NOI and expected close, and a Watching row
  moves to Screening. The underwriting is in the portfolio selected in the
  header; under All portfolios it is in none until you choose one with
  **Model in** (§7.69). An underwriting stays out of every portfolio's
  figures until the deal is converted.
- **Convert to asset** (once Closed): the deal becomes an asset from one of
  its underwritings and joins that underwriting's portfolio, acquired on its
  expected close date (asks first; logged). With two or more underwritings
  you choose which (§7.69). A deal with no underwriting in a portfolio shows
  **Underwrite first** instead.
- **An upload's fund column is not read** (1.1.35). A file with a "Target
  fund" or "Fund" column imports as before without it, and the result line
  says so.
- **Pipeline report** (bottom of the tab): choose the fund and how to rank
  the top 10 (price, deal IRR, equity, expected close or fund net IRR
  impact). It shows the active deals for that fund by stage (price, SF,
  equity and debt needed, probability-weighted), expected closings by
  quarter against the fund's dry powder, the whole pipeline's effect on the
  fund (screened deals, owned assets as the base) and any limits it would
  breach, and a one-paragraph summary of each top-10 deal with its key risks
  (unscreened deals use 65% leverage for equity). **Preview**, **PDF**,
  **Excel**, and **Save dated version** (re-download its PDF later).
- An offering memo read on the Documents tab can start a row: **Add to
  pipeline** (next to New deal from this OM) adds it at Screening, linked
  to the OM.
- Every change is in the change log (area Pipeline). Fictional sample files
  for testing: `docs/sample-pipeline/`.

**How this works (the link under the page's heading, since 1.3.2).** Every deal you are watching, from first look to closing.
- A deal belongs to no portfolio, so every deal shows here whichever portfolio is chosen at the top.
- Add deal adds one by hand. Upload pipeline reads a CoStar export or your own spreadsheet; a deal with the same name and address is updated, not added twice.
- Each stage sets a default chance of closing, which you can change. A stage's weighted value is each deal's asking price times its chance of closing.
- Underwrite opens the deal in the Underwriter. A deal with no underwriting gets its first one from its asking price, NOI and expected close.
- Convert to asset shows once a deal is Closed: the deal becomes an asset from the underwriting you choose and joins that underwriting's portfolio.
- The Pipeline report at the bottom sets a portfolio's active deals and the equity they need against its dry powder.

### 7.36 Underwriter: pipeline deals and the fund summary line (phase M)

**Underwriter is for pipeline deals only** (11/23): deals with no fund, or
bought after today. A row of **Pipeline deals** at the top switches between
them. With an owned asset selected, the tab says so and points to the Asset
Management tabs instead of showing the screener. The app opens on
**Home** (§7.42); opening an asset from Asset Summary goes to its business
plan.

**The fund summary line** (above the screener inputs, labelled "Scenario —
not actual"; since 1.1.20): one line for the fund the deal would be held in
(since 1.1.35, the portfolio this underwriting models the deal in, chosen
with **Model in**; an underwriting in no portfolio yet shows a prompt to
choose one instead): **net LP IRR
without → with the deal and the change**, the **equity the deal needs**, the
**dry powder left** (red if the fund would be over-committed) and whether the
deal would newly breach a fund limit (§7.32c). **Full comparison in Portfolio
Impact →** opens Portfolio Impact (§7.37) on that fund with this deal ticked;
the full table, the choice of fund and comparison base, concentration and
the Excel are there. The line's figures are the ones Portfolio Impact shows
(same calculation, same two decimals). Nothing changes on the fund or the
deal. Before 1.1.20 this was a full "Model in fund" panel that repeated
Portfolio Impact.
When the screener's price, NOI or close date differ from the deal's
Pipeline row, **Update pipeline row** copies them back (logged).

### 7.37 Portfolio Impact (phase M)

The **Portfolio Impact** tab (last under Acquisitions; labelled "Scenario — not
actual") models pipeline deals into a fund without changing it.
- Choose the **fund** and the base (owned plus the fund's other pipeline
  assets, or owned only), and tick the **candidates**: pipeline deals with no
  fund or bought after today. **Send to Portfolio Impact** on the Pipeline tab
  opens this tab with that deal ticked (creating its deal if needed).
- **Fund with vs. without** all the ticked candidates: gross IRR and
  multiple, net LP IRR and multiple, GP promote, equity, dry powder (and %
  used), the largest tenant and state shares, fund LTV, and every fund limit
  before → after, with **new breaches** in red.
- **Compare candidates:** each alone on the base, ranked by its effect on
  fund net LP IRR, with each one's share of the combined change and its
  breaches.
- Per candidate: **Break-even price** (the highest price at which fund net
  LP IRR stays at or above the fund plan's target, or the fund without it,
  with no new breach) and **Sensitivity** (fund net LP IRR across price ±10%
  and exit cap ±50 bps).
- **Saved scenarios:** name the scenario and **Save as new scenario** (v1);
  later changes **Save current as v2**, v3… Each saved version is frozen
  (inputs and results, who and when, a note) and can be viewed again; **Load
  candidates** picks the latest version's candidates. Saved on the fund's
  record.
- **Add to fund** is the only step that changes anything: the candidate
  becomes a deal of the fund (asks first; logged).
- **PDF** and **Excel** for the live view or the version shown, stamped
  "Scenario - not actual" with the scenario name, version, date and author.

### 7.38 Portfolio Summary (phase N)

The **Portfolio Summary** tab (first under Portfolio Management) is one page of
key facts about the chosen fund. It doesn't repeat performance, the
portfolio or upcoming dates; **Elsewhere** links to Portfolio Return, Valuation,
Asset Summary, Leases → Critical dates, Plan vs. actual and Reports.
- **Key dates:** launch (entered here), final close, investment period end,
  end of term, and the outside date with every extension, with months left.
- **Capital:** raised (commitments), called (from capital activity when
  entered, else the model's purchase equity to date) and % of commitments,
  deployed in assets, available (dry powder) before and after the fund's
  cash reserve, and the sub line drawn vs. capacity.
- **Key terms:** fund type, commitments (LP / GP), pref, hurdle, catch-up,
  promote tiers, income treatment, management fee and basis, investment
  period, term and extensions, distribution policy, fund cash reserve, the
  sub line, investment limits, and **key person** and **GP removal**
  (entered here from the LPA).
- **Legal entities:** the fund, GP, manager and each asset's property
  company (**Add a company for each asset** creates "<Asset> LLC" owned by
  the fund): state, formation date, **EIN (only the last 4 digits are
  kept)**, registered agent, annual-report due date and who owns it. An
  **ownership chart** is drawn from those links. Annual-report due dates
  appear on Leases → Critical dates (whole fund).
- **Org charts and formation documents** (signed in): upload PDFs by type
  (org chart, formation documents, operating agreement, good standing,
  other legal); open or delete them.
- **Fact sheet (PDF)** on one page, and **Excel**.

**How this works (the link under the page's heading, since 1.3.2).** One page of key facts about a portfolio: its dates, capital, terms and legal entities.
- Key dates: launch, final close, the end of the investment period, the end of the term and the outside date with every extension.
- Capital: raised, called, deployed in assets, and available (dry powder) before and after the portfolio's reserves. The line beside Called says where that figure comes from.
- Legal entities lists the portfolio's companies and who owns each. Only the last 4 digits of an EIN are kept.
- Plan vs. actual, further down, sets the portfolio's frozen plan against actuals to date.
- Fact sheet (PDF) gives the page on one sheet. Export Excel gives the same figures.
- Elsewhere links to the pages that hold performance, valuations, upcoming dates and reports.

### 7.39 Setting up assets and funds (phase O)

The asset inputs are no longer always open on the left; the tabs use the
full page width. In **Setup & Maintenance**, the last button on the
Functions bar:
- **New asset** adds a deal and opens its inputs; **Edit asset…** picks any
  asset (listed with its fund, or "pipeline") and opens its inputs.
- The inputs open as a **slide-over** on the right with **Done** (or press
  Escape, or click outside) to close it. **Edit inputs**, next to the Asset
  dropdown, opens it too; nothing opens it by itself. Assets are
  never deleted from it; taking an asset out of a fund stays on Portfolio Return.
- **New Portfolio Setup** and **Edit Portfolio…** (1.1.29; before, New fund
  setup and Edit fund) set up or edit a fund, a joint venture or a separate
  account, each in its own steps (§7.52).
- The **Asset** picker above the single-asset tabs still chooses which asset
  those tabs show.

### 7.40 "Portfolio Picker" (was Select Portfolio) (`lib/workingOn.js`)

The **Portfolio Picker** (was Portfolio Picker, and Working on before that) dropdown at the left of the header's figure strip chooses
the portfolio you are working on: **All portfolios** (the whole firm), or one
fund, separate account or joint venture (shown with its type). It is a
filter only: all the firm's data is already loaded, and choosing a fund
changes nothing and saves nothing.

- The header figures (AUM, square feet, assets, tenants, occupancy) become
  that fund's, labelled with its name.
- Every tab follows it: Asset Summary, Portfolio Return, Valuation,
  Portfolio Summary (with Plan vs. actual), Distribution Analysis, Portfolio Impact, Reports, the critical
  dates and the stress test show only that fund. The Pipeline tab starts
  filtered to deals screened for it (clear the fund filter there to see all).
- The **Asset** list above the single-asset tabs shows the fund's assets,
  pipeline deals being screened for it, and drafts not yet on the pipeline. A
  pipeline deal aimed at another fund, or at no fund, shows under All portfolios.
  If the open asset isn't in the chosen fund, the fund's first asset opens.
- Your choice is remembered on your sign-in (not the firm's data), so you
  reopen on the portfolio you last worked on, on any computer. Signed out,
  this browser remembers it. A fund that no longer exists falls back to All
  portfolios.
- **Edit asset…** and **Edit Portfolio…** (Setup & Maintenance) list the
  chosen portfolio's assets and that portfolio only; choose **All
  portfolios** to reach the rest.

### 7.41 Revert, restore and recently deleted (`lib/revert.js`)

On the **Change log** tab (working log or the database's verified log):
- **Revert** on an entry puts that one field back to its earlier value. It is
  offered only while the field still holds the value that change wrote, so a
  later edit is never overwritten (revert the later change first). It works
  for asset inputs (including a unit's fields), fund terms, capital activity
  amounts and dates, valuation marks and pipeline deals. A whole record added
  or removed, a note, and saved copies (fixed snapshots) have no Revert. The
  revert is saved and logged as a **Revert of the change of [date] by [person]** entry (1.1.36: the note names the change it put back, and goes to the database log with the save); it can
  itself be reverted.
- **Restore a deal or fund as of a date…**: choose an asset, fund or
  pipeline deal and a date, **Preview** (each field: now → restored), then
  **Apply restore**. It undoes that record's logged changes made after the
  date, newest first; nothing else is touched. Changes that can't be undone
  here (a record added or removed) are listed and stay as they are. It uses
  the database's log when signed in, else the working log.
- **Recently deleted** lists deals, saved copies and funds that were deleted
  (they are kept in the database, marked deleted), with when and by whom.
  **Restore** brings one back exactly as it was when deleted.

<a id="742-dashboard-libhomejs-componentshomejsx-phase-z"></a>

### 7.42 Home (`lib/home.js`, `components/Home.jsx`, phase Z)

> **Since 1.2.2: Deals in process.** A section under Actions Needed and above Upcoming Events lists the purchases at LOI or under contract and the sales from listing through closing, the same rows as the Closing Calendar tab (§7.71). Each row: the deal, its stage, the place and size, the price (a sale shows its offer or target price, and the best offer while none is chosen), **Next** (the sooner of the deal's typed next step and its next dated milestone) and the expected close. A row opens the deal; "Closing calendar →" opens the tab. Upcoming Events and Actions Needed now carry every milestone of the calendar under the same names.

**Added in 1.1.13:**
- **Upcoming Events** also lists **lender reporting deadlines** (from each
  loan's reporting terms) and **legal entity annual reports** (from the
  fund's entities on Portfolio Summary).
- **Property manager (asset setup).** The Property section of the asset
  inputs (New asset / Edit asset…) has, under Leasing Manager, **Property
  manager** (the person) and **Property management firm**: this firm (the
  sponsor) or a third-party servicer with its name. They are set there and
  only shown elsewhere: Asset Summary and its Excel, the Property Management
  tabs with their Excel and PDF, the asset quarterly report and the business
  plan PDF. The property manager is the owner of property tax, insurance and
  contract items in Upcoming Events. **Since 1.1.19 the firm type also decides
  who is paid this asset's property management fee**: this firm, or the
  servicer named here. The fund's terms are only the default for an asset
  with nothing set, and a grey note under the field says when the asset
  differs from that default (it is no longer a flag). See §7.55.

The app opens on **Home**, the landing page (called the Dashboard until
1.1.11). It shows the
portfolio chosen in **Portfolio Picker** (was Portfolio Picker, and Working on before that) (§7.40) and is computed from data already
loaded; the only thing it saves is which actions were marked done.

**Getting around (user, 11/24).**
- **Home** is the first button in the top bar (the logo works too).
  It always returns to Home. With unsaved edits it asks first (**Save and
  leave**, **Leave without saving** or **Stay on this screen**); if the save
  doesn't go through it asks before leaving. Changing tab or portfolio asks the same way (§2).
- **The areas (1.2.0):** one button per area in the bar (Acquisitions, Asset
  Management, Property Management, Portfolio Management, Dispositions,
  Finance, Library), with a count where there's work (active pipeline
  deals, sales in progress and offers on them). Choosing an area
  shows its tabs in a white row under the bar; choosing it again closes it.
  The area of the tab you're on opens by itself when a link on Home
  takes you to one of its tabs. On a phone all of this is in the ☰ menu.
- **Setup & Maintenance**, the gear at the right of the bar (1.2.0; an area
  of its own since 1.1.1). **Since 1.2.4 it is a page of its own** (§7.73):
  New asset, New Portfolio Setup, Edit asset…, Edit Portfolio… in one
  section; Upload rent roll, Upload Yardi actuals, Import marks, Record
  capital activity and New report in a second. Until 1.2.3 it opened a row
  above the tab you were on, which stayed showing underneath.
- Database and people, Download backup, Restore from backup and the
  **Sample data (test)** menu are the page's third section, **Firm data and
  people**, shown to administrators only (1.2.4; the first three were under
  **⋯** at the right of the bar).

**Home in 1.2.0 (the design release).** Under the title the line reads
**Executive Dashboard** (your wording, 11/30), with the portfolio's name
when one is chosen. Directly under the top bar and the picker, on Home only,
is a greyed-out **Chat** box marked "Coming later in 1.2": a placeholder for
the Chat that is the last part of 1.2. Nothing can be typed in it yet. Then
the five firm figures as cards (§2). **Actions Needed** is in two short
lists, **Past due** and **Due now**, ten rows each with **Show all**, and a
third tab, **Upcoming**, that jumps to Upcoming Events below. Status is the
only colour: red past due, amber due now, green completed, grey upcoming.
Action types (Lease, Loan, Appraisal…) are plain grey.

**Sections, top to bottom:**
1. **Actions Needed:** urgent items: undated issues to fix now (a covenant
   breach, an immediate repair, rent 60+ days late, NOI in the red against
   budget), anything due within 30 days and anything overdue. Overdue items
   are in red, the rest in black. An item stays until its **Status** is set
   to **Completed** (who and when are kept for two years, logged in the change log
   under "Actions Needed") or until the data shows it handled (a mark
   entered, a milestone done, a job completed, a sale closed).
2. **Upcoming Events** (**executive-level dates only since 1.2.23, §7.94**)**:** critical action and milestone dates by month: the
   next three months by default, **Show all** for a year ahead, and **Show
   the past 12 months** for history (user, 11/24). **Since 1.1.34 (your
   request, 11/29)** only the first month in the list is open. Each later
   month in the three-month view shows its name and how many events it
   holds, with a button under it (**Show December 2026 (7)**) that opens
   that month only; the button then reads **Hide December 2026**. Show all
   and the past 12 months list every month open, as before. It covers lease expirations (rent roll) and the
   lease abstracts' critical dates (signed in), loan maturities, extension
   notices (the loan's notice period, **Ext. Notice** on Debt; 60 days when
   not set), quarterly covenant tests, rate caps expiring (one line, saying
   when a replacement is needed because the loan runs past the cap), each
   fund's sub line maturity (Edit Portfolio), appraisals due, property management
   dates, construction jobs' scheduled completion, business plan milestones,
   purchase and sale contract dates (P&S signed, deposit due, hard money due,
   due diligence start and end, loan closing, deal closing) and fund dates.
   Setting a completed item's Status back reopens it.
3. **Asset Watch List:** plan performance only. An asset is listed when its
   NOI or IRR is under its business plan:
   - NOI: actual year to date against the original plan (revision 1's
     budget), when monthly actuals are in (Asset Business Plan).
   - IRR: the to-date IRR at the last quarter end's appraisal or internal
     mark against the plan's underwritten IRR, once the asset has been held a
     year.
   - **At Risk:** more than 10% under on either (relative to the plan);
     **Off Plan:** up to 10% under. Worst first.
   - Columns: Asset name, Owner, Plan status, NOI vs. plan, IRR vs. plan,
     Other goals missed (occupancy, rent, WALT below target; late milestones;
     capital over budget), Next event (from Upcoming Events) and a link to the
     asset's business plan. The risk report's other flags stay in Reports.
(Vacant Units, added here in 1.1.2, moved to Active Leasing in 1.1.3: §7.44.)

**Columns of Actions Needed and Upcoming Events:** Asset name, Due date,
Action type, Owner, Status and **Details** (opens the tab where the item is
handled, on that asset).
- **Owner:** the item's own owner (a plan milestone's or a pipeline deal's),
  else the asset's **Asset Manager** (Edit asset), else the fund's
  **Portfolio manager** (Edit Portfolio); "Unassigned" when none is set.
- **Status:** **Past Due**, **Due now** (within 30 days, or an issue to fix
  now), **Upcoming** (more than 30 days out; Upcoming Events only) or
  **Completed** (marked done, cleared by the data, or a past event). Status
  is a dropdown on open items: choose Completed to mark one done.

### 7.43 Dispositions (`lib/dispositions.js`, phase P)

> **Since 1.2.2 (user, 11/30): each offer's return.** On **Offers**, each priced offer shows **IRR if it closes** and **Multiple**: the asset's return since purchase if that offer closed on the sale's closing date (the contract's closing date, else the target close, else today). It is the arithmetic of a closed sale on Track Record (`realizedReturns`): equity in on the purchase date, each whole year's cash flow at its year end, the part year pro rata, then the offer's **net proceeds** (price less sale costs less the loan payoff) on the closing date. A part sale is measured on its share of the equity. Under each asset's offers a line reads "**If accepted:** …" with the best offer's net proceeds, IRR and multiple, how many points that is above or below the **underwritten** IRR (the model saved at purchase, else the model as it is), and the range across the offers. The buyer's **offer document** has its own column (it was a small button under Notes): upload the letter and Claude can read its terms into the offer. Checked: an offer's net proceeds, IRR and multiple equal what Track Record shows once the sale is closed on those terms (`tests/node/calendar122.test.cjs`).

A **Dispositions** group sits right after Acquisitions. Each asset's sales
are kept on the asset itself, so they save and log like any other edit, and
they follow the **Portfolio Picker** (was Portfolio Picker, and Working on before that) picker.

- **Disposition Candidates** (1.1.5, the first tab; `lib/dispositionCandidates.js`):
  a screener of the owned assets whose **business plan exit** falls in the
  next 12 months, or has passed while the asset is still owned. The exit is
  the latest plan revision's target exit date, or the acquisition date plus
  its hold years; assets with no business plan aren't listed, and sold
  assets drop off. Columns: Asset, Portfolio, Acquired, Planned exit (with
  the plan revision), Months left (red when past the plan), Plan
  recommendation, **Sell/Hold decision** (the one saved on Sell/Hold
  Analysis; past the plan it reads "Held past plan: Hold to year n", or "Past
  plan exit, no Sell/Hold decision" in red), Sale (its stage, or "No sale
  started") and **Sell/Hold →**. With none, it says so and names the next
  planned exit. (In the 1.2 workflow, each candidate will need a fresh
  sell/hold analysis.)
- **Assets for Sale:** **Start sale** for an owned asset: the whole asset or
  selected units, and the reason (business plan complete, hold reached, fund
  term, opportunistic). Each sale opens to:
  - **Stage** (Preparing → Marketing → Offers → Under contract → Closed, or
    Withdrawn with a reason), target price, cap and close date, with $/SF.
  - **Broker opinions of value** side by side (price, cap, fee); **Choose**
    one as the broker; the listing fee, term and exclusions; CAs signed,
    tours and the call-for-offers date.
  - **Offers** on the sale, best net proceeds first, with **Select**.
  - **Under contract:** PSA date, deposit, hard date, due diligence and
    closing dates, and the contract price. A price change asks for a reason
    (a credit, a re-trade) and is logged on the sale.
  - **Record closing statement:** date, price, and selling costs and loan
    payoff (blank uses the model). It shows the net proceeds. A whole sale
    then becomes the asset's realized sale, so Portfolio Return, valuations and
    the header figures use it. A partial sale records the part sold.
  - **Excel** of every active sale with its offers side by side.
- **Offers:** every offer by sale: buyer, type, broker, date, round
  (initial, best and final), price ($/SF and cap shown), deposit, due
  diligence and closing days, financing contingency and notes. Each offer's
  **net proceeds** after selling costs (the model's %) and loan payoff (the
  model's balance at the closing or target date; a partial sale's share by
  SF) are shown, with the best marked. A buyer's earlier offers on other
  assets show under their name.
- **Track Record:** every closed sale: purchase and sale price and date, net
  proceeds, hold, realized IRR, multiple and profit, against the acquisition
  underwriting (the frozen baseline when there is one) and the last
  valuation mark before the sale, with fund and firm totals and Excel. A
  partial sale's figures cover the part sold (its share of cost and equity;
  interim cash flow isn't split).
- On the Functions bar, **Assets for Sale** and **Offers** carry a count of
  the sales in progress and the offers on them.
- **Start sale** on **Sell/Hold Analysis** starts a sale of that asset
  (reason: hold period reached) and opens it on Assets for Sale; with a sale
  already in progress the button opens it instead.
- **Documents** (signed in): each sale has an upload area for BOVs, the
  listing agreement, offering memo / marketing, PSA and amendments,
  estoppels and the closing statement; each offer takes its offer letter or
  LOI (Offers tab); each closed sale takes the final closing statement,
  post-closing true-ups and the distribution notice (Track Record). The
  **Disposition Documents** tab (was Sale Documents) lists them all, filterable by asset and type. They
  are kept in the same store as Library → Documents (each file once). Until
  `supabase/dispositions_doc_types.sql` is applied, the new types are filed
  as "Other" with the type in the title; nothing is blocked.
- **Distribution:** a closed sale shows how its net proceeds split between
  LPs and the GP through the fund's waterfall (pref, catch-up and promote as
  set in the fund terms), after every earlier fund flow.
- **PDF** on Assets for Sale (each active sale, and each sale's offers side
  by side with net proceeds) and on Track Record (with totals).
- Still to come: reading a document's terms in with Claude (BOV, LOI, PSA,
  closing statement) and applying them to the sale.

**How this works, Dispositions → Disposition Candidates (the link under the page's heading, since 1.3.2).** Owned assets whose business plan says it is time to sell, or soon will be.
- An asset is listed when its business plan exit falls in the next 12 months, or has passed while the asset is still owned.
- The exit is the latest plan revision's target exit date, or the acquisition date plus the hold years.
- An asset with no business plan is not listed, and a sold asset drops off.
- Months left turns red once the plan's exit has passed.
- Sell/Hold decision is the one saved on Sell/Hold Analysis. Sale shows the stage of a sale already started.

**How this works, Dispositions → Assets for Sale (the link under the page's heading, since 1.3.2).** Every sale in progress, from preparing to closing.
- A sale is of the whole asset or of chosen units, and carries its reason.
- A sale moves by stage: Preparing, Marketing, Offers, Under contract, then Closed, or Withdrawn with a reason.
- Broker opinions of value sit side by side. Choose picks one as the broker.
- The closing statement takes the date, the price, the selling costs and the loan payoff, and shows the net proceeds. A cost or payoff left blank uses the model's.
- A closed sale of the whole asset becomes the asset's realized sale, so Portfolio Return and the valuations use it.

**How this works, Dispositions → Offers (the link under the page's heading, since 1.3.2).** Every offer on your listings, by sale, with what each would net.
- Net proceeds = the offer price − selling costs (the model's percent) − the loan payoff (the model's balance at the closing or target date).
- IRR if it closes and Multiple are the asset's return since purchase if that offer closed on the sale's closing date.
- Select one offer per sale. With more than one priced offer, the best net proceeds is marked.
- A new offer starts on an active listing: typed in, or read from the buyer's letter and saved only when you confirm.
- Include closed and withdrawn also shows the offers of sales that are no longer in progress.

**How this works, Dispositions → Track Record (the link under the page's heading, since 1.3.2).** Every closed sale, and how it did against the underwriting.
- Each row gives the purchase and sale price and date, net proceeds, the hold, and the realized IRR, multiple and profit.
- For a whole sale, IRR, multiple and profit run through the asset's model with the realized sale.
- For a partial sale they cover the part sold: its share of the equity in, and its net proceeds out.
- UW is the frozen acquisition underwriting when there is one, else the model without the sale.
- vs. last valuation sets the sale against the last valuation mark before it.
- Under the list are the totals for each portfolio and for the firm. Export PDF and Export Excel give the list.

**How this works, Dispositions → Disposition Documents (the link under the page's heading, since 1.3.2).** Every document on a sale, an offer or a closed sale.
- It is the same store as Library, Documents: each file is kept once and shows in both places.
- Upload a document where it belongs: on the sale, on its offers, or on its Track Record row.
- Filter the list by asset and by type of document.
- The page ends with the sale IC memos. Open goes to the memo on its sale.

### 7.44 Leasing (`lib/leasing.js`, phase R)

The **Leasing** tab (Asset Management, right after Leases) is kept on each
asset, so its edits save and log like any other.

- **Vacant Units** (1.1.3, first on the tab; on Home in 1.1.2):
  what's leasable now. Every vacant unit on the rent roll of the asset shown,
  or of every asset with **All of** the portfolio (which adds an Asset
  column). Columns: Unit, **Days vacant** (from the unit's Vacant since
  date, else a lease end that has passed, else the acquisition, labelled
  "since acquisition"; over 180 days in red; the total row shows the
  SF-weighted average), **Leasing manager** (the unit's, else the asset's;
  "Unassigned" when neither is set), SF, Asking rent (the asset's market
  rent), Plan target (the business plan's lease-up rent), **Rent comps**
  (the average of the asset's rent comps below, and how many; comps belong
  to the asset and apply to whichever unit is leased), **Prospects** (1.1.4:
  the unit's active prospects, inquiry to lease out; 0 in amber; the total
  row adds them up), Best prospect (the furthest-along active prospect on
  the unit) and Next step
  (the soonest, with its date). **+ Prospect** (one asset, editors) starts a
  prospect on that unit in the pipeline; **Open asset →** (all assets)
  switches to that asset. The total counts the units with and without
  active prospects. Ten units show; **Show all** for the rest.
- **Leasing Pipeline:** **+ Prospect** adds one (it starts on a vacant
  unit); **+ Renewal** adds a renewal negotiation for the next lease to
  expire, with its tenant. For each one:
  - the unit, prospect or tenant, source and broker;
  - the stage (Inquiry → Tour → Proposal → LOI → Lease out → Signed, or
    Lost with a reason);
  - SF, asking and proposed rent, term, free months, TI per SF and the
    expected start;
  - the next step and its date.

  It shows the **net effective rent** (rent over the term with escalations,
  less free rent and TI, per year). It also compares the deal with the
  business plan's leasing target for that unit (the latest revision): rent
  against the target, and downtime (from the lease end, or today for a
  vacant unit, to the expected start) against the plan's. Counts by stage
  are at the top. Signed and lost prospects are hidden unless **Show signed
  and lost** is on. The **All assets** view lists every asset's prospects
  in the chosen portfolio.
- **Rent Comps:** add comps by hand, or **Upload** a CoStar export or an
  internal spreadsheet (.xlsx or .csv). The columns are matched like Sales
  Comps, shown before importing and remembered for the asset's next upload.
  A comp with the same address, tenant and sign date updates instead of
  duplicating. You can filter by sign date, size, submarket and lease type,
  and untick a comp to leave it out. The summary shows the SF-weighted
  average, median, range and net effective rent, and the asset's in-place
  rent and the model's market rent against the comps. **Set market rent
  from comps** sets the model's market rent to the comps' average (asked
  first); the returns update.
- **Excel** exports the pipeline and the comps.
- **Documents** (signed in): each prospect has an upload for proposals,
  LOIs, lease drafts, lease approval memos and broker reports, and the Rent
  Comps section takes rent comp and broker reports. They're kept in the same
  store as Library → Documents (filed as "Other", the prospect and type in
  the title; no database change needed).
- **PDF** of the pipeline (with the plan comparison) and the rent comps with
  their statistics, for the asset or the whole portfolio.
- On **Home**, an active prospect's next step due within a week (or overdue)
  is in Actions Needed.

**How this works (the link under the page's heading, since 1.3.2).** The units you can lease now, the prospects for them, and rent comps.
- Available Units lists every unit able to lease now, longest vacant first: vacant today on the rent roll, in an asset still held.
- Choose an asset to add a prospect for a vacant unit, or a renewal for a lease that is ending. All assets shows every asset's prospects.
- Net effective rent = rent over the term (with escalations) less free rent and TI, per year.
- Each prospect is set against the unit's leasing row in the latest business plan revision. Downtime runs from the lease end (or today, when vacant) to the expected start.
- Set market rent from comps sets the model's market rent to the rent comps' average, after asking. The returns update.

### 7.45 Portfolio Debt (`lib/fundDebt.js`, phase S)

**Portfolio Debt** (Portfolio Management, right after Portfolio Return) shows every
loan in the fund. It's built from each asset's Debt inputs and model, and
changes nothing. The Debt tab stays for one asset's loan.

- **Summary:** total debt, number of loans, DSCR and LTV weighted by loan
  balance, the share floating (including capped), and loans maturing within
  18 months.
- **Loans:** one row per owned asset with a loan:
  - lender and balance;
  - rate type (floating, capped, swapped or fixed) with the spread or fixed
    rate;
  - current maturity, fully extended date and extensions left;
  - DSCR, debt yield and LTV in the current hold year (1.1.33: the value
    is the asset's valuation, the row Valuations shows; while it is held
    at cost, price plus capex spent by the date, §7.68);
  - the **next extension test**: DSCR, debt yield and LTV projected at the
    next maturity against the loan's covenants. 1.1.33: the covenants are
    the loan document's, then the tests switched on in the Debt tab; never
    the loan-sizing limits (§7.68). A loan with no covenant has no test.
- **Maturity ladder:** balance maturing each year on current terms, and if
  fully extended.
- **Rate exposure and caps:** balance and share by rate type, and each cap's
  notional, strike and expiry (soonest first; flagged when it expires before
  the loan matures).
- **Lender concentration:** balance and share by lender, with the HHI (the
  concentration index, §7.32d).
- **Refinance planner:** pick a loan and set rate, maximum LTV, minimum
  DSCR, amortization and an optional minimum debt yield. It shows the
  proceeds each test allows, which test binds, the payoff, the cash out or
  pay-down, and the new DSCR.
- **Excel** of all of the above.
- **Covenant compliance certificates:** choose a quarter end (the last eight)
  and one loan or all. Each certificate tests that quarter's DSCR, debt yield
  and LTV against the loan's covenants. It uses model NOI for that hold year
  and the latest valuation mark at the quarter end, and shows each
  calculation, overall compliance and a signature block. The table shows
  compliance per loan; **Certificates PDF** gives one page per loan, and
  **Certificates Excel** gives one block per loan. Review against the loan
  agreement's definitions before signing.
- **PDF** of the tab: loans, maturity ladder, rate exposure and lenders.
- On **Home**, a covenant breach now, or an extension test that fails
  within 18 months, is in Actions Needed and opens Portfolio Debt.

**How this works (the link under the page's heading, since 1.3.2).** Every loan in the portfolio, when each matures, and where the debt is concentrated.
- The page is built from each asset's Debt inputs and model, and changes nothing. One asset's loan is set on the Debt tab.
- The summary gives total debt, the number of loans, DSCR and LTV weighted by loan balance, the share that is floating (capped loans included) and the loans maturing within 18 months.
- The maturity ladder shows the balance maturing each year on current terms, and if every extension is taken.
- The refinance planner shows the new loan each test allows, which test sets it, the payoff of the current loan, and the cash out or pay-down.
- A covenant compliance certificate tests a quarter's DSCR, debt yield and LTV against the loan's covenants.

### 7.46 Property Management (`lib/propertyMgmt.js`, phase T)

A **Property Management** group sits after Asset Management, with five
tabs. The first, **Rent Delinquency** (1.1.37), covers a whole portfolio and
is described in §7.70. The other four each show the open asset, with editable tables (**+ Add** a row; ✕
removes one). **All assets** gives a read-only whole-fund view by asset.
Each tab has a summary line, a **Coming up (120 days)** list and Excel.
Everything is kept on the asset, so edits save and log like any other.

- **Property Taxes:**
  - **Parcels:** APN, address, assessed value, rate and year.
  - **Tax bills:** parcel, tax year, installment, amount, due and paid
    dates.
  - **Appeals:** filed, hearing, outcome, savings and consultant.
  - The summary gives, for the chosen tax year: billed, paid, unpaid, the
    business plan's tax budget and the difference, assessed value, appeal
    savings and pending appeals.
- **Insurance** has two sections (1.1.29), for the two kinds of insurance:
  - **Property insurance**, which the sponsor buys:
    - **Policies:** coverage, carrier, number, limit, deductible, premium,
      effective and renewal dates, and broker.
    - **Claims log:** date of loss, cause, policy, amount, status and
      recovery.
    - The summary gives total premium, property limit, open claims, and
      claimed vs. recovered.
  - **Tenant insurance** (`lib/tenantInsurance.js`), which each tenant buys
    and must prove. One row per tenant in place today:
    - **The lease requires:** from the lease read in on the Leases tab
      (general liability per occurrence and aggregate, umbrella, auto,
      pollution, workers' compensation, landlord as additional insured,
      waiver of subrogation).
    - **Proof on file:** the tenant's certificate (uploaded under Insurance
      certificates below and linked to its lease), when it **expires**, and
      any **shortfall** against the lease. This is the same check the Risk
      Report runs (§7.32d), now shown tenant by tenant.
    - **Proof requested** and **Proof received** dates and a note, which you
      enter.
    - **Status:** In place, Expires soon (60 days), Below the lease, Proof
      expired, No proof on file, or No lease on file.
    - **A tenant only on the rent roll** has a row marked "No lease
      requirements on file".
    - **Only tenants needing attention** filters the list; **Excel** exports it.
  - **On Home (when signed in):** Actions Needed gets one line per
    asset to **upload the leases** of tenants with none on file, one to
    **get proof of insurance** and one for cover **below the lease**. Each
    certificate's expiry is on Upcoming Events and becomes an action within
    30 days. The actions are grouped by asset because a rent roll can hold
    dozens of tenants; the tab lists each one.
  - A sold asset has no tenant rows.
- **Property Condition:** findings from a PCA, Phase I/II, zoning or
  inspection report. Each has the system, finding, cost, urgency
  (Immediate, within 1 year, 1–5 years, 5+ years), status and Yardi job.
  The summary gives open cost by urgency and the completed cost.
- **Service Contracts:** vendor, service, start and end, annual cost,
  auto-renewal, notice days and Yardi contract. The summary gives annual
  cost and how many auto-renew.
- **On Home**, these go in Actions Needed within 60 days:
  - an unpaid tax bill coming due
  - an appeal hearing
  - a policy renewal
  - a contract's notice deadline (end date less notice days) or end date

  An open **Immediate** repair leads the list. When Actions Needed has more
  than 12 items, **Show all** lists every one.
- **Documents** (signed in): each section takes PDF uploads (tax bills and
  appeal filings, policies and certificates, PCA / Phase I / zoning reports,
  contracts). They're kept in the same store as Library → Documents (filed
  as "Other" with the section in the title; no database change).
- **Add to capital plan** on a Property Condition finding adds it to the
  asset's business plan as a capital project. This makes a new plan
  revision, so the plan keeps its history. The project's budget is the cost
  and its timing follows the urgency. The finding then shows **In the plan
  ✓**. The asset needs a business plan first.
- **PDF** of each tab (summary and every section, for the asset or the whole
  portfolio).
- **Construction (Yardi Construction Manager) and TI spend by unit** (on
  Property Condition):
  - **Upload jobs / invoices** takes the job summary and invoice detail
    exports (CSV or Excel), with columns matched by name. Jobs are matched
    to assets by property name or Yardi code, and to units by unit name.
  - Uploading again updates jobs by job code, so nothing is duplicated, and
    notes are kept.
  - **TI by unit** compares, for each unit, the business plan's TI (TI/SF ×
    SF, or the job budget when the unit isn't in the plan) with what has
    been committed, spent (invoiced) and paid, and what remains. Overruns
    over 5% are flagged amber, and over 20% red. A job not started isn't
    flagged.
  - **Capital jobs** that aren't tied to a unit are listed with budget,
    committed, invoiced, paid and retainage. A job links to a condition
    finding or service contract that carries its job code (Yardi job / Yardi
    contract).
  - The same TI-by-unit table appears under the leasing plan on **Asset
    Business Plan**. **Excel** exports TI by unit and every job with its
    invoices.
  - The **Sample data** menu's **Add construction test data** loads the
    fictional construction files (docs/sample-yardi/construction-*.csv) into
    the sample assets. For example, Airport Flex unit 001 shows amber and
    Ridgeway unit 014 shows red.
  - A Yardi connection would pull these automatically later.

**How this works, Property Management → Property Taxes (the link under the page's heading, since 1.3.2).** Each asset's parcels, tax bills and appeals.
- Parcels hold the assessed value and rate. Tax bills hold each installment's amount, due date and paid date. Appeals hold the hearing, the outcome and the savings.
- The summary is for the tax year chosen at the top: billed, paid, unpaid and appeal savings, and the business plan's tax budget with the difference when there is one.
- Coming up (120 days) lists the unpaid tax bills falling due and the hearings of pending appeals.
- Everything is kept on the asset. All assets shows every asset of the portfolio, read-only.

**How this works, Property Management → Insurance (the link under the page's heading, since 1.3.2).** The owner's insurance on each asset, and each tenant's proof of its own.
- Property insurance: the policies with their limit, deductible, premium and renewal date, and a log of claims.
- The summary counts the policies, the yearly premium, the property limit and the open claims.
- Tenant insurance has one row for each tenant in place today: what the lease requires, the proof on file, when it expires and any shortfall against the lease.
- A tenant's status is In place, Expires soon (within 60 days), Below the lease, Proof expired, No proof on file or No lease on file.
- Coming up (120 days) lists the policy renewals.

**How this works, Property Management → Property Condition (the link under the page's heading, since 1.3.2).** What the building needs: findings from inspections and reports, and what the work has cost.
- Each finding has its system, cost, urgency (Immediate, within 1 year, 1 to 5 years, 5+ years) and status.
- The summary counts the open findings, their cost and the cost of completed work.
- Add to capital plan adds a finding to the asset's business plan as a capital project, in a new plan revision. The asset needs a business plan first.
- TI by unit sets each unit's planned tenant improvement cost against what has been committed, invoiced and paid. An overrun over 5% is amber and over 20% is red.
- An open finding marked Immediate shows in the Coming up list.

**How this works, Property Management → Service Contracts (the link under the page's heading, since 1.3.2).** Each asset's service contracts, what they cost and when they end.
- Each contract has its vendor, service, start and end dates, annual cost, whether it renews by itself, and the days of notice needed.
- The summary counts the contracts, their yearly cost and how many renew by themselves.
- Coming up (120 days) lists each contract's notice deadline, or its end date when no notice is needed.
- Everything is kept on the asset. All assets shows every asset of the portfolio, read-only.

### 7.47 Market Data (`lib/market.js`, phase U)

**Market Data** is a tab of the **Library** (since 1.2.14: you, 12/1: "we
may want to move the market data tab into the library as more than
acquisitions will use it"; it sat in Acquisitions from 1.2.0 and in its own
Market area before that). It's kept with the firm's sales-comps settings, so
it saves and logs with the firm.

- **Submarkets:** **+ Submarket** adds one (name, metro, property type), or
  an upload creates them by name.
- **Quarterly statistics** for the chosen submarket:
  - inventory, vacancy, availability and net absorption
  - asking rent, overall and small-bay
  - deliveries and under construction
  - sales volume and market cap rate

  Each figure keeps its source and date; a figure edited by hand is marked
  "(edited)". **+ Quarter** adds a quarter by hand.
- **Upload Excel (CoStar / broker)**, **Upload CSV** (user, 11/24) and **CSV
  template** (a blank comma-separated file with every column the upload
  recognizes and one fictional example row): columns are matched by
  name, shown before importing, and remembered. Quarters can be written as
  "2026 Q3", "Q3 2026", "3Q26" or a date. The same submarket and quarter
  updates in place. A file without a submarket column goes to the chosen
  submarket. A fictional example is in `docs/sample-market`.
- **Summary tiles** with trend lines: latest vacancy and its change over
  four quarters, asking rent and small-bay rent with growth per year, the
  cap rate and its change in basis points, and net absorption over the last
  four quarters.
- **Assets and their market:** tag each asset to its submarket. Its model
  market rent, rent growth, vacancy and exit cap then show next to the
  market's: small-bay (else overall) asking rent and its trend, vacancy,
  and the market cap rate.
- **Excel** of every quarter and a summary per submarket.
- **PDF** market summary: each submarket's latest figures and trends, its
  quarterly statistics, and the assets tagged to it against the market.
- **Return Stress Testing in standard deviations** (`lib/stressSigma.js`): each
  shock is labelled in σ, its size divided by that factor's volatility (one
  standard deviation of a one-year move). For example, +120 bp on rates is
  1.0σ at the default 120 bp.
  - Since 1.2.13 each volatility comes from the best history there is
    (§7.85): the asset's submarket, then its metro, then a national public
    series, then a default, blended by years of data. Interest rates are
    measured from the New York Fed's history (150 bp on the 12/1/2026
    snapshot; the default was 120 bp); construction from the warehouse
    construction cost index (6.5%; was 8%); opex from five operating cost
    indexes (1.9%; was 5%); rent growth, below your own history, from a
    national industrial rent index (4.0 points; was 2.0). Vacancy and cap
    rates have no public series, so they rest on your uploads and the
    defaults (1.5 points and 0.50 points).
  - A history that barely moves is not measured from (1.2.12): if its
    standard deviation comes out under a tenth of the default it is set
    aside, and the table says "the Market Data history is too flat to
    measure from". The sample submarkets climb in a straight line, which
    gave a standard deviation of almost nothing and absurd odds.
  - The table shows each volatility and its source; an edited value says
    "edited".
  - **All shocks together** gives the whole stress as one σ figure, taking
    into account how the factors tend to move together.
  - **Run simulation (2,000 years)** draws correlated one-year shocks and
    runs the asset model for each. It shows the spread of IRRs (5th
    percentile, median, 95th) and where the stressed case falls, worded as
    "this outcome or worse ≈ 1 year in N". The bars as bad as the stressed
    case or worse are red.
- **Odds, and the word for them (1.2.12; user, 12/1).** You asked for a
  probability on a stress: "Anything within one standard deviation of the
  mean should have a probability assessment of Plausible; greater than 1 STD
  but less than 2 STD Unlikely, and greater than two Highly Unlikely", and
  then for the computed probability itself, with the word beside it.
  - **Each factor** that is moved shows, under its slider, its standard
    deviations, the odds of a move that large or larger in one year, and the
    word. The odds are the bell curve's own: 1 standard deviation or more is
    about 1 year in 6, 2 or more about 1 year in 44, 3 or more about 1 year
    in 740. Odds are written as whole years, and to two figures past a
    hundred, because the inputs are estimates. A factor left at zero says
    "Not moved".
  - **The whole stress** has two answers, in two boxes under "How unusual
    is this stress?":
    - **A return this bad or worse, by any mix of moves.** The share of the
      2,000 simulated years whose IRR is as bad as the stressed case or
      worse. This is the headline, because several different mixes of moves
      can do the same damage. The simulation runs by itself half a second
      after a factor, a standard deviation or the asset changes (the button
      is still there), and its result is shown only for the stress it was
      run for.
    - **These moves all together, each this large or larger.** One move:
      its own odds, exactly. Several: counted over 100,000 simulated years
      with the factors moving together as the correlations say, so two
      moves that tend to come together are likelier than their two odds
      multiplied. This figure is usually much rarer than the first: the
      exact stress is unusual even when its damage is not.
  - **The word for a whole stress** uses your bands as odds: as often as a
    1 standard deviation move (about 1 year in 6) or more is Plausible, down
    to a 2 standard deviation move (about 1 year in 44) is Unlikely, rarer
    is Highly unlikely.
  - **Direction.** Odds are for the direction that hurts. The sliders only
    move that way.
  - **A guide, not a forecast.** The odds assume moves follow a bell curve
    and are only as good as the standard deviations behind them (the table
    says where each comes from). Property markets have bad years more often
    than a bell curve says, so "highly unlikely" does not mean "cannot
    happen". Measured standard deviations, odds counted from history and
    replays of past periods are the release that follows (§13).
  - Checked in `tests/node/stress1212.test.cjs` (42 checks, including the vacancy fix, the flat-history rule and the How this works note) and
    `tests/e2e/stress1212.e2e.cjs` (21 in the browser, including a phone).
- Still to come: showing the market next to the asset on Valuation and the
  business plan.

**How this works (the link under the page's heading, since 1.3.2).** Submarket statistics by quarter, each with its source and date.
- Upload market data reads a spreadsheet and Upload CSV a comma-separated file, one row per submarket and quarter. The same submarket and quarter is updated in place.
- Each figure keeps its source and date. A figure changed by hand is marked (edited).
- The answer at the top counts the submarkets held and how many assets are tagged to one.
- The five figures are the chosen submarket's latest vacancy, asking rent, small-bay rent, cap rate and net absorption, with their trends.
- Tag each asset to its submarket to see its model's market rent, rent growth, vacancy and exit cap rate next to the market's.

### 7.33 Fund plan vs. actual (`lib/fundPlan.js`, phase K)

**Plan vs. actual**, a section of **Portfolio Summary** (its own Fund Plan
tab until 11/24), tracks the fund against its own plan.

- **Freeze the original plan** saves the fund model as it stands (usually
  the final close model) with who froze it, when and an optional note. It is
  a copy of the numbers, so later edits to deals never change it. **Save a
  re-forecast** adds v2, v3…; the original stays, and the version picker
  compares against any of them. Plans are saved on the fund's record.
- **What a plan holds** (the fund model, ignoring capital activity, so plans
  and re-forecasts compare like for like): LP capital called and
  distributed by quarter, equity deployed and assets bought by quarter, fund
  NOI by year (each hold year's NOI in the year it starts), LP cash yield by
  year (operating distributions ÷ LP capital called by year end; sale
  proceeds excluded), gross IRR and multiple, net LP IRR and multiple, LP
  and GP distributions, GP promote (the carry the waterfall pays the GP;
  since 1.1.31 the same figure GP Economics shows) and a summary per asset.
- **Since inception** (through the last completed quarter): plan vs. actual
  LP capital called, equity deployed, assets acquired, LP distributions and
  DPI; LP NAV and interim TVPI (actual only: the plan has no NAV). Actuals
  are the Valuation tab's LP figures, which use capital activity when it
  has been entered and the model to date otherwise.
- **Projected (life of fund):** plan vs. today's forecast (the fund model
  now) vs. **targets** you enter (net LP IRR, net LP multiple, gross IRR);
  a forecast below its target turns red.
- **Chart:** cumulative LP capital called and distributed: plan (dashed),
  actual and forecast. **By quarter** opens the quarter-by-quarter table.
- **Attribution:** the change in projected net profit (forecast − plan) by
  asset (assets not in the plan or dropped are marked) and by cause:
  deployment (assets added or dropped), pricing (purchase price vs. plan),
  operations, financing and exits (the rest of the plan assets' change), and
  fees, fund expenses and the sub line (the change in net profit the assets'
  gross profit doesn't explain). The causes add up to the total; the split
  is an estimate.
- **Excel** and a **PDF report** (landscape, two pages) for LP updates.

On **Sell/Hold Analysis → Whole fund**, the fund table adds net LP TVPI, LP
DPI by the end of the fund's term (before extensions: how much cash LPs get
back within the term) and GP promote. **All assets** applies one hold change
to every held asset: "Change each hold by" ± years, or "Hold every asset to
year" n; +0 puts every asset back on its base plan. Holds that would run past
the final extended term (or end before the decision date) are adjusted to
the nearest allowed year, with a note naming them; a sale after the fund's
term is flagged as needing the extensions.

### 7.34 Distribution Analysis (`lib/distributions.js`, phase X)

The **Distribution Analysis** tab (Portfolio Management, after Portfolio Return)
works out how much the fund can distribute for a quarter (default: the last
completed quarter) and how it splits.

**Asset cash.** One row per asset held at the quarter end (assets bought
later or sold earlier are listed as not included):
- **Cash at quarter end:** **Upload Yardi cash** reads a cash or bank
  balance report (CSV or Excel: a property code or name column and a
  balance column; amounts in parentheses are negative; total rows are
  skipped). Properties match by Yardi code or name and the match is
  remembered. The report's as-of date picks the quarter. Or type a balance.
- With no balance, the asset uses the model's **projected** operating cash
  for the quarter, marked **projected, no balance entered**; the total shows
  how much of the cash is actual and how much projected.
- Less **lender reserves** and **committed TI / capex** not yet paid
  (entered), and a **working-capital minimum** of 3 months of the asset's
  projected operating expenses (the model's hold year containing the
  quarter). An asset never adds less than $0.

**Fund cash and sub line.** Fund cash (entered, else the model's projected
fund cash) less a minimum of 6 months of projected fund expenses
(management fee and sub line costs for the next two quarters). The **sub
line term sheet** rule: no repayment, repay the balance outstanding first
(clean-down), or repay a fixed amount first.

**Distributable cash** = assets + fund cash available − sub line repayment.

**The distribution:** a % of distributable cash or an amount (capped at
distributable). It splits LP / GP by the fund's waterfall and income
treatment (the LPA terms), run on the fund's history before the quarter.
Under "income pays pref, then returns capital", cash beyond the pref and
the capital outstanding waits for the next sale and shows as **held by the
waterfall**; before LPs have funded any capital (purchases on the sub line)
all of it is held, and the tab suggests repaying the sub line. What isn't
distributed stays in reserve.

**Yield:** the LP distribution × 4 ÷ LP contributed capital, and ÷ LP NAV
(the Valuation tab's figures at the quarter).

**History:** the 4 quarters before, from distributions recorded in capital
activity, each with its yield, the trailing 12 months, and the proposed
quarter.

**Proposals:** **Save proposal** keeps the amount and split (with who and
when). **Record as paid** (with the paid date) adds a **Distribution paid**
entry to the fund's capital activity and marks the proposal paid. It feeds
the history; it doesn't change the fund model, and it doesn't switch the
fund to actual capital calls. There is no approval step yet (phase V).

**Excel** and **PDF** export the quarter. Everything entered (balances,
fund cash, the sub line rule, Yardi code matches, proposals) is saved on the
fund's record.

### 7.48 Research: Comps and Third-Party (`lib/research.js`, 11/24)

**Acquisitions → Comps** (the tab was named Research for part of 11/24) has
two sections, switched at the top right:
**Acquisition Comps** (called Sales Comps before 1.1.16) and Third-Party.
These comps are the asset's acquisition set; a sale's own comps are kept on
the sale (§7.65).
Everything in it is saved on the asset (the Asset dropdown picks which), so
it follows the asset into whichever fund it sits in, and every change is in
the change log.

**Comps** is the sales comps tool that used to be the Sales Comps tab
(§7.14), now per asset. Before 11/24 the firm had one comps list for every
asset. An asset with no comps of its own opens with that firm list as a
starting point, under an amber note; the first change (import, add, clear,
a filter, the spread) saves a copy to the asset, and from then on the asset
uses its own. The firm list itself doesn't change, and the firm-wide market
data (§7.47) never copies onto an asset.

**Third-Party** lists the research the team relied on for the asset:

| Field | What to enter |
|---|---|
| Type | Market report · Appraisal · Broker opinion of value · Rent survey · Environmental (Phase I / II) · Property condition report · Tenant credit report · Zoning / entitlement report · Other |
| Title, provider, report date | e.g. "Q3 industrial market report", the broker or appraiser, the report's date. With a PDF and no title, the file name is used |
| Link | Optional; only http:// and https:// links are accepted |
| PDF | Optional (signed in). Stored with the asset's documents, filed as Other with the title "[research:…] file name", so it is also in Library → Documents |
| Assumptions it supports | Market rent · Rent growth · Vacancy / downtime · Exit cap rate · Purchase price / value · Capital / repairs · Tenant credit · Other |
| Key figures, summary | The numbers taken from the report and how they were used |

The cards above the list count the reports (PDFs and links) and show which
assumptions have support and which have **no research yet**. **This asset /
All assets in view** switches to every asset in the "Portfolio Picker" scope.
**Edit** and **Remove** are on each row (removing an item leaves its PDF in
Library → Documents). **Excel** and **PDF** export the list shown.

**How this works (the link under the page's heading, since 1.3.2).** The sales comps and outside research behind an asset's underwriting.
- Everything here is saved with the asset. Acquisition Comps holds its sales comps; Third-Party holds the reports the underwriting relied on.
- Import Excel / CSV brings in a file of sales and matches its columns by name. Add comp adds one by hand.
- Adjusted $/SF = the comp's $/SF, moved from its sale date to your acquisition date at the market growth rate, then changed by the comp's own adjustment.
- The statistics are the median, mean, lowest and highest of the comps that are included and pass the filters.
- Value at comps $/SF = the median adjusted $/SF × your square feet. Value at comps cap = your year 1 NOI ÷ the median cap rate.
- Set exit cap to comps median + a spread (25 basis points to start) shows the exit cap rate the comps support. Apply to deal writes it to the deal.

### 7.49 GP Economics (`lib/gpEconomics.js`, phase W)

> **Since 11/24 (later):** Finance has two tabs, **GP Economics** (the GP side: return on invested capital and promote share, split by GP party) and **Operator Economics** (the operator: fees, promote share, Revenue Yield), driven by each portfolio's **Parties and economics** setup. See §7.55; the figures below (fee income, capital gains, Revenue Yield) are now shown on whichever tab owns them.

**Finance → GP Economics** (its own Finance area since 11/24) shows
what the firm makes, for the funds in the "Portfolio Picker" scope, projected over
each fund's life. Where a fund has actual capital activity, the same mix of
actuals and model as Portfolio Return is used. It is internal: a banner says so,
and the PDF is marked on every page.

| Part | What it is |
|---|---|
| **Fee income** | Fees for services: the **asset management fee**, which is the fund's management fee (one fund-level fee, charged quarterly by the fund expense engine; there is no separate per-asset AM fee), **property management** and **construction management** fees from each asset's cash flow, and **acquisition and disposition fees** (§7.52). Counted in the year earned |
| **Promote** (capital gain) | The carry the fund waterfall pays the GP beyond its capital's pro-rata share (since 1.1.31 one figure on every screen: Portfolio Plan, Sell/Hold and GP Economics); an SMA's incentive fee. A capital gain, never fee income (user, 11/24). **Realized** = what the waterfall has paid on or before today |
| **Co-invest profit** (capital gain) | The GP's return on its own capital at its pro-rata share: GP profit − promote. Capital appreciation, not income: counted only when an asset is sold (user, 11/24). The By portfolio view shows GP equity, distributions, ROE, IRR and multiple |
| **Total GP economics** | Fee income + capital gains (promote + co-invest profit), with each part's share (the cards and the colored bar) |
| **Revenue Yield** | Fee income over the portfolio's life ÷ committed capital (see below) |

The cards are headed **Consolidated** (the portfolios in scope; user, 11/24).

**Fee income vs. capital gains (user, 11/24).** Fee income and capital gains
are kept apart everywhere on the page. **By year** shows the fee income
columns (asset management, property management, construction management,
acquisition / disposition fees, Fee income), then **Capital gains (on sale)**
beside them: promote and co-invest profit in the year each asset is sold
(the portfolio's totals allocated by each asset's share of gross profit, as
in By asset), their subtotal, and the year's total. The Consolidated chart
shows fee income by year and portfolio type.

**Revenue Yield (user, 11/24).** GP fees (asset management, property and
construction management, acquisition and disposition fees; never promote or
co-invest profit) over the portfolio's life ÷ committed capital.
- **Committed capital:** the portfolio's **Total commitments**, measured
  against **LP + GP** commitments (the default) or **LP only**, as the LPA,
  JVA or SMA says what fees are charged on ("Fees charged on", read in by
  Claude and applied like other terms) or as set under **Revenue Yield
  basis** on the portfolio's terms (your choice overrides the document). The
  By portfolio view shows the basis and where it came from (from the LPA /
  JVA / SMA, set by user, default).
- **No commitments entered:** the portfolio's total equity (LP + GP, or LP
  only) is used instead, marked with an asterisk.
- **Per year:** Revenue Yield ÷ the life in years (first acquisition to the
  last projected sale). **To date:** fees earned through today (management
  fees charged, PM and CM fees for the part of each hold year passed,
  acquisition and disposition fees once paid) ÷ committed capital.
- **Shown:** the fifth card; Committed capital, Revenue Yield, Per year and
  To date columns in Consolidated (combined rows: total fees ÷ total
  committed) and By portfolio; rows in the Excel and PDF.

**Views:** **By year** (each calendar year, with life-of-fund totals), **By
fund** (with the fund type tag) and **By asset**. The waterfall runs on the
whole fund, so an asset's promote is the fund's promote **allocated by its
share of gross profit**; the asset's own fees are its PM and CM fees.
**Fund type** limits the page to Funds, Separate Accounts or Joint Ventures.
There is no discount rate or present value on this page (removed at the
user's request, 11/24). **Excel** and **PDF** export
everything on the page.

### 7.50 Benchmarking (`lib/benchmarks.js`, phase Y)

**Portfolio Management → Benchmarking** compares a fund (pick it at the
top when there are several) and its assets with outside benchmarks.
Benchmark data is **licensed**, so the app never fetches it. Owners and
editors upload the exports from the firm's own subscriptions with **Upload
benchmark**. Each upload keeps its source note, file, who and when. The
figures are internal by default: check each license before using them in an
LP report. Uploads are saved with the firm's settings, and the change log
records one summary line per benchmark (rows, file and source).

| Kind | Benchmarks | The file |
|---|---|---|
| Quarterly index | NCREIF NPI, NPI Industrial, ODCE | Quarter, Total (or Income + Appreciation), optional Income and Appreciation, in % or decimals |
| Vintage quartiles | Preqin, Cambridge Associates | Vintage, Strategy, and for IRR / TVPI / DPI the top (upper) quartile, median and bottom (lower) quartile, either as columns ("Net IRR Median"…) or with a Metric column |
| Monthly returns | FTSE Nareit Industrial (main), EastGroup, Rexford, Terreno, STAG (the small-bay peer basket), FTSE Nareit All Equity REITs, S&P 500 | Date, then one column per series, named after it (matched automatically) |

The columns found are shown before **Import**. Uploading the same benchmark
again replaces it. Fictional sample files to try the tab are in
`docs/sample-benchmarks/`.

**Time-weighted return vs. NCREIF.** The app adds the fund's and each
asset's **unlevered quarterly time-weighted return**, NCREIF style, from the
quarterly values (Valuation tab), NOI and capital spent:
income = NOI ÷ (value at start + ½ capex − ⅓ NOI); appreciation = (value at
end − value at start − capex) over the same base. The acquisition quarter
(held at cost) starts each asset's series. The fund adds up its assets each
quarter. Quarters are chain-linked: since inception and trailing 1, 3 and 5
years, annualized over a year, each next to NPI, NPI Industrial and ODCE for
the same quarters, with the spread. A period without enough history says so.
The chart shows the growth of 100 for the fund and the indexes. **Assets vs.
NCREIF** compares each asset since its first quarter with NPI Industrial (or
NPI).

**Net returns vs. vintage peers.** The fund's net LP IRR, TVPI and DPI at the
last quarter end (as on the quarterly report), against the uploaded
quartiles for its **vintage**: the year of its first acquisition. Each shows
its quartile, top to bottom. **Strategy** picks which row to compare with
when a source lists several (a source with one strategy uses it).

**Public market equivalent.** The fund's dated LP cash flows invested in a
listed index instead:
- **KS-PME** (Kaplan-Schoar): (distributions + NAV) ÷ contributions, each
  grown by the index to the quarter end. Above 1.00 the fund beat the index.
- The fund's **net LP IRR** vs. the **index-equivalent IRR**: the same cash
  flows with the index's ending value in place of the NAV.

These are shown since inception, and over the trailing 1, 3 and 5 years,
starting from the LP NAV at the window's start. The peer basket is the equal
weight of the four REITs each month. Listed REITs carry less leverage (about
25–35%) than a value-add fund (about 60%), so part of any gap is leverage.

**Excel** and **PDF** (internal, licensed data) export every table with its
sources.

**In the Performance Report (11/24; the quarterly report until 1.2.9).** Reports → Performance Report has a
**Benchmarks** section as of the report's quarter end, from whatever is
loaded here (`reportBenchmarks`):
- the fund's time-weighted return against each NCREIF index loaded, since
  inception and over 1 and 3 years (annualized; under a year cumulative);
- the vintage-year quartile of the net LP IRR, TVPI and DPI for each of
  Preqin and Cambridge (n/m while net returns aren't meaningful);
- the since-inception PME (KS-PME and the IRR spread) for each REIT series;
- each benchmark's source note.

It is always in the report (Internal only since 1.1.8, so there is no
shareable switch any more). The PDF gets a Benchmarks page
with a method note and the sources, and the Excel a Benchmarks block.
Issuing a report freezes the benchmark figures with it. With nothing loaded,
the report says where to upload them.

**How this works (the link under the page's heading, since 1.3.2).** The portfolio and its assets against outside benchmarks.
- Benchmark data is licensed, so Baywise never fetches it. Upload benchmark takes the files from your firm's own subscriptions.
- Time-weighted return: each quarter's income and change in value, before debt, from the Valuation marks, NOI and capital spent. The quarters are linked together and set beside the NCREIF indexes for the same quarters.
- Net returns vs. vintage peers: the investors' net IRR, TVPI and DPI at the last quarter end against the uploaded quartiles for the portfolio's vintage, the year of its first purchase.
- Public market equivalent: the investors' dated cash flows as if invested in a listed index instead. Above 1.00 the portfolio beat the index.
- Export Excel and Export PDF give every table with its sources.

### 7.51 Acquisition Documents (`lib/acquisitionDocs.js`, 11/24)

**Acquisitions → Acquisition Documents** holds every document from buying an
asset, for Underwriter deals, pipeline deals (their OM) and owned assets,
in the same store as Library → Documents (each file kept once; Claude reads
the OM, rent roll, T-12, LOI, PSA, IC memo, closing statement and estoppels
in there). Upload: choose the deal or asset and the document, then the PDF.

| Stage | Documents |
|---|---|
| Screening | Offering memo · Rent roll · T-12 operating statement · Current leases · Broker listing agreement · Broker underwriting / model · Site and floor plans |
| Under LOI or contract | Letter of intent · PSA and amendments · Title commitment and survey · Phase I environmental report · Property condition report · Zoning report · Lender appraisal · Tenant estoppel · SNDA |
| Approval | Final IC memo · IC presentation |
| Financing | Loan term sheet / commitment · Loan agreement and rate cap confirmation (read-only here: uploaded on Debt) |
| Closing | Closing statement (acquisition) · Deed and title policy · Insurance certificate (read-only here: uploaded on Insurance) |

The list shows each document's deal or asset (and fund), status
(Underwriter, Pipeline, Under contract, Owned), stage, file, whether it has been
read in, and who uploaded it and when; filter by deal, stage and document.
Choosing a deal shows its **checklist**: every document by stage, ✓ when it's
in, ○ when it's missing.

**Documents filed on other tabs (1.1.23).** A property condition report, a
Phase I report or a survey filed on Asset Summary, and an SNDA filed on Debt,
are the documents this checklist calls Property condition report, Phase I
environmental report, Title commitment and survey, and SNDA. They show in the
list here marked read-only with the tab they are filed on, and tick the
checklist, so the same report is not uploaded twice.

**Database:** the new types need `supabase/acquisition_doc_types.sql` (run
once by the project owner in the Supabase SQL Editor; it keeps every earlier
type). Until then an upload of a new type is filed as Other with
"[acq] <document>:" in its title, so nothing is blocked, and it still lists
under its real type here.

**How this works (the link under the page's heading, since 1.3.2).** Every document from buying an asset, by deal stage.
- It is the same store as Library, Documents: each file is kept once and shows in both places.
- To upload, choose the deal or asset and the document, then press Upload document and pick the PDF.
- Choose a deal in the Deal filter to see its checklist: every document by stage, ticked when it is in and an open circle when it is missing.
- Loan and rate cap documents and insurance certificates are read-only here. They are uploaded on Debt and on Insurance.
- The page ends with the purchase IC memos. Open goes to the memo on its deal.

### 7.52 Portfolios: funds, joint ventures and separate accounts (11/24)

A **portfolio** is a fund, a joint venture (**JV**) or a separate account
(**SMA**); some, mainly separate accounts, hold a single asset. Each is set
up in Functions → Setup & Maintenance → **New Portfolio Setup**, edited in
**Edit Portfolio…**, and chosen in **Portfolio Picker** (formerly Portfolio Picker).

**New Portfolio Setup and Edit Portfolio (1.1.29, `lib/portfolioSetup.js`).**
Until 1.1.29 a joint venture or separate account was set up in the fund's
form, with a Type drop-down and a few extra fields. Now each type has its
own setup:
- **The type comes first and is then fixed.** New Portfolio Setup opens on
  three choices: Fund, Joint Venture, Separate Account. Edit Portfolio opens
  the same steps already filled in, with no type choice.
- **Five steps and a review page.** You can move between steps in any order.
  1. **Document:** the name, the portfolio manager, and the agreement (LPA /
     PPM, JVA, or SMA / IMA). Claude reads it and each term it finds is
     listed to **Use** one by one.
  2. **Investor** (a joint venture or separate account): the capital partner
     or the client, the investor type (pension fund, insurance company,
     endowment or foundation, family office, sovereign wealth fund, fund of
     funds, other), the entities, a contact and notes. A separate account
     also records its **authority**: discretionary, or the client approves
     each deal. That is recorded only; the approval step itself comes with
     Workflow (version 1.2). A fund's second step is **Parties**: a fund's
     investors are kept in your CRM, not in Baywise. Every type has the
     sponsor and GP parties here (§7.55).
  3. **Capital and fees:** a fund's commitments and GP commitment; a joint
     venture's total equity and the ownership split (partner / sponsor); a
     separate account's allocation, with sponsor co-investment off unless
     switched on. Then the fees, who is paid each, and the subscription line
     (off for a new joint venture or separate account unless switched on).
  4. **Returns:** the **target return** (IRR, equity multiple and cash yield,
     net to the investors), then the preferred return and promote tiers in
     that type's words, or a separate account's incentive fee, which
     replaces the tiers.
  5. **Restrictions and dates:** each restriction from the agreement with
     its clause, or added by hand. The ones Baywise can measure (leverage,
     concentration, hold) show actual against limit on Portfolio Limits
     (§7.32c); the rest (consent rights, exclusivity, permitted property
     types) are **listed for reference**. Then the **term of the
     agreement**: its date, the years, the end date Baywise works out, and
     the extensions; a joint venture's outside sale date and the date the
     buy-sell opens; a separate account's termination notice.
  - **Review:** every term by step, marked From the agreement, Entered or
    Not set. A new portfolio is created from this page; nothing is saved
    before that. An edit can be saved from any step.
- **The target return is one set of targets.** It is the same set the
  portfolio plan on Portfolio Summary tracks beside the plan and the
  current projection (§7.33), now with a cash yield target (the average
  year's operating distributions ÷ capital called).
- **Where it shows.** Portfolio Summary has a new box for a joint venture or
  separate account: the investor, the target return, the term and dates and
  the number of restrictions. A joint venture's outside sale date and
  buy-sell date are in Home's Upcoming Events, with the term dates
  every portfolio already has.
- **What the agreements now read in:** the target return (every type); the
  investor type, agreement date, outside sale date and buy-sell date (JVA);
  the investor type, authority, agreement date and termination notice
  (SMA). An agreement can list several restrictions of the same kind; each
  is kept.
- **No figure changes.** These terms are recorded and shown. Every type
  still runs the same return model.
- **Not in 1.1.29:** a separate account's asset management fee charged on
  value (the fee basis is still commitments or invested capital). It would
  change the fee calculation, so it is left for you to decide.

**Governing documents, read in by Claude:** a fund's **LPA / PPM**, a JV's
**joint venture agreement (JVA)**, an SMA's **separate account / investment
management agreement (SMA / IMA)**. Upload it from the edit dialog or
Library → Documents (the document types offered follow the portfolio's
type), review it with Claude, then use its terms one by one, each with its
clause. The JVA and SMA types need `supabase/portfolio_doc_types.sql` (run
once by the project owner); until then they are filed as Other with
"[jva] " / "[sma] " leading the title and still read in as their real type.

**Terms by type:**
- **All:** commitments, sponsor (GP) co-invest, asset management fee and
  basis, **acquisition fee** (% of purchase price, paid when an asset is
  bought) and **disposition fee** (% of sale price, paid when it is sold),
  preferred return and promote tiers, term and extensions.
- **JV:** the **JV partner**; the partner's promote is the waterfall.
- **SMA:** the **client**; an **incentive fee** (% of profit above an IRR
  **hurdle**) replaces the preferred return, catch-up and promote tiers: the
  client gets everything up to the hurdle, then the sponsor takes the
  incentive fee share of the profit above it (`incentiveWaterfall`).

**Fees in investor returns:** the acquisition fee is funded with the
purchase (a larger capital call) and the disposition fee comes out of the
sale proceeds, so Portfolio Return, the Valuation NAV and the reports show
returns net of both; GP Economics counts them as fee revenue in the year
paid.

**Consolidated GP Economics** (Finance → GP Economics → Consolidated, the
default view): subtotals for Funds, Joint Ventures and Separate Accounts and
all portfolios (portfolios, assets, fee revenue and of it acquisition /
disposition fees, promote or incentive fee, co-invest profit, total GP
income and share), and total GP income by year stacked by type. By year, By
portfolio and By asset as before; Excel adds the consolidated block.

**Reports:** a **Portfolio** dropdown (Funds, Joint Ventures, Separate
Accounts) chooses what is reported on, then **Report on** the whole
portfolio or one asset.

**Underwriter** (11/24): its picker is **Pipeline Deal** and lists only
pipeline deals, never owned assets. Since 1.1.6 it reads the Pipeline
directly (§7.61).

**Sample data (test) → Add sample pipeline deals** (owners): three fictional deals
(under contract, LOI and screening) in Acquisitions → Pipeline, their
contract dates set from the day they are added so they show on
Home; added once.

### 7.53 Document Library (`lib/docLibrary.js`, 11/24)

**Library → Documents** lists every document in the firm: what's stored on
the documents table (whichever tab it was uploaded from: Acquisition and
Disposition Documents, Active Leasing, Comps research, Property Management
sections, Portfolio Summary legal documents, the Debt tab) and every lease
from Leases. Photos aren't documents and aren't listed.
- **Attached to:** each document is attached to a **portfolio** (LPA, PPM,
  JVA, SMA and Portfolio Summary legal documents) or an **asset** (all other
  types), shown as a badge with the portfolio or asset name. The type decides
  which; an asset's portfolio is its fund, JV or SMA, and pipeline deals not
  yet in one are grouped as "Not yet in a portfolio".
- **Grouped by portfolio** by default (A–Z, then not-yet-in-a-portfolio),
  newest first in each group; **Group by** also offers asset, workflow or
  none.
- **Filters:** Portfolio (starts on the header's Portfolio Picker), Asset,
  Attached to (portfolio or asset only), Workflow, Type and Search (name,
  type, asset, portfolio and file names). The counts (documents,
  portfolio-level, asset-level, leases, awaiting review) filter when clicked.
- **Columns:** Document (name and files), Type, Attached to, Uploaded (date
  and who), Status (Uploaded, Abstracted – review, Applied), Open, and last
  **Filed from** (named "Workflow tab" until 1.2.23), which opens the page
  the document came from and is used on (with the asset selected). An offer
  letter opens Dispositions → Offers.
- **Open** shows the document's card under its row (review with Claude,
  view abstract, apply, check, delete, as in §7.28); several can be open. A
  lease opens its files with a link to Leases to abstract and apply.
- **Upload document:** choose the type; a portfolio type asks for the
  portfolio, an asset type for the portfolio and the asset (defaults to the
  asset you're on). The form says what it's attached to and which tab it
  also appears in. Leases are still uploaded on Leases.
- With one asset selected and an IC approval on it, the IC variance table
  and conditions show above the list.

**Documents panels in workflow tabs** (collapsed until opened): **Portfolio
Debt** (loan agreements, rate cap confirmations and loan term sheets for the
portfolio's assets), **Valuation** (appraisals), **Leases** (estoppels, CAM
reconciliations and billing for the asset), **Insurance** (insurance
certificates), **Portfolio Summary** (LPA, PPM, JVA, SMA) and **Asset
Summary** (every document of the portfolio's assets). Each lists its
documents (Open shows the first file), uploads its own types (owners and
editors) and links to the library.

**How this works (the link under the page's heading, since 1.3.2).** Every document and lease in your firm's data, in one list.
- A document shows here whichever page it was uploaded from, and each file is kept once. Photos are not listed.
- Each document is attached to a portfolio or an asset by its type.
- The answer at the top counts the documents and how many await review. Pressing a count filters the list.
- Open shows a document's card under its row: review it, view its abstract and apply its values field by field.
- Filed from, the last column, opens the page the document came from.
- Upload document asks for the type and where it belongs. Leases are uploaded on Current Leases.

### 7.54 Mock comps for the sample assets (`lib/sampleComps.js`, 11/24)

Each of the nine Model Fund I assets loads with **six fictional sales
comps** (Acquisitions → Comps, the asset's own list) and **six fictional
rent comps** (Asset Management → Active Leasing):
- **Sales comps:** in the asset's city and state, light industrial, sized
  60–150% of the asset, priced within ±12% of its purchase price per SF,
  cap rates within ±0.45 points of its entry cap, sold over the last 24
  months, with year built, clear height, occupancy and made-up buyers and
  sellers. Marked as examples and "(fictional)" in the name.
- **Rent comps:** in the asset's city, 1,800–9,000 SF, rents within about
  ±9% of the asset's market rent, signed over the last 18 months, NNN,
  36–84 month terms with free rent and TI; source "Sample (fictional)".
- Generated from the asset's name, so the same asset always gets the same
  comps; dates count back from the day they're added.
- **Sample data (test) → Add sample comps** (owners) adds them to sample assets
  that have none; an asset with comps of its own, and every non-sample
  asset, is left alone.

### 7.55 GP Economics and Operator Economics; portfolio parties (`lib/gpEconomics.js`, 11/24)

> **Since 1.2.2 (user, 11/30):** the tab is **Operator Economics** (it was Sponsor Economics) and the app says **operator** wherever it said sponsor; where this section says "sponsor", read "operator" (the saved field names are unchanged). The tab is **fee revenue only**: it opens on **By portfolio**, one row a portfolio with each fee in its own column (asset management, property management, construction management, acquisition / disposition) and then **Total fees**, and a last row, **All portfolios**, that totals each fee. The promote share card, the "Total sponsor economics" card and the promote columns are gone from this tab; the operator's side of the promote is on **Total Economics** (§7.63), which is unchanged apart from its name. The summary cards (fee revenue, outsourced fees, Revenue Yield) sit under the table. The Excel and PDF exports follow the screen. Checked in `tests/node/calendar122.test.cjs` (each row's four fees add up to its total; the last row to the firm's fee total) and `tests/e2e/calendar122.e2e.cjs`.

> **Since 1.1.10 (user, 11/26):** the firm and the sponsor are the same entity. The sponsor is always this firm: the "external operator" choice is gone, and older terms that named one read as this firm. There is no separate sponsor co-invest: the sponsor's capital is its share of the GP capital commitment, and an older sponsor co-invest % is ignored. The GP earns no fees, only its share of the promote, so each fee goes to the sponsor or, for property or construction management, a third party; an older fee "paid to the GP" reads as the sponsor's. An outside GP party is picked from Finance → GP Partners, and its shares come from its agreements (§7.64). Operator Economics' "outside sponsor" toggle and GP Economics' "Fees paid to the GP" columns are gone.

In CRE the **GP** (capital partner) and the **sponsor / operator** are
sometimes different companies. The GP makes money on its invested capital and
its share of the promote; the sponsor manages the assets and earns fees (and
its own share of the promote).

**Setup: Edit Portfolio → step 2, Parties and economics** (entered by whoever
sets up the portfolio):
- **Sponsor / operator:** this firm or an outside operator (named), and its
  co-invest (% of equity, usually 0; it earns at the LPs' net multiple).
- **GP parties:** one or more, each this firm or an outside GP provider
  (named), with its **share of the GP capital** (the GP commitment) and its
  **share of the promote**. **+ Add a GP party**. The sponsor has whatever
  promote the GP parties don't. A warning shows if the capital shares don't
  add to 100%.
- **This firm's role:** GP, sponsor, both or neither, from the above.
- **Who is paid each fee:** asset management (sponsor by default, or GP),
  property and construction management (sponsor, GP or **third party
  (outsourced)**, with the provider's name), acquisition and disposition fees
  (sponsor or GP). If the sponsor is this firm, every sponsor fee is the
  firm's.
- **Property management fee, asset by asset (1.1.19):** each asset's fee is
  paid to whoever manages that asset: the **Property management firm** in its
  asset inputs (this firm, or a third-party servicer by name). The choice
  here is the default for an asset with nothing set. So a portfolio can have
  some assets managed by this firm and others by a servicer: the firm earns
  the fee on the first and none on the second. By asset on Operator Economics
  shows a servicer's fee in grey as "Third party (name)". The fee an asset
  pays, its NOI, the investors' returns and the promote do not change; only
  who receives the fee does.
- **Outsourced fees** stay an expense of the asset (NOI, returns and the
  investor waterfall don't change) but are nobody's revenue: not counted for
  the sponsor, the GP or Revenue Yield.
- **Promote split per asset:** an asset can have its own GP-side share; the
  GP parties split it in proportion to their promote shares.
- **From documents:** the sponsor's name and who is paid each fee can be read
  in from the LPA, JVA or SMA and applied like other terms. The GP parties,
  their capital shares and the promote split are entered by hand (they're
  often in a separate agreement between the GP provider and the sponsor).
- **Existing portfolios** read as this firm being the sponsor and the only
  GP, with all of the promote and every fee: their figures don't change until
  the parties are set.

**GP Economics** (portfolios where this firm is a GP; **Show portfolios with
an outside GP** lists the others greyed, never in the totals):
- Cards: GP equity invested, co-invest profit and promote share (capital
  gains), **Total GP economics** (+ any fee paid to the GP) and **return on
  invested capital** (with the multiple).
- **Total GP economics, split by GP party:** this firm first, then each
  outside GP: equity (capital share), co-invest profit, promote share, fees
  paid to the GP, total and return on invested capital; this firm's share.
- Views: Consolidated (by portfolio type), By year (capital gains in the year
  each asset sells), By portfolio (this firm's role, the GP, GP side of the
  promote, ROE · IRR / multiple; IRR only when the GP has all of the promote
  and no fees), By asset (promote allocated, GP side, co-invest).

**Operator Economics** (portfolios where this firm is the sponsor; **Show
portfolios with an outside sponsor** lists the others greyed):
- Cards: fee income (outsourced fees noted, not counted), promote share,
  sponsor co-invest profit, total sponsor economics and **Revenue Yield** (the
  sponsor's fees ÷ committed capital; per year and to date; §7.49).
- Views: Consolidated (with Revenue Yield columns), By year (fees by type and
  the promote share on sale), By portfolio (fees by type, outsourced, promote
  share, Revenue Yield and its basis), By asset.

When this firm is both GP and sponsor, the two tabs add up to its total (a
line on each tab says so). Both tabs export **Excel** and **PDF** (internal).

### 7.56 Disposition documents read by Claude (`lib/dispositionApply.js`, version 1.1)

A sale's documents (Dispositions → Assets for Sale → a sale, its offers, or
Disposition Documents) can be read by Claude and applied:
- **Which documents:** BOV, offer letter / LOI, PSA (and amendments) and
  closing statement. Each shows its status (Uploaded, Abstracted – review,
  Applied).
- **Review with Claude:** makes the prompt for a Claude session with the
  CREparser Deal Review connector. The LOI is validated by the connector; the
  others are checked against their quotes. Save the abstract it returns (or
  Claude saves it).
- **Apply:** each field shows what the sale or offer has now, what the
  document says, and the quote. Changed fields are ticked; nothing changes
  until you apply. Every change is in the change log.
  - **BOV:** that broker's BOV entry (broker, value, cap rate, proposed fee,
    notes with the range, list price and timeline), or a new one. The sale's
    target price takes the recommended list price only if you tick it.
  - **LOI:** that buyer's offer (matched by the offer it's filed on, else the
    buyer's name): date, price, deposit, due diligence, closing days,
    financing contingency. The offer's earlier terms are kept in its
    **History** (Offers tab). A new buyer gets a new offer. Net proceeds
    recalculate.
  - **PSA:** the contract: signed date, price (logged as a price change),
    deposits (initial plus additional), hard date, due diligence end and
    closing. The sale moves to Under contract. The dates go to Home's Upcoming Events.
  - **Closing statement:** closes the sale with the closing date, price,
    selling costs (with credits to the buyer) and loan payoff. A whole sale
    sets the asset's realized sale. The statement's net proceeds show for
    checking.

### 7.57 Market check (`lib/marketCheck.js`, version 1.1)

Assumptions next to the asset's submarket (Research → Market Data; tag the
asset to a submarket there):
- **Valuation tab:** each asset's latest mark cap rate (else the exit cap),
  market rent, vacancy and rent growth against the submarket's latest cap
  rate, small-bay (else market) asking rent, vacancy and 4-quarter rent trend.
- **Asset Business Plan:** the plan's exit cap, average lease-up target rent
  (latest revision), vacancy and rent growth.
- **Difference:** this asset minus the market: cap rate in bp, rent in %,
  vacancy and growth in points.
- **Flags:** amber past the level, red past the level × the red multiple.
- **Levels per portfolio:** Edit Portfolio → step 5, **Market check flag
  levels**. The defaults, which the sample data uses, are 50 bp, 10%, 2 pts,
  1 pt and red at 1.5×.

### 7.58 Sample documents (`lib/sampleDocs.js`, version 1.1)

**Sample data (test) → Add sample documents** (owners) uploads the fictional Model
Fund I documents bundled with the site (`public/sample-docs`, copied from
`docs/` by `scripts/sample-deal-docs/copy_public.cjs`) into the firm's
document store, each with its abstract already saved:
- **Fund documents:** the LPA and PPM, on Model Fund I.
- **Asset documents:** for Airport Flex Park, Route 9 Small Bay and
  Lakeshore Service Center. The tenant's insurance certificate and estoppel
  are linked to its lease.
- **Sale documents (1.1.13):** 7 for the three sales in progress: a broker
  opinion of value and an offer for each of Route 9, Harbor Light and Mill
  Creek, and the contract for Route 9. They're filed on the fund's sample
  sale for that asset.
- **Leases:** 9, one per asset, each for a tenant on that asset's rent roll
  (three with an amendment that changes no economic term).
- **Since 1.1.13 every one of these is written from Model Fund I's own
  data** (§7.13).
- **No doubles:** anything already uploaded is skipped (same asset or fund
  and file name, or a lease for the same tenant), so it can be clicked again
  safely.

**Sample data (test) → Add sample marks and market data** (1.1.5, `lib/sampleMarket.js`):
- **Market Data:** one fictional submarket per Model Fund I asset ("Kent
  Small Bay (fictional)" and so on), with eight quarters of statistics to the
  last completed quarter, set near each asset's own assumptions. Each asset
  is tagged to its submarket, so the market check on the Valuation tab and
  the Asset Business Plan reads "In line" for most of them; Route 9's rent is
  amber (about 13% above market) and Harbor Light's cap rate red (about
  85 bp below market).
- **Marks:** an appraisal at Q2 / Q4 and an internal mark at Q1 / Q3 for
  every completed quarter after an asset's first six months (assets are held
  at cost before that), near cost; Route 9 and Harbor Light a little below.
- **Safe to click again:** earlier sample entries are replaced; your own
  submarkets, stats, marks and asset tags are kept.

**Load Model Fund I** also adds the three sample pipeline deals (version 1.1),
and from 1.1.4 rebuilds the sample assets with the sample business plans and
actuals (§7.59) and the sample prospects, leasing managers, vacant-since
dates and rent comps (§7.60), and from 1.1.5 the sample marks and market data, so the Asset
Watch List, Active Leasing, Vacant Units, Valuation and Market Data have data
in one click.

**From 1.1.6, Load Model Fund I builds the complete test fund:**
- **Construction test data** (TI and capital jobs with invoices) on the rebuilt assets.
- **The sample pipeline deals, pre-screened:** each gets its Underwriter
  model, so it opens straight into Underwriter (a deal already screened
  keeps its model).
- **Sample documents** (LPA, PPM, asset, sale and lease documents, with their
  abstracts), when signed in to the firm. **Lease records on the sample
  assets with no tenant name** are removed first and replaced by the
  tenant-named sample leases; every other lease is kept.
- **Portfolio manager Taylor Brooks** on Model Fund I, unless it already has one.

### 7.59 Sample business plans (`lib/samplePlans.js`, version 1.1.2)

**Sample data (test) → Add sample business plans** (owners) gives each Model Fund I
sample asset a fictional business plan and monthly actuals, so
Home's **Asset Watch List**, the Asset Business Plan's budget vs. actual
and the quarterly report have something to show:
- **The plan:** revision 1 ("Closing", by "Sample data (fictional)"), seeded
  from the asset's model (leasing, capital, milestones and KPI targets) with
  its locked closing budget.
- **The actuals:** each month from the first full month after closing to last
  month. Assets bought this month have a plan but no actuals yet.
- **Two assets miss their plan on purpose:**
  - **Route 9 Small Bay, At Risk:** a tenant left early and lease-up is slow
    (NOI about 15% under plan); it's short of its 95% occupancy target and a
    lease-up milestone is late.
  - **Harbor Light Industrial, Off Plan:** roof and dock repairs over budget
    (NOI about 5–6% under plan); its capital plan is over budget.
- **The others run 1–4% ahead of plan,** with their past milestones done, so
  they stay off the Watch List.
- **Plans already there:** where a sample asset already has a plan someone
  made and no actuals, the plan is kept exactly as it is and the fictional
  actuals are added against its closing budget (Route 9 and Harbor Light
  still miss their plan). A plan with real actuals is left alone.
- **Safe to click again:** earlier sample plans and sample actuals are
  replaced. The rent roll and everything else stay as they are.

The IRR column stays "—" for these assets: the IRR test needs a year of
ownership. Vacant units' lease-up targets are the asset's market rent.

### 7.60 Sample prospects, leasing managers and rent comps (`lib/sampleLeasing.js`, version 1.1.2)

**Sample data (test) → Add sample prospects** (owners) gives every Model Fund I
asset a fictional leasing pipeline (Asset Management → Active Leasing):
- **Prospects on the vacant units** at different stages (inquiry, tour,
  proposal, LOI, lease out; one lost, with a reason), with asking and
  proposed rent, term, free rent, TI and a next step over the coming weeks
  (some within 7 days, so they show in Actions Needed). Some vacant units
  have none, so Vacant Units shows what still needs a tenant.
- **A renewal** on each asset's next lease to expire, so every asset has a
  pipeline.
- **Rent comps on the asset:** the asset's standard set of six fictional
  leases (as **Add sample comps**), added only where the asset has none
  with a rent (a blank comp row doesn't count, 1.1.4).
  Comps belong to the asset and apply to whichever unit is being leased.
- **A leasing manager** on each asset (fictional names; an asset's own is
  kept), and one Harbor Light unit with its own.
- **A Vacant since date** (30 to 300 days ago) on each vacant unit that has
  none.
- **Safe to click again:** earlier sample prospects are replaced;
  prospects and comps you entered are kept.

**Leasing manager** (1.1.2): set for the asset under Edit asset → Property
(next to Asset Manager), and for a unit in the rent roll's **Lease details**
(blank: the asset's). **Vacant since** (1.1.2), also in Lease details, sets
the start of a vacant unit's Days vacant.

Also in 1.1.2: an occupancy, rent or WALT goal counts as missed only when it's
short at the precision shown, so the Watch List no longer lists "Rent
$42.49/SF vs $42.49/SF".

<a id="761-acquisitions-flow-the-screeners-pipeline-deal-dropdown-libscreenerpickerjs-version-116"></a>

### 7.61 Acquisitions flow: the Underwriter's Pipeline Deal dropdown (`lib/screenerPicker.js`, version 1.1.6)

The **Underwriter**'s **Pipeline Deal** dropdown reads **Acquisitions →
Pipeline** directly, so every pipeline deal is listed, screened or not
(designed with the user, 11/25):
- **Active:** under contract (PSA), LOI, screening and watching, in that
  order, then by name. Each says its stage and whether it is screened.
- **History:** closed and passed / lost, newest first, by the date the stage
  was set on the Pipeline (or, for a closed deal, its expected close).
- **Not on the Pipeline:** any other deal not in a portfolio, so none goes
  missing. Owned assets are never listed.
- **Portfolio Picker:** with a portfolio chosen, rows targeting another
  portfolio are left out.

**Picking a deal:**
- **Not screened yet** (an editor): its model is built at once from the
  Pipeline figures (asking price, NOI, size, expected close), linked to the
  row and logged; a Watching row moves to Screening. A note shows what it was
  built from. Viewers see the figures; nothing is built.
- **Screened:** Underwriter as before, with **Next for this deal:
  Portfolio Impact in [portfolio] →** (the deal is the candidate, in the
  portfolio this underwriting models it in) and **Comps →** (Comps on the same deal). The
  deal on Underwriter also pre-loads Portfolio Impact when you open it from
  the tabs.
- **Passed / lost:** decided, so **read-only**: the reason and the screening
  as it stood, greyed. To change it, move the deal back to an active stage on
  the Pipeline.
- **Closed:** points to the asset it became (**Open asset →**, which opens
  its Asset Business Plan like every owned asset), or, if not converted yet,
  to the Pipeline to convert it.

### 7.62 Tenant Credit and Aged Rent (`lib/creditReview.js`, `lib/agedRent.js`, version 1.1.8)

**Asset Management → Tenant Credit** (user, 11/26; after Leases, before
Active Leasing) is the credit review of every tenant, for one asset or all
assets, with three filters: **Needs attention** (Weak, Watch or Missing),
**Review due at renewal (next 12 months)** and **All tenants**. One row per
occupied unit with a tenant: the latest credit record and its source, score
against its threshold, status, flags, rent 60+ days late, annual rent, lease
end and **review due**. A tenant's credit is reviewed **at renewal**: the
review is due at the lease's renewal notice deadline (its end less its
renewal notice months), else at its end. **Open** shows the tenant's credit
history (screenings, our assessments, credit reports and statements on the
lease, flags) with the actions: **Add credit record**, **Flag credit
change** (date and what changed) and **Clear flag** (with a note). Every
change is saved with the asset and logged.

**Status:**
- **Weak:** an open credit-change flag, a score below its threshold, our own
  assessment "Weak", a declined screening, or rent 60+ days late.
- **Watch:** issues noted or approved with conditions; from the credit
  documents on the lease, a falling score, rising leverage or overdue
  statements.
- **Missing:** no credit record at all. **OK** otherwise.

**Weak-credit thresholds** (defaults, editable per portfolio in the risk
report's thresholds): consumer (FICO-type, 300–850) below 650, D&B Paydex
(0–100) below 70, Experian Intelliscore (1–100) below 40, our own
assessment "Weak".

**Screening before signing (Active Leasing).** Each prospect has a
**Credit** column. The screening comes from a **screening app report** (e.g.
TurboTenant: app, report date, score type and score, result, issues,
conditions), a **credit agency report** (e.g. D&B, Experian Business: the
same fields), or, when neither exists, **our own assessment** (rating
Strong / Acceptable / Weak and its basis). It can't be left blank: a
prospect can't move to **Signed** until it's recorded. On signing, the
screening is copied to the unit the lease is for, as the tenant's first
credit record. Attach the report PDF with the prospect's documents (type
"Credit screening report").

**Aged Rent** (risk report, Tenant and Leasing) comes from the fund's latest
Yardi aged receivables upload (Rent Roll tab, §7.29): every tenant with rent
past due, by bucket (1–30, 31–60, 61–90, 91–180, over 180 days), the
tenant's security deposit, the net exposure (past due less the deposit) and
the change vs. the prior month's upload, with the fund total. **60+ days**
means 61 days and older (the 61–90, 91–180 and over-180 buckets): it is
highlighted, totalled in the summary card, and flags the tenant Weak in
Tenant Credit. (Home's "60+ days late" alert used the same rule
from 1.1.8; before, it also counted the 31–60 bucket by mistake.) Only
assets held at the report's quarter end are included.

**Sample data (test) → Add sample tenant credit and aged rent** (also in Load
Model Fund I): fictional credit records for every Model Fund I tenant (four
Weak stories and one Missing), a credit-change flag, screenings on the
prospects at LOI or lease out, and a two-month sample aged receivables
report on the fund (only when the fund has no upload of its own).

**Sample credit reports (1.1.9, user 11/26: "have the reports read off of
what you create").** One file, `lib/sampleCreditReports.json`, drives both
the fictional report PDFs and the sample credit records, so they always
match:
- **The PDFs** (`docs/sample-deal-docs/tenant-screening/`, printed by
  `node scripts/sample-deal-docs/tenant_screening.cjs`, copied to the site by
  `copy_public.cjs`): tenant-screening reports (applicant, principal's
  consumer score, result, conditions, issues), business credit reports
  (payment index or business credit score, trade lines) and our own credit
  assessment memos. Every provider and person is fictional and each page is
  marked SAMPLE. 8 tenant reports (the largest tenant of each Model Fund I
  asset; Granite Ave's Granite Courier has none, on purpose: Missing) and a
  screening for every sample prospect name (the sample prospects' names
  change with the date).
- **The records:** Add sample tenant credit and aged rent / Load Model Fund I
  read each story tenant's record (provider, date, score, result, issues,
  conditions, rating, basis) and each screened prospect's screening from the
  file, matched by asset and tenant name (unit ids change per build) or by
  prospect name, and note the PDF's file name on the record. Other tenants
  keep a generated clean screening.
- **The uploads:** Add sample documents / Load Model Fund I upload a
  tenant's report on its asset, tagged to the tenant (title
  `[leasing:tenant:<tenant>] Credit screening report: <file>`; also Credit
  report or Credit assessment memo), and a prospect's screening on the
  prospect (its Docs column on Active Leasing). Not uploaded twice.
- **Tenant Credit** shows **View report** on a record whose PDF is in the
  store, and lists any other credit document tagged to the tenant in its
  history.

**How this works (the link under the page's heading, since 1.3.2).** The credit review of every tenant.
- Screenings, credit reports, our own assessments and credit-change flags.
- Credit is reviewed at renewal (review due = the renewal notice deadline, else the lease end).
- Weak: an open credit-change flag, a score below its threshold (portfolio setting: Risk report → Risk thresholds), our own assessment "Weak", a declined screening, or rent 60+ days late.
- Watch: issues noted or conditions, a falling score, rising leverage or overdue statements on the lease.
- Missing: no credit record.

### 7.63 Total Economics (`lib/firmEconomics.js`, version 1.1.9)

Finance → **Total Economics**: everything the firm earns as the **sponsor
and a GP**, counted once. Since 1.1.10 the firm is always the sponsor, so it
covers every portfolio with assets (with no GP capital of its own in a
portfolio, its equity there is 0 and it keeps its fees and the sponsor's
promote). Built on each portfolio's GP / sponsor split
(§7.55), so where the firm is the only GP and the sponsor it equals GP
Economics + Operator Economics.

Decided with the user (11/26):
- **Firm equity** = all of the GP capital when there is no outside GP
  partner; with one, only the firm's share of the GP capital (its capital %
  on the Parties). The sponsor's co-invest **is** that share (1.1.10: no
  separate amount).
- **Promote, both sides**, by the agreements: the GP side's share of the
  promote vs. the sponsor (and any per-asset override), and within the GP
  side the firm's **promote %** with the outside GP partner, not its
  capital share. The sponsor side is the firm's.
- **Co-invest profit** = the firm's share of the GP capital's profit (its
  capital share) + the sponsor co-invest profit.
- **Fees (counted once)** = every fee paid to the sponsor + the firm's
  capital share of any fee paid to the GP; a fee outsourced to a third
  party is nobody's revenue. Since 1.1.19 the property management fee is
  split asset by asset: the firm's on the assets it manages, nobody's on the
  assets a servicer manages. To date from actual dates, as on Sponsor
  Economics.
- **Total to the firm** = fees + promote + co-invest profit, with each
  one's share.
- **ROE, IRR and multiple on capital only:** ROE = (promote + co-invest
  profit) ÷ firm equity; multiple = 1 + that; IRR from dated flows (the
  firm's equity in at each acquisition, by each asset's share of the
  portfolio's equity, and back at each sale with its promote and co-invest
  profit). ROE and multiple "with fees" are shown beside them. Fees need
  almost no capital, so with fees the IRR can't be measured and ROE loses
  its meaning; fees are measured by **Revenue Yield** = the firm's fees ÷
  committed capital (the sponsor's basis, §7.55), over the life, per year
  and to date.

Views: **By portfolio** (outside GP partner and the firm's capital share),
**By year** (fees in the year earned; promote and co-invest profit in the
year of each sale; cumulative), **Fees by type** (paid to, life, to date),
**Promote split** (GP side %, the firm's share of it, each side to the
firm, realized) and **By asset**. **Excel** and **PDF**, marked internal.

### 7.64 GP Partners (`lib/gpPartners.js`, version 1.1.10)

Finance → **GP Partners** (user, 11/26): one list of the outside GP capital
partners, their agreements and the portfolios and deals they're in. Not a
CRM: just each partner's legal name. This firm is the sponsor.

**Agreements.** Each agreement records:
- the partner;
- the portfolio, and a deal if it covers one deal only;
- the partner's **share of the GP capital commitment**;
- its **share of the promote paid to the GP** (not of the total promote);
- its **effective date**.

Upload the PDF and Claude reads it, saving an abstract on the document
(`doc_type: "gp_agreement"`, each term with its quote) like other deal
documents. The tab then lists it under **Agreements read by Claude, to
check**. Alternatively, enter the terms by hand with **+ Agreement**. Either
way, someone checks the terms and clicks **Save terms**; nothing applies
until then.

**What saving does.** It rebuilds the portfolio's Parties and economics from
every checked agreement there:
- each partner becomes a GP party with its dated terms;
- this firm's GP party gets whatever capital and GP-side promote the
  partners don't;
- the GP side's share of the promote (vs. the sponsor) doesn't change.

Removing an agreement rebuilds the Parties without it.

**Shares can't pass 100%** (1.1.15, `agreementsOver`). The outside partners
of one portfolio can't hold more than 100% of the GP capital commitment, or
of the promote paid to the GP, between them. **Save terms** checks this
fund-wide and on each deal with its own terms, from every date a term
starts, and refuses the agreement with a sentence naming the partners and
the total. Agreements saved before 1.1.15 that already pass 100% are scaled
back in proportion in the figures, so the parties never add up to more than
the GP has; change one of them to clear it.

**How the terms apply** (decided 11/26), asset by asset in
`lib/gpEconomics.js`:
- **A deal-level agreement** gives the partner its shares on that deal
  only. The rest of the portfolio is the firm's.
- **An amendment** is a new agreement with a later effective date. It
  applies from that date; earlier periods keep the old terms.
- **Which date counts:** capital and co-invest profit use the terms in force
  at each asset's acquisition; the promote uses the terms at each sale.
  Before a partner's first agreement takes effect, it has no share.

**Committed capital by partner.** The table has one row per partner, plus
this firm's row, so it adds up to all GP capital:
- **Committed:** the portfolio's GP commitment (its commitments × the GP
  commitment %) × the partner's capital share. For a one-deal agreement,
  that deal's GP equity × its share. With no commitments entered, the GP
  equity in the model is used.
- **Invested to date:** its share of the GP equity in assets acquired by
  today. **Unfunded** = committed − invested.
- **Share of all GP capital.**
- **Promote:** projected, and realized for assets sold by today, at its
  share of the GP's promote. This firm's row includes the sponsor side.

The cards above the table show the totals, the firm's and partners' splits,
unfunded capital and the partners' promote. Each partner's detail shows its
portfolios and deals (with the GP commitment, its stated shares and what it
has invested), its agreements (with their PDFs) and what it has earned with
the firm. **Excel** and **PDF**, marked internal. Changes go in the change
log.

**Sample data (test) → Add sample GP partners** adds two fictional partners of
Model Fund I and uploads their agreements, read by Claude and waiting to be
checked:
- Fictional Capital Partners LP: fund-wide, 40% of the GP capital and 50%
  of the GP's promote, from 1/15/2026;
- Sample Family Office LLC: Granite Ave Industrial only, 50% / 40%, from
  3/1/2026.

The PDFs are printed by `scripts/sample-deal-docs/gp_agreements.cjs`. This
isn't part of Load Model Fund I, so the test fund keeps all of its GP
capital until you save the agreements.

### 7.65 Price per SF, break-even occupancy and the comps of a sale (`lib/assetMetrics.js`, version 1.1.16)

Added 11/27 at the user's request. One library gives every screen and export
the same figures.

**Price per SF** = an amount ÷ the asset's SF (the SF entered on the asset,
else the total of its units).
- **Underwriter:** purchase price per SF and all-in basis per SF.
- **Disposition Candidates:** Value / SF (the latest mark on or before today)
  and Basis / SF, amber when the value is below the basis.
- **Sell/Hold Analysis:** sale value per SF next to basis per SF.
- **All-in basis** = purchase price + closing costs + the capital plan (the
  model's total cost without the rate cap premium).

**Break-even occupancy** = (operating expenses + debt service on the current
loan) ÷ potential gross income, from one year of the asset's model: the hold
year in progress, or year 1 for a deal not yet bought.
- **Cushion** = occupancy − break-even, in points.
- **Flag:** amber under 10 points, red under 5 (user, 11/27). Otherwise
  "Comfortable".
- Shown on the Underwriter, Disposition Candidates, Sell/Hold Analysis and
  next to DSCR on Portfolio Debt.
- Under net leases the tenants pay most operating costs, so the model's
  operating expenses are small and break-even occupancy is mostly the loan
  payment.

**Two sets of sales comps per asset** (user, 11/27).
- **Acquisition set:** the asset's comps in Acquisitions → Comps → Acquisition Comps
  (`inputs.salesComps`), as before.
- **Disposition set:** each sale's own comps (`sale.comps`), in its card in
  Dispositions → Assets for Sale. A sale starts with none.
  - **Copy from the acquisition set** adds the asset's acquisition comps as
    copies; running it again adds nothing twice.
  - **+ Comp** adds one by hand. Untick **Use** to leave a comp out.
- **What the comps imply:** the average $/SF of the comps in use × the SF
  being sold, and the forward NOI ÷ their average cap rate. Shown next to
  each broker opinion, the asking price and the selected offer, each with
  its $/SF, cap rate and gap to the comps' $/SF value. The offer's $/SF and
  cap rate are the same as in the Offers view.
- **Excel:** the sales export has the comps and what they imply per sale.
- **Valuation uses neither set** (user, 11/27: the value changes as the
  asset goes through its capital plan; comps matter at acquisition and
  disposition). The Valuation market check compares with the submarket's
  market data (§7.57). **Lease comps** stay in Active Leasing only.

**Sample data.** Each of the three sample sales has a disposition set copied
from its asset's acquisition comps (automatic load version 5). The tie-out
test checks basis and SF against the figures the sample documents were
written from, value and basis per SF, break-even occupancy against the
model, and each sample sale's comps.

Tests: `tests/node/metrics1116.test.cjs`, `tests/node/sampleTieOut.test.cjs`
(section 12), `tests/e2e/metrics1116.e2e.cjs`.

### 7.66 Industrial characteristics and SNDAs (`lib/assetFacts.js`, `lib/snda.js`, version 1.1.17)

Added 11/27 at the user's request. Baywise is industrial only for now
(other asset types are planned for 3.0).

**Where.** Setup & Maintenance → Edit asset has two new sections after
Property: **Building** and **Location and site**. The facts are saved on the
asset (`inputs.building`, `inputs.site`).

**The twelve characteristics.**

| # | Characteristic | Fields | Calculated |
|---|---|---|---|
| 1 | Clear height | clear height (ft) | |
| 2 | Loading | dock-high doors, drive-in doors | SF per dock door = building SF ÷ dock-high doors |
| 3 | Truck court | depth (ft), trailer stalls | |
| 4 | Site coverage | land (acres), building footprint (SF) | site coverage = footprint ÷ (acres × 43,560) |
| 5 | Power | amps, volts, phase | |
| 6 | Floor | slab thickness (in), reinforcement, flatness FF, levelness FL | |
| 7 | Columns | spacing width and depth (ft), speed bay depth | |
| 8 | Sprinklers | type (ESFR, wet pipe, dry pipe, none, other) | ESFR yes / no |
| 9 | Office | office SF | office share = office SF ÷ building SF |
| 10 | Roof and paving | roof type, year installed, warranty to, expected life; paving surface, year resurfaced, expected life; concrete dolly pads | remaining useful life = year + life − this year |
| 11 | Drayage and last mile | nearest port (miles, minutes), drayage round trips per shift, intermodal rail, airport, freeway access, population within 30 and 60 minutes | |
| 12 | Environmental and zoning buffer | Phase I and II dates and results, open items, zoning, industrial use by right, residential next door, truck route limits, freeway reachable without a residential street | |

- **Expected life:** 20 years for a roof and 15 for paving unless you enter
  another (user, 11/27).
- **Hints.** Typical ranges show in grey next to a field (clear height: Class
  A 32–40+ ft, older 18–24; truck court 130–180 ft; site coverage 30–50%;
  office 5–15%; slab 6 in standard, 7–8+ heavy). They never flag or block an
  entry.
- **Flags** (a note at the top of the section, nothing more): a roof or
  paving life that ends inside the hold; open environmental items; industrial
  use not allowed by right.

**Three ways to fill them in.**
1. **Type** them in.
2. **Import a file** (CSV or Excel): one row per asset, the first column the
   asset's name, a column per field. **Download as Excel** gives the file
   with the asset's current values. Blank cells change nothing; columns and
   assets it doesn't recognize are reported.
3. **From a document.** Under **Source documents**, upload a property
   condition report, a Phase I or II report, a survey or a roof warranty
   (PDF). Once Claude has read it (its abstract lists the facts under
   `building` and `site`, each with a quote), **Facts** shows what it says
   next to what the asset has, and **Apply** fills them in. Uploading is by
   hand in this release; linking to or importing from other document systems
   is planned for 2.1.

**Where they show.** Asset Summary (clear height, SF per dock door, site
coverage, roof life left), the asset report's Excel, and asset setup.

**SNDAs** (subordination, non-disturbance and attornment agreements).
Leases tab → **SNDAs**, for one asset or the whole fund.
- **The loan's rule:** which leases the loan requires an SNDA from: none,
  all leases, or leases at or over a size (`loanTerms.sndaRule`,
  `sndaMinSF`). With nothing set, none is assumed (user, 11/27).
- **Status per lease** (`unit.snda`): not required, required and not yet
  requested, requested, or signed, with the dates and the lender. A lease
  follows the loan's rule unless you set its status.
- **The signed document:** **Upload PDF** on the lease's row. Claude's
  abstract (`doc_type: "snda"`) has the tenant, unit, lender, landlord, date,
  the non-disturbance conditions, attornment, the lender's cure period and
  the limits on its liability. **Terms** shows them against the asset (a
  different lender or tenant is called out) and **Mark this lease signed
  from the document** sets the status and date.
- **Coverage** (also on Portfolio Debt → SNDA coverage by loan, and in its
  Excel): leases required, signed and outstanding, and the share of occupied
  rent and SF under a signed SNDA.

**How the documents are stored.** No new database type: each is a deal
document of type "other" on its asset, with its kind in the title
(`[fact:pcr] file.pdf`, `[snda:001] file.pdf`).

**Sample data** (fictional). All nine Model Fund I assets have building and
site facts. Three (Airport Flex Park, Route 9 Small Bay, Harbor Light
Industrial) have the four source documents. The two with a sample loan
agreement have every lease required, two signed (each with its SNDA) and two
requested. Every document is written from the fund
(`scripts/sample-deal-docs/asset_facts.cjs`), and the tie-out test checks
every stated fact and quote.

Tests: `tests/node/facts1117.test.cjs`, `tests/node/sampleTieOut.test.cjs`
(section 13), `tests/e2e/facts1117.e2e.cjs`.

### 7.67 Capital projects and the office and industrial mix (`lib/capitalProjects.js`, `lib/unitMix.js`, version 1.1.30)

Two pieces of underwriting detail that carry into the Asset Business Plan.
Neither moves a return: the model still sees one Capex Budget, funded at
purchase, and the mix is recorded and shown.

**Capital projects at underwriting.** Asset inputs → Capital projects, below
Capex Budget. Each project has a name, a type, a scope, a budget, a start
month, a number of months and an expected return.

- **The Capex Budget is the list's total.** Once there is a list the budget
  is no longer typed; changing a project changes it. An asset with no list
  keeps its single figure, shown as one line with a **Split into projects**
  button.
- **Types:** Roof, Parking lot / paving, HVAC, Electrical, Plumbing,
  Structure, Fire / life safety, Interior, Demise / Combine, Painting,
  Landscaping, Signage, Site, Contingency, Other.
- **Contingency is a line of its own**, not a percentage on each project.
- **Tenant improvements for new leases are not in this list.** They stay per
  unit in the leasing assumptions.
- **Start month and months** date the project in the plan. They do not move
  the cash flow: the whole budget is funded at purchase, as before.

**The Capital plan in the Asset Business Plan.** A new plan (revision 1)
carries the projects one by one. Columns: Project, Type, Source, Scope,
Budget, Spent, Remaining, Start, End, Status, Expected return. **Since
1.1.34 the business plan PDF prints the same table** (`capitalPdfTable` in
`lib/capitalProjects.js`): the same rows, "(invoices)" beside a spent figure
read from the construction invoices, a total row, and the tie-out sentence
under it. Before, the PDF printed the plan's own rows with spent as typed.

- **Source** is **Underwriting** for a project from the list and
  **Unbudgeted** for one added afterwards (with Add project, or from a
  Property Condition finding with "Add to the capital plan"). A plan saved
  before 1.1.30 counts a project as Underwriting when revision 1 held it.
- **Spent** = the construction invoices booked to the project's jobs
  (Property Condition → construction upload). A job belongs to a project
  when the job is linked to it, when a finding in the project names the job,
  or when the job and the project have the same name. Tenant-improvement
  jobs are never counted. A project with no job shows the figure typed in,
  marked "entered", or "no job linked" when nothing is entered.
- **Remaining** = Budget − Spent (red when negative).
- **Status:** Complete when every job is complete; Under way when something
  is spent or a job is in progress; otherwise Not started.
- **The tie-out line** compares the plan's total budget with the Capex
  Budget: "Ties to the underwritten budget of $X", or "$Y above the
  underwritten budget of $X" with the number of unbudgeted projects. A
  saving on one project cannot be moved to another without showing here.
- **Home** raises an action for an asset whose plan is above its
  underwritten budget or holds an unbudgeted project.
- **Not built yet:** approving an unbudgeted project (Workflow, 1.2), and
  portfolio-wide views by project and construction manager (Construction
  Management, 1.5).

**Office and industrial mix.** Rent Roll → Office and industrial mix (below
the unit table).

- **On each unit:** its **Use** (Industrial, Flex, Office, Retail, Other)
  and its **Office SF**, the finished office inside the unit whatever its
  use. A unit with no use entered counts as Industrial and is marked "not
  confirmed"; an Office unit with no office SF entered counts in full.
- **Mix by use:** units, SF, % of SF and % of rent. % of rent = the use's
  in-place annual rent ÷ all in-place rent, so a vacant unit counts in SF
  and not in rent.
- **Office build-out** = the units' office SF ÷ the units' total SF.
- **The office SF tie:** the units' office SF must add up to the building's
  Office SF (asset setup → Building, §7.66). A difference is stated in SF.
- **Targets:** a target % of SF and a target % of rent for each use, and a
  target office build-out. A set that does not add up to 100% is flagged.
- **Asset Business Plan → Office and industrial mix:** at purchase, today
  and target, with the points to go (target − today). At purchase is the
  closing model's rent roll where the asset has one, else the rent roll on
  the acquisition date. Today is the rent roll as of today, so it moves when
  a lease is signed, a tenant moves out or a unit's use is changed.
- **Asset Summary → Details** shows the mix in one line. **Portfolio
  Summary** lists each held asset and the portfolio weighted by SF.
- **Restrictions:** "Office use, % of portfolio SF" and "Office build-out,
  % of portfolio SF" are measured restrictions, so an agreement's limit on
  either is checked against actual on Portfolio Limits (§7.32c).

**Worked example.** Four units: 12,000 SF industrial with 900 SF of office,
8,000 SF flex with 2,400, 3,000 SF office (all office) and a vacant 6,000 SF
industrial unit with 600. Total 29,000 SF. Industrial = 18,000 ÷ 29,000 =
62.1% of SF; office = 3,000 ÷ 29,000 = 10.3%. Office build-out = (900 +
2,400 + 3,000 + 600) ÷ 29,000 = 6,900 ÷ 29,000 = 23.8%. With a building
Office SF of 6,900 the units tie; at 8,100 they are 1,200 below.

**Sample data.** Every sample asset has a project list that totals its Capex
Budget and a mix that ties to its building. Model Fund I's projects carry
no spent figure of their own: the sample construction file has a capital job
for each project under way, and the plan reads its invoices. The totals are
what the plans showed before (about a third of the budget; Harbor Light 22%
over), except the three assets bought after August 2026, which have no job
yet and show nothing spent. The joint venture's and separate account's
assets have no construction file, so their plans keep the figure entered
(complete, on budget), split across the projects.

### 7.68 One definition per figure (version 1.1.33)

Your decisions of 11/28 on the end-to-end review. Each figure below was
computed two or three ways, so two screens could disagree. Each now has one
definition in one place, and `tests/node/screenTieOut1133.test.cjs` compares
the screens with each other on all three sample portfolios at every test
run.

| Figure | The one definition | Where it lives | Screens that use it |
|---|---|---|---|
| **Occupancy** | Leased SF ÷ rent roll SF, on the leases in effect on the screen's own date: today on live screens, the quarter end in a report. Before the asset is owned (underwriting screens) it is the rent roll as entered. | `lib/leaseHistory.js` `occupancyAt` | Asset Summary, Home, Business Plan, Underwritten vs. Actual, the portfolio and asset quarterly reports |
| **WALT** | Remaining lease term weighted by **rent**, on the leases in effect on the date. | `lib/leases.js` `leaseAnalytics` | Asset Summary, Leases, Rent Roll, Business Plan (and its targets), asset report |
| **Cost** | Price plus the capital budget **spent by the date**. Capex the lender funds counts as it is drawn from the holdback (the same months the loan balance grows, §7.6); capex paid by equity was paid in at closing and counts from then. | `lib/calculations.js` `costAt` | Valuations (an asset held at cost), reports, risk report, limits |
| **Value for LTV** | The asset's valuation on or before the date (the row Valuations shows); while it is held at cost, the cost above. | `lib/fundDebt.js` `valueAt` | Portfolio Debt, the lender's covenant certificate, reports, risk report, limits |
| **Portfolio LTV** | Total debt ÷ total value (not an average of the assets' LTVs). | `lib/fundDebt.js` `fundLtvPct` | Portfolio Debt, reports |
| **Loan covenants** | The loan document's covenants first (applied from the loan agreement or term sheet); where it states none for a test, the test switched on in the Debt tab. **Never** the loan-sizing limits. | `lib/covenants.js` `covenantsOf` | Portfolio Debt, the covenant certificate, Home alerts, risk report, Loan Agreement view, the Debt tab's compliance table |
| **Gross multiple** | The model's own: what the assets pay back (cash flow, a negative year netted, plus sale proceeds) ÷ equity invested at purchase. | `lib/fundPlan.js` `grossMultipleOf` | Portfolio Plan, Portfolio Return, Portfolio Impact, Sell / Hold, Asset Summary total |
| **Hold year** | Year 1 runs from the purchase date to the day before the first anniversary, and so on. | `lib/fundTimeline.js` `holdYearOn` | Portfolio Debt, risk report, TI funding, break-even occupancy, Underwritten vs. Actual |
| **Sizing NOI** | The year-1 NOI that sizes the loan is the cash flow's year-1 NOI: each unit's own credit loss, and a fee charged on equity included (the sizing is repeated with the equity it produced, three passes at most). | `lib/calculations.js` `underwrite` | Debt tab, every return |
| **Realized return of a sale** | On the dates the money moved: equity on the purchase date, each whole year's cash flow at its year end, the part year pro rata and the recorded net proceeds on the sale date. | `lib/dispositions.js` `realizedReturns` | Dispositions → Track Record |

**What changes on screen.**
- An asset held at cost is carried at price plus capex spent, not price plus
  the whole budget. Under the loan holdback (1.1.32) the loan balance
  excludes the undrawn holdback, so the old value overstated NAV by the
  undrawn amount until the work was done. NAV at cost is now the equity in
  the asset.
- With no project list, the whole capital budget counts as spent at closing
  (the same assumption the loan draws use).
- The covenant certificate tests only the covenants the loan has. A loan
  whose document states one covenant has one test.
- The risk report watches the loan's DSCR covenant; where the loan has
  none it watches 1.25x (a watch level, not a covenant).
- Three cost figures are named differently: **Cost (price + capex)** on
  Valuations and reports, **All-in basis** on Dispositions (with closing
  costs) and **Total capitalization** on Asset Summary and Underwritten vs.
  Actual (equity plus the loan).

**Expected downtime (your decision 11).** At each lease rollover the model
rounds the expected vacant months to whole months (a 60% renewal chance and
2 months of downtime gives 1 month, not 0.8). This is unchanged.

**Number and date formats (`lib/format.js`).** One set for the screens:
a blank shows "—"; negative money is in parentheses; money under
$1,000,000 shows whole dollars and $1.23M from a million up, so $1,500
reads $1,500 on every screen (it read $1,500, $2k, $1.5k or $0.00M
depending on the screen). Pages that state everything in $M (Portfolio
Summary, NAV, GP and Total Economics, GP Partners) keep $M from $5,000 up.
Every screen's short-money format now comes from this file. Not yet moved
(1.1.34): the other copies of whole-dollar, percent and date formats, which
print the same figures but still differ in how they show a blank.

**Not changed, and worth knowing.**
- A sold asset's return on Asset Summary and in the portfolio's flows is
  the annual model's, which books the sale at the end of a whole hold year
  with the model's own loan payoff. Track Record shows the return on the
  actual sale date with the recorded proceeds. For the sample sale the two
  read 22.1% and 21.7%.
- An asset's IRR on Portfolio Plan uses dated quarterly flows; on Asset
  Summary it is the annual model's. They differ by a fraction of a point.
- The Debt tab's LTV by year is a projection on the model's implied value
  (NOI ÷ cap rate), not on a valuation.

### 7.69 A pipeline deal's underwritings, one per portfolio (`lib/pipelineUnderwritings.js`, version 1.1.35)

Your rule of 11/29: a pipeline deal is portfolio agnostic. It is assigned to
a portfolio when it is underwritten, the underwriting is saved with that
portfolio, and the same deal can be underwritten in several portfolios, one
at a time. The mockup you approved is `docs/mockups/pipeline_1135_mockup.html`.

**Where a deal shows.** Everywhere, for every portfolio selection: the
Pipeline tab, the Underwriter's Pipeline Deal dropdown, Home's and the tab's
counts, and Acquisition Documents. Before 1.1.35 a portfolio selected in the
header hid deals targeted elsewhere, and on the Pipeline tab a deal with no
target disappeared.

**Model in (Underwriter).** Under the Pipeline Deal dropdown, a bar shows
the portfolio the underwriting on screen models the deal in, and the deal's
saved underwritings as tabs (portfolio, the day last changed, IRR).
- Choosing a portfolio the deal **is** underwritten in opens that
  underwriting.
- Choosing one it is **not** underwritten in starts a new underwriting as a
  **copy of the most recent one** (the one last changed), and a line says
  what it was started from. Changes to the copy do not touch the original.
- An underwriting in **no portfolio yet** (a deal first opened under All
  portfolios, or a model saved before 1.1.35 with no target) shows "Choose a
  portfolio…"; choosing one names that underwriting's portfolio. Until then
  the portfolio summary line asks you to choose.
- **+ Another portfolio** lists the portfolios the deal is not underwritten
  in yet.
- With a portfolio selected in the header, picking a deal opens its
  underwriting in that portfolio when it has one there, else the one last
  opened.
There is one underwriting per deal and portfolio, never two. Portfolio
Impact and the portfolio summary line follow the same choice.

**Compare.** When a deal has two or more underwritings, a table under the
tabs shows them side by side: the day saved, purchase price, loan, equity,
IRR and multiple, each from that underwriting's own model
(`underwritingCards`). A column's heading opens that underwriting.

**Converting a closed deal.** The asset is made from one underwriting and
joins its portfolio.
- **Two or more underwritings:** a box lists them (portfolio, day saved,
  equity, IRR); you choose one and press **Convert to an asset of
  [portfolio]**. The others stay on the deal as history and the change log
  names them.
- **One:** the confirm box as before, naming that portfolio.
- **None in a portfolio:** the Pipeline shows **Underwrite first**.

**Documents follow the deal.** A deal's documents are filed under its first
underwriting's record (its "home") and Acquisition Documents shows the deal
once, with every document, whichever underwriting it was uploaded from. So
that the asset keeps them, the asset is always that home record: when you
convert from another underwriting, the two records trade models
(`convertPlan`, `applySwap`), so the asset holds the model you chose and the
documents already filed.

**The Pipeline row's own figures.** The row keeps its asking price and NOI.
When the underwriting on screen differs, **Update pipeline row** is offered
from that underwriting, as before; the row never follows one by itself.

**The pipeline report** (for one portfolio) lists every active deal, with an
**Underwritten in** column. A deal's figures are its underwriting in that
portfolio when it has one, else its most recent one. The "whole pipeline"
effect on the portfolio counts only the deals underwritten in it.

**How it is stored.** A Pipeline row holds `underwritings: [{ fund, dealId,
at }]`. Each `dealId` is an ordinary deal record with no portfolio name on
it until conversion, so it stays out of every portfolio's figures; `uwAt` on
that record is the day it was last changed. The row's `dealId` and
`targetFund` mirror the underwriting last opened, so the release before
1.1.35 still reads the row if you ever revert. A row saved before 1.1.35
needs no conversion: a model with a target portfolio reads as that
portfolio's underwriting, a model with none as an underwriting in no
portfolio yet, and a target with no model is not used.

Tests: `tests/node/pipeline1135.test.cjs` (56 checks, one or more for each of
your six answers), `tests/e2e/pipeline1135.e2e.cjs` (37 checks in the
browser, including what is saved after a copy and after a conversion), the
load's browser tests for version 18, and two lines in the sample-data
coverage test (`tests/node/coverage1122.test.cjs`).

### 7.70 Rent Delinquency (`lib/rentDelinquency.js`, `lib/delinquency.js`, version 1.1.37)

Your request, 11/30: "we need to add one new tab called Rent Delinquency. It
should be the first tab, and it should show all the delinquent rents we've
already coded into the app. This data should all be linked to Yardi or
whatever GL the company uses." And: "make sure the new tab identifies the
name of the responsible property manager."

**Where it is.** Property Management → Rent Delinquency, the first tab. It
follows **Portfolio Picker**: one portfolio shows that portfolio's report;
**All portfolios** shows a roll-up table (each portfolio's latest report, a
total, and a mark on a portfolio whose report is older than the newest) and
one list of every tenant with its portfolio named.

**One data set.** The tab reads the same monthly aged receivables uploads as
the Rent Roll, the Portfolio Return card, the Risk Report's Aged Rent and the
60+ days flag in Tenant Credit. Nothing is entered twice, and the tie-out
test fails if any of them disagree.

**What it shows.**

| Part | What it is |
|---|---|
| Header | The report's date, accounting system and file, and who uploaded it and when. A month picker when there is more than one report |
| Tiles | Past due (all charges); net of security deposits; the change from the report before; 1–30 days; 31–60 days; 61+ days with the number of tenants |
| By charge | Past due and 61+ days for Rent, CAM, Taxes, Insurance, Utilities, Late fees, Repairs billed back and Other. The amounts add up to the tiles |
| By property manager | For each asset's property manager and firm: assets, tenants, past due and 61+ days. An asset with no manager entered is **Not assigned**. Click a name to filter the list |
| Tenants past due | Anyone with any amount past due (1 day or more), largest first: tenant, asset, unit, property manager, status, each age bucket, security deposit, net, the change from the last report (or "new this month"), and the next-step date. 61+ days is in red. Filters: asset, property manager, charge, age, status |
| A tenant, opened | Status, **Next step by**, the property manager, each charge by age, the deposit and what it covers, and the notes. Buttons open the asset's Rent Roll and Tenant Credit |
| Aged receivables reports | The upload (below) and the reports on file |

**Charges.** A report's charge code is sorted into a type by its wording:

| Type | Codes that sort to it (examples) |
|---|---|
| Rent | rent, RNT, base rent; a blank code |
| CAM | cam, common area maintenance, opex, recovery, escalation |
| Taxes | tax, RE tax, RTX |
| Insurance | ins, insurance |
| Utilities (1.1.37) | util, water, sewer, electric, gas, trash |
| Late fees (1.1.37) | late fee, LF, NSF, penalty, interest |
| Repairs billed back (1.1.37) | repair, billback, chargeback, damages, maintenance, work order |
| Other | anything else, shown with its code so nothing a tenant owes is left out |

**Status and notes.** Each tenant has one of six statuses: No status yet,
Contacted, Payment plan, Default notice sent, Legal, Write-off proposed. A
status change and a note are each kept with the day and the person, newest
first, and each is its own line in the Change log (who it is about, from and
to). **Next step by** is a date; it shows on Home's Upcoming Events while the
tenant is still past due. Status and notes follow the tenant from month to
month. When a tenant is no longer past due it drops off the list and Home;
its history is kept and comes back if the tenant falls behind again. The one
free-text note a tenant could have before 1.1.37 shows as an "Earlier note".

Who can change status and notes: anyone who can edit the portfolio, as with
any other field. A separate access rule is to be defined in a later release
(your answer, 11/30).

**The upload, from any accounting system.** Choose the system, then upload
the month's report. The same upload is on the Rent Roll (**Upload a
report**); a report uploaded in either place shows in both.

| System | How the report is read |
|---|---|
| Yardi Voyager | By its column names (§7.29) |
| MRI | Building ID, Building Name, Lease ID, Occupant Name, Suite, Income Category, Current, 30 Days, 60 Days, 90 Days, 120+ Days, Prepaid, Total Due |
| AppFolio | Property, Unit, Tenant, GL Account, 0-30, 31-60, 61-90, 91+, Total. It has no tenant or property code, so the property, unit and tenant name stand in for them |
| Other | You match the report's columns to Baywise's fields once, on a form that opens with the upload. The match is saved for next month |

A report that stops at "91+" or "120+" days is shown in the 91–180 column,
with a warning. Total and grand-total rows are skipped. If a file does not
look like the chosen system's report, the matching form opens instead of an
error. The MRI and AppFolio layouts are written from the usual column names
of those reports, not from either company's template; check the first upload
of your own export, and use **Other** if a column is named differently.

**No live connection.** The report is uploaded; Baywise does not log in to
the accounting system. A direct connection needs the system's licensed
interface and a server, and is not in this version. The upload button is the
only part of the tab a connection would replace.

**Excel.** The button exports the totals, the charges, the property managers
and the tenant list as filtered.

**Sample files.** `docs/sample-yardi/aged-receivables-2026-10.csv`,
`docs/sample-mri/aged-delinquency-2026-10.csv` and
`docs/sample-appfolio/aged-receivables-2026-10.csv` hold the same fictional
rows in the three layouts and read to the same figures (checked by the
tie-out test).

Tests: `tests/node/delinquency1137.test.cjs` (63 checks),
`tests/e2e/delinquency1137.e2e.cjs` (28 checks in the browser, including that
the tab fits a phone), `tests/e2e/phaseH.e2e.cjs` (the upload from the Rent
Roll and from the tab), `tests/e2e/sampleSync.e2e.cjs` (the sample records as
saved) and `tests/node/sampleTieOut.test.cjs`.

**How this works (the link under the page's heading, since 1.3.2).** Who is behind on what they owe, from the month's aged receivables report.
- The figures come from the aged receivables report you upload each month from your accounting system. Baywise does not log in to that system.
- The same report feeds the Rent Roll, Portfolio Return and the 60+ days late flag on Tenant Credit, so nothing is entered twice.
- The tiles show the total past due, the total net of security deposits, the change from the report before, and the amounts by age.
- By charge sorts each charge into Rent, CAM, Taxes, Insurance, Utilities, Late fees, Repairs billed back or Other by its code.
- Each tenant has a status, notes and a Next step by date. They follow the tenant from month to month.
- One portfolio shows its own report. All portfolios shows each portfolio's latest report and a total.

### 7.71 Closing Calendar (`lib/closingCalendar.js`, `components/ClosingCalendar.jsx`, version 1.2.2)

**What it shows.** Every dated milestone of a deal in process, on one calendar: **purchases** from the Pipeline at stage LOI or Under contract, and **sales** from Assets for Sale at Marketing, Offers or Under contract (a sale still being prepared, a closed one and a withdrawn one are left off). The sales are those of the portfolio chosen in the picker; a pipeline deal belongs to no portfolio, so purchases always show.

**A purchase's milestones (18).** *Offer and contract:* LOI signed, P&S signed, Deposit due. *Due diligence:* Due diligence starts, Title and survey objection deadline, Environmental report due, Property condition report due, Appraisal due, Estoppels due, Due diligence ends, Hard money due. *Approval:* IC approval (typed for now; it will fill in by itself once a memo is marked approved, in the IC Memos release). *Loan:* Loan application, Loan commitment, Rate lock, Loan closing. *Closing:* Insurance bound, Deal closing (the deal's Expected close). Eleven of these are new in 1.2.2 (your list of 11/30); the other seven were already on a deal.

**A sale's milestones (8).** Listed for sale, Offers due (Call for offers), IC approval of the sale, P&S signed, Buyer's deposit due, Estoppels due, Buyer's due diligence ends, Deal closing (the contract's closing date; until there is one, the sale's target close, labelled "Target sale close"). The loan dates are the buyer's, so a sale has none.

**Money at risk.** Due diligence ends and Hard money due on a purchase, and Buyer's due diligence ends on a sale, are drawn in red.

**Views.** *Month:* a grid, Sunday first, each date on its day; ‹ › move a month, Today returns. On a phone a day shows short names (DD ends, Rate lock). *List:* every date from today on, under This week, Next week and then each month, with "in N days". *By deal:* one card a deal with all its milestones in groups; a date that has passed has a ✓, a date within 30 days shows the days left, a blank date reads "No date yet". A click on a date or a card opens the deal. **Export Excel** and **Export PDF** give the list.

**Where the dates are typed.** On the deal: Pipeline → the deal's row → **Contract dates**; Assets for Sale → the sale (Listed for sale under Listing, Call for offers under Marketing, the rest under Under contract). The calendar, Home's Deals in process and Home's Upcoming Events read the same dates, so they agree.

**Sample data (version 21).** The sample purchases under contract (Example Crossroads Logistics, and the joint venture's Example Ironworks Distribution Center) have every milestone dated. Their eleven added dates are worked out from the dates the deal already holds (LOI 15 days before the P&S; title objections 20 days into due diligence; the reports 4 and 3 days before due diligence ends; IC approval 5 days before; loan application 5 days after the P&S, commitment 7 days after due diligence ends, rate lock 16 days before the loan closing; insurance bound 7 days before closing), and the automatic load adds them only where a date is blank. A sample sale in process gets its listing date and, under contract, its estoppels and IC approval dates the same way. A deal or sale of your own is never touched.

**Checked in** `tests/node/calendar122.test.cjs` (54 checks: the milestones, the sample dates, the month grid, the list, the tie to Home's events), `tests/e2e/calendar122.e2e.cjs` (the three views on a computer and a phone, a date typed in Pipeline showing on the calendar, Home's Deals in process) and `tests/e2e/sampleSync.e2e.cjs` (the sample dates as saved).

**Changed in 1.2.6 (you asked on 11/30: "the closing calendar sits under acquisitions, even though it covers acquisitions and dispositions"; "yes, show in both places").**
- **Closing Calendar is the last tab of Acquisitions and also the last tab of Dispositions.** It is one calendar, not two copies.
- **Purchases or sales.** Three buttons at the top: **All**, **Purchases** and **Sales**, each with its count. Opened from Acquisitions the calendar starts on Purchases; opened from Dispositions it starts on Sales; opened from Home's **Closing calendar** link it starts on All. The count line always counts every deal, and Add event offers every deal whichever is showing. The exports hold what is showing.
- Checked in `tests/node/calendar122.test.cjs` and `tests/e2e/calendar122.e2e.cjs` (it opens on purchases in one and on sales in the other; All is one tap away).

**Changed in 1.2.5 (you asked on 11/30).**
- **Last tab.** Closing Calendar is the last tab of Acquisitions (it was right after Pipeline).
- **Add event.** The button at the top adds a date of your own: an event name, a date, and **the purchase or sale it belongs to, which is required**; with no deal chosen the event cannot be saved, and the form says why. The event is kept on that deal (the pipeline deal for a purchase, the sale for a sale) and shows with the deal's own milestones under **Other dates**, in all three views, in the exports, on Home's Deals in process and in Upcoming Events. **Remove** takes it off. With no purchase or sale in process the button is greyed, because there is nothing to add an event to.
- **Done.** Under **By deal** each dated milestone has a **Done** tick. Until 1.2.5 the calendar ticked a date simply because it had gone by. Now a date that has passed and is not ticked shows **past due**, and the deal's card counts them; ticked, it is struck through and is no longer past due. You said a passed date should count "only if [it is] still open". **The tick is the same record as Home's "Completed":** tick it here and it leaves Home's Past Due; mark it Completed on Home and it is ticked here.
- **Past, not past due.** A date that records something that happened (P&S signed, due diligence starts, loan closing, deal closing, LOI signed, listed for sale) is never past due once it has gone by, on the calendar or on Home.
- **Sample data (version 24):** each sample purchase in process has one such event (a site walk with the lender, ten days before its due diligence ends), and each sample sale in process a broker's tour two weeks after it was listed.
- **Checked in** `tests/node/calendar125.test.cjs` (21 checks, including that the calendar calls a date past due exactly when Home does) and `tests/e2e/loans125.e2e.cjs`.

**How this works, Closing Calendar (in Acquisitions and in Dispositions) (the link under the page's heading, since 1.3.2).** Every dated milestone of the purchases and sales in process, on one calendar.
- Purchases are Pipeline deals at LOI or Under contract. Sales come from Assets for Sale, from listing through closing.
- Each date is typed on the deal: Pipeline, Contract dates, for a purchase; Assets for Sale for a sale. A blank date is left off.
- All, Purchases and Sales choose what shows. Opened from Acquisitions the calendar starts on Purchases; opened from Dispositions it starts on Sales.
- Month, List and By deal are three views of the same dates. Export Excel and Export PDF hold what is showing.
- Add event adds a date of your own. It must belong to a purchase or a sale.
- Under By deal, tick Done on a date. A date that has passed and is not ticked shows past due, unless it records something that happened, such as P&S signed.

### 7.72 The detailed Underwriter, part 1: the NOI (`lib/underwriterDetail.js`, `lib/noiOverride.js`, version 1.2.3)

**Quick and Detailed.** The Underwriter's card has a switch. **Quick** is the model of §7.2: a Year 1 NOI you type, grown at one rate. **Detailed** builds a NOI for each year of the hold from the rent roll, the leasing assumptions and the expenses, and the model of §7.2 then runs on those years instead of the typed figure. Switching to Detailed keeps the NOI you typed (it is shown as the seller's figure, and it comes back if you switch to Quick). Until the rent roll has at least one paying lease, the typed NOI still drives the model.

**The build-up, month by month from the acquisition date.**
- **A lease in place** pays its rent per square foot, stepped up by its bump on each anniversary of its start date, through the month it expires. A unit with no tenant or no rent is vacant.
- **When a lease expires** the space rolls on **blended** terms, the usual expected-value method: with renewal probability *p*, each term is *p* × the Renewal column + (1 − *p*) × the New tenant column. Downtime is rounded to whole months and the lease term to whole months. The new rent is the **market rent of the month the new lease starts** (market rent today grown monthly at the market growth rate), with the blended bump each year after. **Free rent** is the blended number of months of the new rent. **Tenant improvements** are the blended dollars per square foot × the unit's square feet; the **commission** is the blended percent of the new lease's rent over its whole term. Both are charged in the month the lease starts. The space rolls again each time that lease ends.
- **A vacant unit** leases in the month you set (counted from closing) on the New tenant column, with no further downtime.
- **Expenses.** Each line is its amount today grown at its own rate from year 2. **Property taxes** follow the seller's bill until the reassessment year; from then they are the purchase price × the tax rate you type, grown at the tax growth rate. A change to the purchase price moves them.
- **Recoveries**, by lease type. **NNN:** the tenant pays its share (its square feet ÷ the building's) of the expenses marked "billed back". **Modified gross:** its share of the increase in those expenses over the lease's first year. **Gross:** nothing. An optional **cap** limits a lease's recovery to its first year's amount grown at the cap rate. A tenant in a free-rent month still pays its recoveries. Vacant space pays none, which is how a tax increase "falls on the vacant bay".
- **General vacancy** = the general vacancy percent × potential income (rent, recoveries, and vacant space at market rent), **less the vacancy already in the rent roll**, never below zero. So an empty unit is not counted twice.
- **NOI of the year** = base rent − free rent + recoveries − general vacancy − expenses. This is **before the property management fee**, which the model takes from the Underwriter's own fee setting exactly as in Quick (§7.2).

**Into the models (`lib/noiOverride.js`).** The years are saved on the deal as `noiByYear`, with tenant improvements and commissions as `leasingCostsByYear`. Both models read a year's NOI from one function, `overrideNoiGross`: the Underwriter's (§7.2) and the asset model (§7.7), which a linked deal's other tabs use. So the two agree in every year. Leasing costs come out of cash flow below NOI in the year the lease starts. The Year 1 NOI and the growth rate the years imply are kept as well, so everything that moves them still works on a detailed deal: Return Stress Testing's vacancy shock scales every year, and a change in the growth rate (the sensitivity grids, the rent shock) tilts the later years by the difference.

**Property.** Total square feet, number of units, unit size and occupancy today are **counted from the rent roll** once there is one, so they cannot disagree with it; before that they are the pipeline deal's. Average remaining lease term is weighted by rent, as of today. Building and site facts are the pipeline deal's (§7.35); for a deal that is not in the pipeline they are kept with the underwriting. **What the price means:** price ÷ square feet; the model's Year 1 NOI (after the management fee) ÷ price, beside the seller's NOI ÷ price; price ÷ units.

**Built in 1.2.4 (part 2, below):** capital projects by year and reserves, the debt structure and sizing tests, the exit on forward NOI, detailed sensitivities and break-evens; and handing the rent roll to the asset's Rent Roll tab when the deal closes (today the closed asset keeps the built-up NOI by year, so its returns are unchanged, but not the unit-by-unit rent roll).

**Sample data (version 22).** Every sample pipeline deal has its property details. One, **Example Canyon Flex** (at LOI), has a detailed underwriting: five bays cut from its 36,000 square feet (the last vacant), rents that add up to the NOI the pipeline holds for it, lease dates running from its closing date, three expenses per square foot and a tax reassessment at 1.10%. Its NOI is worked out by the Underwriter's own function. The automatic load adds both, only where they are missing.

**Checked in** `tests/node/underwriter123.test.cjs` (57 checks, each figure against arithmetic done by hand: a re-let lease's rent, free rent, tenant improvements and commission; recoveries by lease type and under a cap; the reassessment; general vacancy; the Underwriter's model and the asset model agreeing in every year), `tests/e2e/underwriter123.e2e.cjs` (the five sub-tabs on a computer and a phone, an edit to a rent moving the NOI, Quick and back, the pipeline deal's details edited from both places, and what is saved) and `tests/e2e/sampleSync.e2e.cjs` (the sample data as saved).

### 7.72 (part 2) The detailed Underwriter: capital, debt and exit (`lib/underwriterDetail.js` `detailTerms`, `lib/quickUnderwrite.js`, `lib/underwriterHandover.js`, version 1.2.4)

Three more sub-tabs on the Detailed card. They change the model only in Detailed; in Quick every figure is as it was, and a deal detailed in 1.2.3 gives the figures it gave until one of the three is filled in.

**Capital.**
- **Projects.** Each has a name, a type, the **year** it is done, a **budget**, and who pays: the **loan** or **equity**. The capital budget the model uses is the list's total (the single Capex box under the card gives way to a note while there is a list). With no list the single Capex figure is used, as before.
- **Paid by the loan:** the project's budget is held back inside the loan at closing and drawn evenly over the twelve months of its year. Interest runs on each draw from the middle of its month, so a project drawn through a year carries interest on half its budget that year and on all of it afterwards. The loan balance grows by each draw.
- **Paid by equity:** counted in the equity at closing. **Equity at closing = price + closing costs + origination fee + rate cap + the whole capital plan − the loan.** (The whole plan is counted at closing whether a project is in year 1 or later; this is the conservative reading and it is what the asset model does.)
- **Capital reserve** = dollars per square foot × the rent roll's square feet, taken from cash flow **below NOI** every year. It does not lower NOI, so it does not lower the sale price.
- **Leasing costs** shown on the tab are the Leasing sub-tab's (tenant improvements and commissions), charged in the year each lease starts (part 1).
- The list is written on the deal in the asset model's own shape, so the **Asset Business Plan's capital plan** carries the same projects once the deal is an asset (§7.67).

**Debt.**
- **Rate type.** *Floating*: SOFR from the curve, limited by the rate cap, plus the spread (as Quick). *Fixed*: the rate you type, every year; no rate cap is bought, so the cap's cost drops out of the equity and the cash flow.
- **Interest-only** for the years you type, then the **amortization**: each year's payment is worked out on the balance over the amortization period that remains, at that year's rate. Amortization 0 means interest-only for the whole hold.
- **Origination fee** = percent × the loan, paid at closing (in the equity).
- **Sizing tests.** The loan is the **smallest** of:
  - *Loan to value:* price × the limit.
  - *Debt service coverage:* Year 1 NOI ÷ (the loan constant × the minimum coverage). The loan constant is the year 1 rate when the loan has an interest-only period or no amortization, else the amortizing payment per dollar of loan.
  - *Debt yield:* Year 1 NOI ÷ the minimum debt yield.
  The NOI is after the property management fee. A test left blank is not applied. The test that sets the loan is marked **Sets the loan**; the figure at the right of each test is this loan's own in year 1.
- The rate cap, the loan term and its extensions stay with the Underwriter's loan settings under the card.

**Exit.**
- **Sale price = the exit NOI ÷ the exit cap rate.** The exit NOI is, by your choice, the NOI of **the year after the sale** (the buyer's first year; the build-up runs one year past the hold to give it) or of **the final year of the hold** (as Quick). A new detailed underwriting starts on the year after; one made in 1.2.3 stays on the final year until you change it. NOI here is after the property management fee.
- **Break-even occupancy, year 1** = (operating expenses + management fee + debt service) ÷ potential income, where potential income is every square foot paying: rent in place, recoveries, and vacant space at market rent.
- **Exit cap where the IRR is your target** (10% unless you type another): found by running the model at cap rates between 0.5% and 30% until the IRR equals the target. A higher exit cap than this and the deal misses the target. "No exit cap gives that return" when none in that range does.

**Returns by exit cap rate** (under the card, in Quick and Detailed; you asked on 11/30 for "the performance impact that different cap rates have", "from 4 to 7%", with the base case clearly highlighted). One row for each exit cap from 4.0% to 7.0% in steps of 0.5: IRR, equity multiple, sale price and profit, each from the whole model run at that cap with everything else unchanged. The deal's own exit cap is the highlighted **Base case** row; if it is not one of the steps (6.75%, say) it gets its own row, in order. It replaces the grid of NOI growth against exit cap, whose growth rows you found hard to follow.

**The asset model agrees.** `toMainInputs` writes the same terms in the asset model's own fields (the project list and its loan-funded part, the reserve, the fixed rate, the interest-only period, the origination fee, the sizing tests and the forward exit), and the tests compare the two models year by year: loan, equity, debt service, loan balance, draws, sale price and IRR. The asset's **Cash Flow** tab and **Asset Summary** show the reserve on its own line, **Capital reserve**.

**At closing: the rent roll becomes the asset's (`lib/underwriterHandover.js`).** When a pipeline deal with a detailed underwriting is converted to an asset, each unit of the underwriting's rent roll is written as a unit of the asset: tenant, square feet, rent, lease start and end, months remaining from the closing date, rent bumps and lease type, with the Leasing sub-tab's rollover assumptions (renewal probability, downtime, free rent, tenant improvements, commissions, new lease term). A unit with no tenant is vacant at the market rent. The asset's **Rent Roll**, **Leases** and the other unit tabs then start from what was underwritten. **The asset's returns do not move:** its NOI stays the year-by-year build-up it was underwritten on. It is done once, and never over units the asset already has.

**Decided while building, for you to overrule:** equity for the whole capital plan is counted at closing (not in each project's year); the loan holds back capital projects only (a holdback for leasing costs comes with the loans release, where the loan documents state the holdbacks); the reserve is a flat amount each year.

**Sample data (version 23).** Example Canyon Flex's detailed underwriting gets a capital plan cut from its square feet (a roof, paving and the vacant bay's office paid by the loan; lighting paid by equity), a $0.15 reserve, a 1.00% origination fee, sizing tests of 1.25x coverage and an 8% debt yield, and the exit on the year after the sale. It loads by itself.

**Checked in** `tests/node/underwriter124.test.cjs` (48 checks by hand arithmetic: the draws and their interest, the fixed rate, the amortizing payment and balance, each sizing test, the forward exit, the table, the break-evens, the hand-over) and `tests/e2e/underwriter124.e2e.cjs` (the three sub-tabs, the table and its Base case row on a computer and a phone, what is saved, and the asset model against it).

### 7.73 Setup as a page, and the firm's data for administrators (`components/SetupPage.jsx`, `lib/roles.js`, version 1.2.4)

**Since 1.3.1** the page has tabs and the roles have new names (Admin, User, Read Only, and Developer): see §7.113. What follows is the 1.2.4 description, kept for the record.

You found on 11/30 that the Setup button "just displays the change log": it opened a row of buttons above whatever tab was showing, and that tab stayed underneath. You also found the **⋯** button at the end of the bar confusing, and said its three functions are for site administrators only.

- **Setup is a page.** The white **⚙ Setup** button (the last area of the ☰ menu on a phone) opens it in place of the tab you were on. Three sections:
  1. **Assets and portfolios:** New asset, New Portfolio Setup, Edit asset…, Edit portfolio….
  2. **Uploads and records:** Upload rent roll, Upload Yardi actuals, Import valuations, Record capital activity, New report. Each opens the tab where it is done.
  3. **Firm data and people** (marked *Administrators only*): **Database and people…** (who can open your firm's data), **Download backup**, **Restore from backup…** (in red, with its warning: it replaces all of your firm's data for everyone, and a backup of the current data downloads first), and the **Sample data (test)** menu.
- **Administrators only.** The third section, and every button in it, is shown only to a person whose role is administrator. An editor or a viewer sees two sections and a line saying the firm's administrators look after the rest. Before 1.2.4, Download backup was open to every signed-in person and Database and people to everyone signed in.
- **The ⋯ button is gone.**
- **Sign out** has its own button for everyone: beside the saved time under the bar on a computer, the last line of the ☰ menu on a phone. It saves your changes first, as before.
- **Administrator** is the on-screen name of the role that was shown as "owner" (in the database panel, when adding a person, and in messages). The database still stores the role as `owner`; nothing in your firm's data changed and there is no database script.

**Checked in** `tests/e2e/setup124.e2e.cjs` (an administrator, an editor, a viewer and a phone: the sections each sees, the buttons working from the page, the backup downloading, the role's name, Sign out in reach, the page fitting a phone).

### 7.74 Loans: recourse, guarantees and crossed loans (`lib/loanRecourse.js`, `components/LoanRecourse.jsx`, version 1.2.5)

From your six answers and the mockup you approved on 11/30 ("yes to all"). None of this changes a return: it records what the loan asks of the people behind it, and shows it wherever the loan is shown.

**Where.** **Debt** tab (one asset), under the loan agreement panel: **Recourse and guarantees**. **Portfolio Debt**: the card **Recourse and guarantees by loan**. **Assets for Sale**: a **Crossed loan** line at the top of a sale's card. **Reports → Risk report (internal)**: the section **Recourse and crossed loans**.

**What is held on each loan.**
- **Recourse:** *Non-recourse* (the guarantor answers only for the standard bad boy carve-outs: fraud, misappropriation, waste, voluntary bankruptcy), *Partial recourse*, or *Full recourse*.
- **The guarantor answers for:** nothing beyond the carve-outs when non-recourse; **the whole loan** when full recourse; when partial, **the dollar amount typed, or else the percent × the loan**. The loan is the asset's loan amount (the Debt tab's figure), on every screen.
- **Bad boy (carve-out) guarantee, given by:** the *GP entity*, the *GP Principal* (a named person), or *both*. The names are kept.
- **Other guarantees:** completion, payment / carry, and environmental indemnity; each yes or no, with who gives it.
- **Guarantor covenants:** minimum net worth and minimum liquidity. They are held for reference. There is no reminder yet (reminders come with workflow, 1.3).
- **Crossed with:** the other assets of the **same portfolio** whose loans are crossed with this one, and how: cross-default, cross-collateral, or both. **Crossing is two-way:** stated on one loan, it shows on both. An asset of another portfolio cannot be crossed.

**From the document, or by hand.** A term sheet or loan agreement on **Documents** is read by Claude; the review shows each term with the sentence of the document it came from, and you tick the ones to apply (as for every other loan term, §7.28). A term applied that way shows **From the loan agreement** (or **From the term sheet**) with the document's own words beneath it. With no document, press **Enter by hand** on the Debt tab and type the same fields; those show **Entered by hand**. A term read from a document and then typed over becomes Entered by hand, and its quote is dropped, because the words no longer describe it. A document names the properties a loan is crossed with; they are matched to the portfolio's assets by name.

**Portfolio Debt.** One row a loan: recourse, what the guarantor answers for, who gives the bad boy guarantee, the other guarantees given, the two covenants, and **Crossed: …** where it is crossed. Above the rows:
- **Recourse to the guarantor** = the sum of what the guarantor answers for on the partial and full recourse loans.
- **Tightest net worth covenant / tightest liquidity covenant** = the largest minimum any loan sets, with that loan's name. A guarantor who meets it meets every loan.
- **Crossed loans** = how many loans are crossed, in how many pairs.

**A sale.** When the asset's loan is crossed, its sale card says which loan it is crossed with and that selling it needs the lender's release and may need a paydown of the other loan.

**The risk report.** Two lines: recourse to the guarantor (the amount, on how many of the loans, and the net worth and liquidity the guarantor must hold to meet every loan), and the crossed pairs.

**The sample loan documents** state these terms. The loan agreements of **Airport Flex Park** and **Route 9 Small Bay** have a new section 6, *Recourse and guaranties*: non-recourse with carve-outs; the guarantors, Example Fund GP LLC (the fund's GP entity) and Jordan Example, an individual (fictional); a completion guaranty by the GP entity; no payment guaranty; an environmental indemnity by both; and a net worth of $15,000,000 and liquid assets of $1,500,000. The app reads them from the documents, as it does every other term of those loans.

**Sample data.** All nine Model Fund I loans have their terms. Two are read from their loan agreements. The other seven have no loan agreement in the sample set, so theirs are entered the way a person would type them, with the guarantors and covenants the two agreements state: **Lakeshore Service Center** is partial recourse (25% of its loan, with a payment guarantee); **Ridgeway Trade Center** and **Canal Street Workshops** (both Gulf Coast Capital loans) are crossed, cross-default and cross-collateral. It loads by itself, and only onto a sample loan that has no terms.

**Checked in** `tests/node/loans125.test.cjs` (32 checks: each recourse amount by hand, the three choices of guarantor, two-way crossing within a portfolio, the tightest covenants, the document's terms applied with their quotes, a typed-over term, the sample data against the documents and the fund, and the same figures on Portfolio Debt and the risk report) and `tests/e2e/loans125.e2e.cjs` (the Debt tab from a loan agreement and by hand, typing a change, Portfolio Debt, a sale, the risk report, and a phone).

### 7.75 "How this works" on nine more tabs (`lib/howItWorks.js`, `components/HowThisWorks.jsx`, version 1.2.6)

You asked on 11/30 for the **ⓘ How this works** link that Home has on the Underwriter, Portfolio Impact, Distribution Analysis, Return Stress Testing and Sell/Hold Analysis, and then on every Finance tab. Each of those tabs now has one short line under its heading and the link beside it; the link opens the rules below and **Hide** closes them. GP Partners and Total Economics already had the link and keep their own wording. The notes are held in one file and printed here word for word; a test fails if the screen and this section differ.

**Underwriter** (the full rules are in §7.2). A deal's returns from its NOI, its loan and its sale.
- NOI: Quick takes year 1 NOI and a growth rate. Detailed builds each year from the rent roll, leasing assumptions and expenses.
- Loan: the smallest of the loan-to-value limit and, in Detailed, the debt service coverage and debt yield tests. Floating is SOFR (limited by the rate cap) plus the spread; fixed is the rate you type.
- Equity at closing = price + closing costs + loan fees + rate cap + capital plan − the loan.
- Sale price = exit NOI ÷ exit cap rate, less sale costs and the loan payoff.
- IRR and equity multiple are worked out on the equity in and each year's cash to equity, sale included.
- Returns by exit cap rate reruns the whole model at each cap rate from 4.0% to 7.0%; the deal's own exit cap is the Base case row.

**Portfolio Impact** (the full rules are in §7.37). What a portfolio looks like with a pipeline deal in it, before you buy it.
- Choose the portfolio and tick the candidates: pipeline deals not yet in a portfolio. Nothing changes the portfolio until you press Add to fund.
- With vs. without: the portfolio's IRR and multiple (gross and net to investors), GP promote, equity, dry powder, largest tenant and state shares, loan to value, and each limit before and after. New breaches are in red.
- Compare candidates ranks each deal alone by its effect on the net investor IRR.
- Break-even price is the highest price at which the portfolio's net investor IRR stays at or above its target with no new breach.
- A saved scenario is frozen with its inputs, results, who saved it and when.

**Distribution Analysis** (the full rules are in §7.34). How much the portfolio can distribute for a quarter, and how it splits.
- Asset cash: each asset's cash at quarter end (uploaded from Yardi, typed, or the model's projection), less lender reserves, committed tenant and capital costs, and 3 months of operating expenses kept back.
- Portfolio cash: the portfolio's own cash less 6 months of its expenses, then any repayment the subscription line requires.
- Distributable cash = asset cash + portfolio cash available − the subscription line repayment.
- The distribution (a percent of distributable cash or an amount) is split between investors and the GP by the portfolio's waterfall.
- Yield = the investors' distribution × 4 ÷ their contributed capital, and ÷ their net asset value.

**Return Stress Testing** (the full rules are in §7.18). How the returns move when things go worse than planned.
- Each slider worsens one input and reruns the asset's model: vacancy, rent or NOI growth, interest rate, exit cap, operating expenses, and construction, tenant and capital costs.
- Base case figures are in grey; stressed figures are in colour.
- On an asset with a rent roll, added vacancy takes that many points of gross rent each year, on top of the vacancy its leases already produce; on an asset without one it is added to the vacancy rate, and renewals and downtime worsen to match.
- A rate increase is added to the spread (floating) or to the fixed rate.
- The portfolio effect reruns the stressed asset's cash flows inside its portfolio and recomputes the portfolio's IRR.

**Return Stress Testing, "How unusual is this stress?"** (the full rules are in §7.47; 1.2.12). How likely a stress like this is in any one year.
- Each factor you move shows the odds of a move that large or larger in one year, in the direction that hurts: its size is divided by that factor's standard deviation (a typical one-year move) and read off a bell curve.
- Up to 1 standard deviation is Plausible (about 1 year in 6, or more often); over 1 and up to 2 is Unlikely (down to about 1 year in 44); over 2 is Highly unlikely.
- A return this bad or worse: 2,000 years are simulated with the factors moving together as they tend to, the asset's model is run for each, and the odds are the share of those years whose IRR is as bad as the stressed case or worse. It is worked out again by itself when you move a factor.
- These moves all together: the share of 100,000 simulated years in which every factor you moved is at least as far out as you set it. One move alone shows its own odds.
- The two answers often differ by a lot: the exact stress can be rare while many other mixes of moves do the same damage to the return.
- A standard deviation comes from the best history there is: the asset's submarket in your Market Data, then its metro, then its market from a data service you have uploaded, then a national public series, then a default, blended by years of data (Market Data, History for stress testing). You can change any of them in the table.
- The odds assume moves follow a bell curve. Property markets have bad years more often than that, so read them as a guide.

**Sell/Hold Analysis** (the full rules are in §7.23). Sell now, hold, or refinance and hold, compared on the same footing.
- Value on the decision date = NOI over the next 12 months ÷ the cap rate. Net proceeds = value − sale costs − the loan balance.
- Sell now: the net proceeds today.
- Hold to year n: the cash flows after the decision date, then a sale valued the same way.
- Refinance and hold: a new loan sized to the lower of loan to value and debt service coverage repays the old one; any cash out is paid on the decision date.
- Forward IRR treats today's net proceeds as the money invested by holding. It is compared with the portfolio's hurdle.

**GP Economics** (the full rules are in §7.49). What the GP side earns: its return on invested capital and its share of the promote.
- Promote: what the portfolio's waterfall pays the GP beyond its capital's own share. It is a capital gain, counted in the year each asset is sold.
- Co-invest profit: the GP's return on its own capital at its share, also counted when an asset is sold.
- Shown in total, then split by GP party, using each party's share of the GP capital and of the promote.
- The parties, fees and promote split come from each portfolio's terms (Edit Portfolio, step 2, Parties and economics).
- Where a portfolio has actual capital activity, actuals are used to date and the model after that, as on Portfolio Return.

**Operator Economics** (the full rules are in §7.55). The operator's fee revenue, fee by fee and portfolio by portfolio.
- One row a portfolio: asset management, property management, construction management and acquisition / disposition fees, then Total fees.
- The last row, All portfolios, totals each fee.
- A fee paid to an outside provider (outsourced property or construction management) is nobody's revenue here and is shown separately.
- Revenue Yield = fee income over the portfolio's life ÷ committed capital.
- The operator's share of the promote is on Total Economics, not here.

**Checked in** `tests/node/release126.test.cjs` (each of the nine tabs has a note; the manual carries each word for word) and `tests/e2e/how126.e2e.cjs` (on a computer and a phone: the link is under each heading, opens every line of the note, Hide closes it, and it fits a phone).

### 7.76 IC memos made by the app (`lib/icMemo.js`, `lib/icMemoSale.js`, `components/IcMemoPage.jsx`, version 1.2.6)

From the mockup you marked up on 11/30 (`docs/mockups/ic_memo_126_*`) and what you said that day: "The memo should have clear heading at the top. There will be: Preliminary Acquisition IC Memo, Final Acquisition IC Memo, Preliminary Disposition IC Memo, Final Disposition IC memo." The Preliminary and the Final have the "same" sections; "call out the sections that are not finalized"; "the Preliminary Acquisition memo should display the various loan quotes received and make a suggestion on which to pursue."

**Where it starts.**
- **A purchase:** Acquisitions → Pipeline → **IC memo** on the deal (beside Underwrite). The link shows the number of memos the deal has.
- **A sale:** Dispositions → Assets for Sale → open the sale → **IC memo**.
- Either opens the deal's **IC memos** page, with **← Back** to where you came from.

**The page.**
- **New Preliminary … memo** and **New Final … memo** make a memo of that kind. A second one of the same kind is version 2, and so on; earlier ones are kept.
- **Memos** lists them: the kind, the version, started or issued and when, Draft or Issued, and the committee's decision once recorded.
- Tap a memo to read it underneath.

**The memo.**
- **The heading** is the memo's kind, the largest text on the page, with the property and its city under it, then "Draft as of" or "Issued", the date and the version.
- **Not finalized.** A box under the heading lists every section that is not final, each with the reason ("The purchase and sale agreement is not signed: the price, deposit and dates can still change."). The same sections carry a **Not finalized** mark on their own headings. When nothing is open the box is gone.
- **Leave out** on a section's heading removes it from this memo; **put back** restores it.
- **Wording drafted by the app** is in a blue box: the recommendation, the market commentary, the loan suggestion and the risks. The app writes it from the deal's figures; type over it and it is yours ("Your wording."), with **Back to the app's draft** to undo. The app has no live link to Claude yet (that comes with Chat), so nothing here is written by Claude and no figure is ever typed by anyone: figures sit in tables under the wording and come straight from the app.
- **PDF** and **Word**. The PDF has the heading, the not-finalized list, every section, the unit diagram and your pictures. The Word file (.docx) is plain headings, paragraphs and tables so every line can be edited; it names the pictures rather than holding them. A printed memo carries the address and a Google Maps link in place of the map (Google's free map cannot be printed, as on the Asset Business Plan's PDF).
- **Issue this memo** freezes it: its sections as they read that day, the date and who issued it. From then on it reads the same whatever the underwriting or the offers do later. A draft can be deleted; an issued memo cannot.
- **The committee's decision** is recorded on an issued memo: Approved, Approved with conditions (with the conditions) or Declined, and the date. When a **Final** memo is approved, that date fills the deal's **IC approval** date (the Closing Calendar's milestone) if it is blank. A Preliminary approval does not.

**The acquisition memo's sections** (sixteen; seventeen in the Preliminary, which adds the loan quotes):

| Section | Where it comes from | Not finalized while |
|---|---|---|
| 1. Recommendation and the ask | Drafted; the price, equity, loan, IRR and multiple are the Underwriter's | The deal has no underwriting |
| 2. Deal summary and key terms | Price and closing costs from the Underwriter; the dates from the Pipeline deal's Contract dates | The P&S is not signed |
| 3. Current owner | The Pipeline deal's Seller and Source | No seller is entered |
| 4. Property | The Pipeline deal's description (size, units, year built, clear height, loading, office, parking, leased) | The description is incomplete |
| 5. Pictures | Your photos, added with **Add pictures** (up to six are shown) | There are none |
| 6. Map | The Google map of the address | There is no address |
| 7. Diagram of all the units | Each unit of the Detailed Underwriter's rent roll, drawn to its share of the building and coloured by when its lease ends (within 12 months of closing, 12 to 24, later, vacant) | There is no rent roll |
| 8. Tenant roster | Each tenant, its **SIC code**, square feet, share of the rent and lease end | A SIC code is missing or is only the app's suggestion |
| 9. Rent roll: in place and planned | Each unit as it is beside what the underwriting plans for it | The deal is in Quick mode |
| 10. Market and comps | The firm's comparable sales in the same state and the same city or submarket (the six most recent); the comparison is drafted | No comparable sale is on file |
| 11. Capital plan | The Detailed Underwriter's projects: year, budget, paid by the loan or equity; and the reserve | There is no project list |
| 12. Underwriting and returns | The Underwriter's figures and its returns-by-exit-cap-rate table, base case marked | Quick mode, or no underwriting |
| 13. Expected cash flows | Each year, in thousands: NOI, debt service, leasing costs with fees, reserve and rate cap, the sale net of costs and the loan, and the cash to equity | No underwriting |
| 14. Loan quotes received (Preliminary only) | The quotes on this page, each run through the Underwriter, with the suggestion | No quote is entered, or no lender is chosen |
| 15. Debt | The chosen lender's quote run through the Underwriter; with none chosen, the Underwriter's own loan | No lender is chosen, or its commitment is not in (the deal's Loan commitment date) |
| 16. Risks and mitigants | Drafted from the figures (below) | — |
| 17. Portfolio impact | The Portfolio Impact tab's own run: the portfolio with this purchase and without it | The deal is not underwritten in a portfolio |

- **Planned rent roll.** For a vacant unit: "Leased in month *n* at $*market*" (the Leasing tab's lease-up month and market rent). For a lease that ends within the hold: "Renew or re-lease *month/year* at $*market* (*x*% renewal)". Otherwise "In place, *x*% bumps".
- **SIC code.** New in the Detailed Underwriter's **Rent roll** sub-tab: a four-digit **SIC** box beside each tenant. With none typed, the memo shows the app's suggestion from the tenant's name and says it is a suggestion. At closing the code goes to the asset's unit with the tenant.
- **Risks drafted from the figures:** leases ending in the first year (with their share of the rent); vacancy at closing; a tenant paying 25% or more of the rent; the IRR at an exit cap half a point higher, and a note when the exit cap is below the going-in cap; capital work in year 1; debt service coverage under 1.25x; a floating rate, with or without a cap; a recourse loan; a hold that runs past the loan's first term. Each is a sentence you can edit, cut or add to.

**Loan quotes** (on the purchase's memo page; kept on the Pipeline deal).
- **Add quote:** the lender, the loan (a percent of the price, or an amount), floating (spread over SOFR) or fixed (the rate), the term, interest-only years, the origination fee, and recourse (non-recourse, partial or full). A quote needs a lender, a loan and a rate before it can be saved.
- **Each quote is run through the Underwriter** with everything else unchanged, and shows its loan, IRR and multiple.
- **The suggestion** is the quote with the highest IRR, except that a non-recourse quote within 1.0 point of the best is preferred to a recourse one. The reason is written out ("Demo Life Co is suggested: it gives the highest IRR…"). It is a suggestion: **Choose** marks the lender you are going with, and the Debt section then shows that quote.
- In **Quick** mode the Underwriter has no fixed rate, interest-only period or origination fee, so quotes are compared on amount, spread, term and amortization and the memo says so. Turn on Detailed for the rest.

**The disposition memo's sections** (thirteen; Market and comps was added in 1.2.40, see §7.111): Recommendation and the ask; The offer and its key terms (the chosen offer, or the best net proceeds if none is chosen, with every offer side by side); Property; Pictures; Map; Diagram of all the units; Tenant roster; What we did (bought, price, time held, equity, capital plan, NOI at purchase and today); Returns: sell now or hold (this sale against the underwriting, with the Sell/Hold Analysis rows when they are passed in); Market and comps (this sale, then the comparable sales on file); Debt (the payoff, recourse, and whether the loan is crossed); Proceeds and distributions (price less sale costs less the loan payoff, then the split between investors and the GP by the portfolio's waterfall); Risks, and the portfolio after the sale.
- **Ties out.** The price, net proceeds, IRR and multiple are the Offers tab's (`offersCompared`), the payoff and proceeds are Assets for Sale's (`netProceeds`), the split is `saleDistribution`.
- **Not finalized while:** no offer is entered; no offer is chosen; the P&S is not signed; the loan is crossed with another (the lender's release is needed); there are no pictures; a SIC code is unconfirmed.

**Where a memo is kept.** On the Pipeline deal (a purchase) or on the sale, in your firm's data, with everything else. It is not a file in the Library: the PDF and Word files are made when you press the button.

**Decided by Claude while building, for you to overrule.**
- The wording is drafted by the app, not by Claude (the mockup said Claude). Claude can draft it once Chat is in the app.
- Pictures for a purchase are kept on the deal's underwriting, so they carry to the asset at closing.
- The map prints as an address and a link. A printed map image needs a paid Google key.
- "Planned" is the underwriting's plan for each unit, not a full rent roll at the end of the hold (your answer to question 8: yes to the recommendation).
- An approved **Final** memo fills the IC approval date; a Preliminary one does not.
- The suggestion's margin for preferring a non-recourse loan is 1.0 point of IRR.

**Sample data (version 25).** Example Canyon Flex has three fictional loan quotes (a bank, a credit fund with full recourse, a life company at a fixed rate) and a draft Preliminary Acquisition memo; its four tenants have SIC codes; each sample sale with offers has a draft Preliminary Disposition memo. The sample underwritings' exit cap is 5.00% (it was 4.00%, the Underwriter's own starting figure, which is unchanged for your own deals), so the base case sits inside the returns table. All of it loads by itself.

**Checked in** `tests/node/release126.test.cjs` (the four headings; the sections; every figure against the Underwriter and the Offers tab to the dollar; the cash flow lines adding up; the suggestion and its rule; what is not finalized and why; issuing and the decision; the Word file's text) and `tests/e2e/memo126.e2e.cjs` (on a computer and a phone: the quotes, both acquisition memos, the sale memo, the wording edited and saved, the PDF and Word files downloaded, issuing, the decision, the IC approval date).

### 7.77 An offer letter's key terms to call out (`lib/dispositionApply.js`, version 1.2.6)

You asked on 11/30: "Can we display any key terms in the offer letter that should be called out? This will be important when we build the IC memo." and "create mock up offer letters for all offers received."

- **What they are.** The terms of a buyer's offer letter that are not the price, deposit or dates but that the committee should know: a right to extend due diligence, a closing condition, an assignment right, a credit, a financing contingency, anything unusual. Each is held with **the letter's own words**.
- **How they get there.** When Claude reads an offer letter (Offers → the offer's document → Review with Claude), its abstract lists them as `key_terms` (each a term and the sentence that states it). **Apply** offers a row, **Key terms to call out**, ticked when the offer does not have them; applied, they are on the offer.
- **Where they show.** On the **Offers** tab, a box under the offers table lists each buyer's key terms with the letter's words. In the **sale IC memo**, the offer section has a table of them for the offer the memo recommends.
- **Sample offer letters.** Each of the three sample offers (Route 9 Small Bay, Harbor Light Industrial, Mill Creek Business Park) has its fictional offer letter, rewritten with an "Other terms" section: a right to extend due diligence by 15 days for an additional deposit (half the offer's own deposit), tenant estoppels from 75% of the leased area as a closing condition, and assignment to an affiliate; the financed buyer's financing contingency is a fourth. The sample offers carry them, read by the app's own apply function.

**Checked in** `tests/node/release126.test.cjs` (each letter states its terms in its own words; the sample offer holds exactly those; the extension deposit is half the offer's deposit; reading a letter offers the row and applying it stores the list; the sale memo lists them) and `tests/e2e/sampleSync.e2e.cjs` (saved on each sample offer).

### 7.78 A sold asset is locked (`lib/soldLock.js`, `components/SoldLockBar.jsx`, `supabase/release_1_2_7.sql`, version 1.2.7)

From the mockup of 12/1 (`docs/mockups/v127_*`, pictures C and D) and your answer that day: "yes to all your questions."

**When the lock starts.** By itself, on the closing date, when the sale is closed (Dispositions → Assets for Sale → **Record closing**, or a closing statement applied from Documents). Nothing has to be switched on.

**What you see.** On every tab of a sold asset, under the asset list, a bar: **🔒 Sold 10/15/2026 · locked**, then who it was sold to and for how much (the buyer of the chosen offer and the closing price), and "This asset is kept as it was at closing and cannot be changed. Every screen, report and export still works."

**What still works.** Reading every tab; every report, PDF and Excel; the asset's documents; its realized results; its place in the portfolio's history and returns.

**What is switched off.** Any change to the asset's own record: its inputs, rent roll, leases, prospects, business plan, sales and their memos; applying a document to it; deleting it. If you try, nothing changes and the bar says **"Nothing was changed: this asset is locked."**

**Unlocking, for a correction after closing.**
- **Administrators only** (the "owner" role). Anyone else sees "Only an administrator can unlock it for a correction."
- **Unlock** asks for a reason; the button stays grey until one is typed. Then **Unlock for 24 hours**.
- While it is open the bar is blue: **🔓 Unlocked until** the date and time. Corrections save as usual.
- It **locks again by itself** when the 24 hours are up, or sooner with **Lock now**.
- **Lock history** on the bar lists: Locked at closing (the closing date); each Unlocked (when, who, the reason); each Locked again (or "Locked again by itself").
- Each unlock and lock is also a line in the Change Log.

**A partial sale** (some units sold, the rest kept). Only the units sold are locked, with the closed sale's own record. The rest of the asset stays open, and a new sale of the rest can be started. The bar reads "2 units sold · locked".

**In the asset list.** Assets you hold come first, by portfolio. Sold assets are last, under **Sold**, each with 🔒 and its portfolio.

**How it is enforced.**
- **In the app:** every change a person makes to the assets passes one function, `guardDeals`. It compares the list before and after and puts back whatever a lock covers. The only change a locked asset accepts is the lock record itself (unlocking). The app's own sample load is outside it, so a release can refresh the sample assets.
- **In the database:** `supabase/release_1_2_7.sql` (script 16 in §12.2), for you to run once. For an asset whose whole sale has closed and that is not unlocked, the database keeps the record as it was, refuses to delete it, and writes a "Turned away" line in the change log. Only an administrator's unlock is accepted. The save itself never fails, so other records in the same save go through. Two limits: the database rule covers whole-asset sales, not the units of a partial sale (the app covers those); and it leaves the app's sample assets alone.
- **Not locked by this release:** things kept outside the asset's record: its quarterly valuation marks, its files in the document store, and its lease documents. Those screens show the bar and switch off their edit buttons where they follow the asset's own "can edit" setting, but the guard and the database rule do not cover them.

**Sample data (version 26).** The sold sample asset, Example Gateway Industrial Park (sold 6/30/2026), carries a lock history: unlocked once, 18 days after closing, for "Closing statement correction: the final utility bill credit", and locked again 16 minutes later. It is made by the same functions the bar calls, on the asset's own sale date, and loads by itself.

**Checked in** `tests/node/release127.test.cjs` (the lock from the closing date; the reason; the 24 hours; the history; the guard for a whole sale, a deletion, an unlock, and a partial sale; the sample history; the database script's text), `tests/e2e/lock127.e2e.cjs` (the bar; typing in a locked rent roll changes nothing and nothing is saved; unlock, correct, lock again, on what is saved; an editor cannot unlock; a phone), `tests/e2e/sampleSync.e2e.cjs` (the sample history on what is saved). The database script was run on a local Postgres after the earlier scripts, twice, and its rule exercised: an editor's change, deletion and unlock turned away; an administrator's unlock accepted; a change after the unlock ran out turned away; an asset not sold, one with a sale date still ahead, and a sample asset left alone.

### 7.79 Active Leasing: every unit able to lease now (`lib/home.js` `availableUnits`, version 1.2.7)

You asked on 12/1: "in the Active Leasing the default view should be all available units across every portfolio. In the Asset Selection Drop down there should be an option to display all." Then: "sort by longest vacant first. Available means able to lease now."

- **The tab opens on All.** The asset list at the top has **All** as its first choice (with a portfolio chosen at the top of the screen it reads "All of" that portfolio, and means that portfolio's assets).
- **Available Units** lists every unit able to lease now, **longest vacant first**, with its asset, days vacant, leasing manager, asking rent, plan target, rent comps and prospects, as before.
- **"Able to lease now"** is: vacant today on the rent roll, in an asset you still hold. A unit whose next lease is signed and has not started is left out; the note under the heading says how many were. A sold asset has nothing to lease.
- **Pick an asset** in the list to work that asset's prospects and rent comps; pick **All** to come back. **Open asset** on a row does the same as picking it.
- Home's vacant-unit count is unchanged: it counts every vacant unit on the rent roll, including one with a signed lease waiting. Available units plus those waiting equals that count; the test checks it.
- In the sample, Model Fund I has 13 units and 30,450 SF able to lease now; the longest vacant is Airport Flex Park's unit 012 (301 days on the tests' date).

**Checked in** `tests/node/release127.test.cjs` and `tests/e2e/lock127.e2e.cjs` (the count on screen equals the app's own function on what is saved).

### 7.80 IC memos in Acquisitions, Dispositions and the Library (`lib/icMemoFiles.js`, `components/IcMemosTab.jsx`, `components/MemoFiles.jsx`, version 1.2.7)

You said on 12/1: "all documents should be stored in the library." And, the same day: "The IC memos should be viewable in the related functional areas: Acquisitions and Dispositions."

**The IC Memos tab.** Acquisitions and Dispositions each have an **IC Memos** tab, just before the area's documents tab (44 tabs in all).
- **Acquisitions → IC Memos** lists every purchase memo (Preliminary and Final Acquisition IC Memos). **Dispositions → IC Memos** lists every sale memo.
- At the top, choose a Pipeline deal (or an asset for sale); the list shows how many memos each has. **Open its memos, or start one** goes to that deal's memo page (§7.76).
- **Open** on a listed memo shows the memo itself. **← Back** returns to the tab you came from.

**With the documents.**

- **Document Library**, **Acquisition Documents** and **Disposition Documents** each end with an **IC memos** list: the memo's heading (Preliminary Acquisition IC Memo, …), its deal or asset and portfolio, Draft or Issued with the date, newest first.
- The Library lists every memo; Acquisition Documents the purchase memos; Disposition Documents the sale memos.
- **Open** goes to the memo itself on its deal (§7.76), where it is read, edited, issued and downloaded as PDF or Word.
- A memo is still kept on its Pipeline deal or its sale, as in 1.2.6. The list shows it; it is not a second copy, so there is nothing to keep in step.
- The list does not need the database's document store, so it also shows when you are not signed in.

**Checked in** `tests/node/release127.test.cjs` and `tests/e2e/lock127.e2e.cjs`.

**How this works, Acquisitions → IC Memos (the link under the page's heading, since 1.3.2).** Every investment committee memo for a purchase, by Pipeline deal.
- The list holds the Preliminary and Final Acquisition IC Memos, each marked Draft or Issued.
- Choose a Pipeline deal at the top; the list shows how many memos it has. Open its memos, or start one goes to that deal's memo page.
- Open on a listed memo shows the memo itself, where it is read, edited, issued and downloaded as PDF or Word.
- A memo is kept on its Pipeline deal. This list shows it; it is not a second copy.

**How this works, Dispositions → IC Memos (the link under the page's heading, since 1.3.2).** Every investment committee memo for a sale, by asset for sale.
- The list holds the Preliminary and Final Disposition IC Memos, each marked Draft or Issued.
- Choose an asset for sale at the top; the list shows how many memos it has. Open its memos, or start one goes to that sale's memo page.
- Open on a listed memo shows the memo itself, where it is read, edited, issued and downloaded as PDF or Word.
- A memo is kept on its sale. This list shows it; it is not a second copy.

### 7.81 Sign in with Google or Apple (`lib/signIn.js`, `lib/cloud.js` `signInWithProvider`, `components/CloudPanel.jsx`, version 1.2.8)

You said on 12/1: "I want to allow users to sign into the app with their Apple or Google account. I already setup it up in Supabase." The mockup is `docs/mockups/signin_128_*`; you answered its four choices "yes to all four".

**Correction (the night of 12/3).** On the live site both buttons returned "Unsupported provider: missing OAuth secret": the two providers were switched on in Supabase, but without their secrets. **Google** was fixed that night by you: a new client secret from Google Cloud saved in Supabase, Supabase's callback address added to the Google client as a redirect address, and Google's consent screen made External and published. You confirmed it: "google login worked!!!!". **Apple is not set up yet** (nothing is registered on Apple's side); the button stays and returns that error until it is. When Apple is set up, note that the secret Supabase holds for Apple expires within six months and must be made again before then, or Apple sign-in stops.

**What happens.**
- **Continue with Google** or **Continue with Apple** sends the browser to Supabase, which sends it on to Google's or Apple's own sign-in page. Baywise holds no Google or Apple secret and never sees that password.
- The provider sends the person back to the address they left (the app's own address). Supabase signs them in, and the app carries on exactly as after a password sign-in: it claims any invite waiting for that email and opens the firm.
- **Same email, same account.** Supabase joins a Google or Apple sign-in to the account that already has that email, when the provider confirms the email is the person's own. The person keeps their firm and their rights (administrator, editor, viewer).

**Who gets in.** Nothing about access changes.
- A firm's data opens only for an email in **People with access**. Signing in with Google or Apple does not add anyone.
- New sign-ups are off in your Supabase project (§12.2). So a Google or Apple sign-in with an email that has no Baywise account is sent back, and the sign-in form opens by itself with: "There is no Baywise account for that email yet. Ask your firm's administrator to add you."
- Someone who has an account but is in no firm sees **This email is not part of a firm yet**, with the email, and **Sign in with a different account** (which signs out and opens the sign-in form again).

**Apple's Hide My Email.** Apple lets a person hide their email and hands Baywise an address ending in `privaterelay.appleid.com`. It matches nobody an administrator added. The app recognises the address and asks the person to sign in with Apple again and choose **Share My Email**.

**How you sign in.** The Database panel lists **Email and password**, **Google** and **Apple**, each marked **On** or **Not used yet**, read from the person's own account.

**Other reasons a sign-in comes back.** A sign-in the person cancelled says so. Any other reason is shown in words with what the provider said. The address bar is tidied afterwards.

**What the app does not do.** It does not let anyone create an account or join a firm by signing in. It does not offer any other provider. It does not remove a way of signing in from an account (that is done in Supabase).

**Checked in** `tests/node/release128.test.cjs` (the two providers; the hidden Apple address; the list of ways; each message; the tidied address; no secret in the app) and `tests/e2e/signin128.e2e.cjs` (on a phone: the two buttons above email and password; each leaves for the provider and asks to come back to the app's address; a sign-in sent back says why; the list of ways when signed in; an email in no firm, with and without the Apple note; signing in with a different account). The providers are stood in for in the tests. **Not checked by a test:** a real Google or Apple sign-in on the live site, which only you can do; see "What's in 1.2.8".

### 7.82 Reports: one screen, four parts, the Custom Report (`lib/reportParts.js`, `lib/customReport.js`, `lib/reportFiles.js`, `components/Reports.jsx`, version 1.2.9)

Scoped with you on 12/1 from the mockup `docs/mockups/reports_129_*` and what you decided after it. Finding told to you that day: both quarterly reports already existed (§7.32b, and the asset report), so 1.2.9 adds what they lacked and the Custom Report.

**The screen.** Library → Reports has no inner tabs ("Do we still need separate tabs for the reports?"). At the top:
- **Report:** Performance Report, Risk Report (owners and editors) or Custom Report.
- **Portfolio**, then for a Performance Report **Report on:** the whole portfolio or one asset.
- **Quarter:** the last six completed quarters.
- Underneath, **Issued reports and custom report runs** for the portfolio. **Open** shows one.

**The names** (you, 12/1): "Let's call the Quarterly report the Performance Report, and keep the Risk Report name as is." No report has "(internal)" in its name. PDFs still carry "INTERNAL - not for distribution" in the footer, as every Baywise PDF does: the reports are for use inside the firm.

**The four parts of a Performance Report.** Each added part is a set of tables; a table with nothing to show says so in words.

| Part | Portfolio | One asset |
|---|---|---|
| **Performance** | What the report held before 1.2.9 (§7.32b): returns, NAV movement, capital, the portfolio table, plan vs. actual, benchmarks, underwritten vs. actual, budget variances (and, until 1.2.10, the letter) | The asset report's value, returns, operations and plan |
| **Operations** | Leases starting in the quarter (renewals and new); units able to lease at the quarter end, longest vacant first; leasing prospects in process by stage; rent past due by age; capital projects with budget, spent and status | The same for the asset, with rent past due by tenant and **the rent roll at the quarter end** |
| **Debt and risk** | Loans and maturities, earliest first, with the portfolio's loan to value; the Risk Report's watch list (owners and editors) | The loan's recourse, guarantees and any loan it is crossed with; tenant credit rated weak or on watch |
| **Activity** | Purchases closed in the quarter; Pipeline deals with an LOI or under contract; sales closed in the quarter with their realized IRR; sales in process; IC memos made in the quarter with the decision; the Closing Calendar's dates in the 90 days after the quarter end | Sales, IC memos and calendar dates of the asset |

**Where each figure comes from.** No figure is worked out a second time for the report:

| Table | The function its own screen uses |
|---|---|
| Leases starting in the quarter | `lib/leaseHistory.js` `laterLeasesOf` (a renewal or new lease whose start date is in the quarter) |
| Able to lease at the quarter end | `lib/home.js` `availableUnits` at the quarter end (Active Leasing, §7.79) |
| Prospects in process | `lib/leasing.js` `allProspects`, `pipelineTotals`, as recorded when the report is made |
| Rent past due | `lib/rentDelinquency.js` `delinquencyTab`, on the latest aged receivables report dated on or before the quarter end |
| Capital projects | `lib/capitalProjects.js` `capitalRows` (spent is to date, from the invoices) |
| Loans and maturities | The report's own portfolio rows (§7.32b) |
| Watch list | `lib/riskReport.js` `riskReport().watch` |
| Recourse and guarantees | `lib/loanRecourse.js` `recourseOf` (§7.74) |
| Tenant credit to watch | `lib/creditReview.js` `creditRows` |
| Purchases closed | `lib/fundTimeline.js` `acquisitionDate` in the quarter, at the purchase price |
| Purchases in process | The Pipeline's deals at LOI or under contract, for this portfolio or for none yet |
| Sales closed, sales in process | `lib/dispositions.js` `trackRecord`, `allSales` |
| IC memos | `lib/icMemoFiles.js` `memoFiles` |
| Coming in the next 90 days | `lib/closingCalendar.js` `calendarDeals`, `calendarEvents` |

**Leaving a part out.** Under the report, **Parts of this report** has a tick for Operations, Debt and risk, and Activity. Untick one and it leaves the screen, the PDF and the Excel file. The choice is kept with the quarter's draft. Performance is the report itself and always stays.

**The overlap with the Risk Report** (agreed 12/1). The Performance Report carries the short view: loans, maturities and the watch list. The Risk Report carries the detail: recourse and crossed loans, the stress test, tenant credit and rent past due by tenant. Each says where the other is. The Risk Report's stress test is the fixed set of shocks it always applied (§7.32d); the Return Stress Testing tab does not save cases, so there are none to report.

**Draft, then issue.** As before: **Issue report** freezes the figures with who and when. An issued report now keeps its parts as they stood. A report issued before 1.2.9 has no added parts and prints exactly as it did; nothing already issued is changed or removed ("then leave reports that already exist in the test data").

**The Custom Report.** For a question the two reports do not answer.
1. **What it covers:** the portfolio chosen above; all its assets or the ones you tick; a period of 1 to 12 quarters ending at the quarter chosen above.
2. **Measures:** tap to switch on or off. Each is the figure its own screen shows:

   | Measure | What it is | Total row |
   |---|---|---|
   | Value | At the end of the period (`fundValuation`) | Added up |
   | IRR, Multiple | The asset's equity IRR and multiple to date, at the valuation | None |
   | Capital called, Distributions | What moved during the period | Added up |
   | NOI (annualized) | From the months of actuals loaded (`kpiActuals`) | Added up |
   | Occupancy | On the leases in effect at the end of the period | Weighted by square feet |
   | Loan, Loan to value | Balance at the end of the period; loan over value | Added up; total loans over total value |
   | Rent past due | From the latest aged receivables report by the end of the period | Added up |
   | Capital spent | On capital projects, to date | Added up |
   | IRR vs. underwriting | Actual and projected IRR less the underwritten IRR (`fundRows`) | None |

   A return has no total: returns are not added up.
3. **Result:** one row per asset ("5. Group by asset"), a total row, and **one chart** of the measure you pick (a bar per asset). **PDF** and **Excel**.
4. **Save it:** name it and **Save**. A saved report keeps its assets, the length of its period, its measures and its chart, and can be run for any quarter. **Save, run and file** (or **Run and file for** a quarter, on a saved report) keeps the result as it stands today, with who ran it. A filed run never changes; a second run for the same quarter is version 2. Removing a saved report keeps its filed runs.

Not in this release: uploaded Excel and PowerPoint templates (they come with Chat); grouping by anything but asset; a report across every portfolio ("8. no"); leasing spreads and cash flow as measures, which have no single figure on a screen today to read them from.

**In the Document Library.** **Documents** ends with a **Reports** list: every issued Performance Report (portfolio or asset) and Risk Report, and every filed run of a Custom Report, newest first, for the portfolio chosen at the top or for all. **Open** goes to it on the Reports screen. A report is kept on its portfolio; the list shows it and makes no copy.

**Who can do what.** Everyone with access reads the Performance Report and builds a Custom Report on screen. Owners and editors see the Risk Report and the watch list, leave parts out, issue, save and file.

**Sample data** (version 27, loads by itself). Model Fund I gets two saved Custom Reports ("Returns by asset, last four quarters" and "Leasing, rent and capital, the quarter") and one filed run of the first, made by the Custom Report's own function from the fund as it is. A portfolio that already has a saved custom report is left alone.

**Checked in** `tests/node/release129.test.cjs` (60 checks: every table against its own screen's function; the Custom Report's rows and totals against the Performance Report; saving, filing and removing; the Library's list; the sample data) and `tests/e2e/reports129.e2e.cjs` (33 checks: the chooser; the parts on screen and their totals; leaving a part out, on what is saved and in the PDF; issuing; one asset; the Risk Report; building, saving, filing and reopening a Custom Report, on what is saved and in its PDF; the Library; a phone; a viewer), with the load checked on what is saved in `tests/e2e/sampleSync.e2e.cjs`.

**How this works (the link under the page's heading, since 1.3.2).** The Performance Report, the Risk Report and the Custom Report, for a portfolio and a quarter.
- Choose the report, the portfolio or one asset, and the quarter. Every figure is the app's own: none is worked out a second time for the report.
- A Performance Report has four parts: Performance, Operations, Debt and risk, and Activity. Untick a part under Parts of this report to leave it out.
- Issue report freezes the figures with who and when. The app never sends anything.
- A Custom Report shows the measures you switch on, one row an asset, with a total row. A return has no total.
- Save a Custom Report to run it for any quarter. A filed run never changes.
- The Risk Report is for owners and editors.

### 7.83 Chat (`components/ChatPanel.jsx`, `lib/chatTools.js`, `lib/chatTalk.js`, `lib/chatClient.js`, `supabase/functions/chat`, `supabase/release_1_2_10.sql`, version 1.2.10)

Scoped with you on 12/1 and built from the mockup `docs/mockups/chat_1210_*` ("yes to all" on its eight choices). What you decided, in your words where they were given:
- **What it may use:** "will the chat box be limited to data within the app? … I dont want it randomly searching the internet." Chat reads your firm's data in Baywise through the app's own functions. No web search. No connectors, plugins or skills. Any outside source later is its own decision, one at a time, off by default.
- **What it sees:** "What the asker can see", and "Read the documents too".
- **The model and who:** "Go with Sonnet then"; "I should be the only person who can use it for now. We will add others as we build out the app."
- **The limit:** $20 a month "for now"; at the limit Chat stops until next month with a plain message.
- **Why now:** "Im still developing the app - no one is acutally using it yet nor will be for a while. I just want the functionality to work so I can show it to prospective customers." So Chat is built to show well on the sample portfolios.
- **Where the key lives:** "Supabase is ok, but I'll need your help configuring it."

**Using it.**
1. Tap the box at the top of any tab. Chat opens over the screen; the screen is still there behind it.
2. Type a question, or tap one of the five **questions to try** (they name a sample asset when the sample portfolios are loaded).
3. While it works, a line shows each thing it looked at ("Looked at Leases", "Read Loan agreement, Airport Flex Park").
4. Read the answer. A blue tag such as **Leases** is the screen the figures are from: tap it to go there. Chat closes; open the box again and the chat is still there.
5. **New chat** starts over. **Past chats** lists your earlier ones; tap one to open it, or **Delete**. Only you can see yours, administrators included. They are kept until you delete them.

**What an answer looks like.**
- **Figures from the app** are followed by their screen's name, as a link.
- **General knowledge** (how a clause usually works, a market convention) is tagged with those words, so it is never mistaken for your data.
- **From a document:** a short quote in a box, with the document's name and page. Chat reads PDFs only; a Word or Excel file in the Library is not listed to it.
- **If Baywise does not hold it,** Chat says so and does not guess.
- **A draft** (wording for an IC memo, a summary of the quarter) appears in full in its own box with **Copy**. Chat changes nothing by itself. A memo draft also has **Open IC Memos**.
- **A request outside its subject** (or one Claude declines) gets one plain line.

**What Chat can read.** Sixteen kinds of figures. Each is worked out by the function its own screen uses; nothing is worked out a second time for Chat.

| Ask about | Screen named | The function |
|---|---|---|
| The portfolio: returns, NAV, capital, debt | Reports | `lib/quarterlyReport.js` `buildQuarterlyReport`, at the last completed quarter end |
| Each asset: value, occupancy, NOI, loan | Reports | The same report's portfolio rows |
| Leases expiring (12 months, or the number asked) | Leases | `lib/leaseHistory.js` `unitsToday`, on the lease in effect today |
| One asset's rent roll | Rent Roll | `unitsToday`, `occupancyAt` |
| Units able to lease | Active Leasing | `lib/home.js` `availableUnits` |
| Leasing prospects in process | Active Leasing | `lib/leasing.js` `allProspects` |
| Rent past due, by tenant and age | Rent Delinquency | `lib/rentDelinquency.js` `delinquencyTab` |
| Capital projects | Asset Business Plan | `lib/reportParts.js` `operationsPart` (its capital table) |
| Loans: lender, balance, maturity, recourse, guarantees, crossed loans | Portfolio Debt | The report's rows and `lib/loanRecourse.js` `recourseOf` |
| The watch list (administrators and editors) | Reports | `lib/riskReport.js` `riskReport().watch` |
| Underwriting against actual | Asset Summary | `lib/uwActual.js` `fundRows` |
| The acquisition pipeline | Pipeline | The Pipeline's active deals |
| Sales in process and closed | Assets for Sale (closed: Track Record) | `lib/dispositions.js` `allSales`, `trackRecord` |
| IC memos and decisions | IC Memos | `lib/icMemoFiles.js` `memoFiles` |
| The next 90 days of closing dates | Closing Calendar | `lib/closingCalendar.js` `calendarEvents` |
| The latest Performance Report in full | Reports | The report with its Operations, Debt and risk, and Activity parts (§7.82) |

It can also **list the Document Library** (the rows you can open, narrowed by asset or by words) and **read a document** from it.

**Which portfolio.** The one chosen at the top of the screen when the chat starts, unless you name another. With "All portfolios" chosen, each portfolio is answered separately. If you change the portfolio at the top during a chat, Chat is told so with your next question.

**What Chat cannot do.**
- Change, enter, delete, approve or send anything. It has no way to: the app hands it nothing that writes.
- Search the internet or reach email or any other system.
- See more than you can. A viewer, who does not have the Risk Report, is not given its watch list by Chat either. Documents come from the document store under your own sign-in, so the store's own access rules decide.
- Forecast interest rates, prices or values.

**How it works** (for whoever maintains it).
- **The app never calls Anthropic and holds no key.** It sends the conversation, with your sign-in, to a small function in your own Supabase project (`supabase/functions/chat`; `index.ts` is the entry point, `core.ts` is all of its logic).
- **The function decides what a browser cannot change:** the instructions Claude works under, the model (the firm's setting), and the four tools. It uses Anthropic's own software library (`@anthropic-ai/sdk` 1.15.0). No service key is used anywhere: every database call is made as the person asking.
- **Before each call** the database is asked whether this person may use Chat (`chat_gate`): a member of the firm, on the Chat list, and the month's cost under the limit.
- **The four tools are answered in your browser,** by `lib/chatTools.js`, from the data you already have on screen: `get_figures`, `list_documents`, `read_document`, `propose_draft`.
- **A document is sent by reference.** The app says where the PDF is kept; the function fetches it as you and hands it to Claude. A saved chat holds no document.
- **The conversation only grows.** Each message is kept exactly as it was and sent back unchanged, Claude's own turns included. This is what Anthropic's service requires of a conversation that is continued.
- **After each call** the database records the tokens used and works out the cost itself from Anthropic's list prices (`chat_add_usage`). Nobody can write the month's usage directly.
- **If Claude declines a request** the function lets Anthropic retry it on the model's default fallback; if that also declines, Chat says "I can't help with that one."

**What leaves your firm.** A question sends Anthropic the question, the figures the tools returned for it, and any document Chat read to answer it. Nothing else in Baywise is sent. How Anthropic handles that data is set by your agreement with Anthropic; read it before putting real client data through Chat.

**Setup → Chat** (administrators).
- **This month:** the cost so far against the monthly limit, and the number of questions. The limit can be changed.
- **Who may use Chat:** a list of emails. **Turn Chat on for me** adds you; add or remove others. Only people on the list see the box.
- **The model:** Claude Sonnet (the default), Claude Haiku (faster, costs less) or Claude Opus (costs more).
- **What Chat may use:** stated in words; it is not a setting.
- Until database script 17 has been run, the card says what to run.

**Two limits; set both.** Baywise's monthly limit is its own count at list prices, and it is where "This month's limit has been reached" comes from. The limit that actually stops spending is the monthly spend limit set in your Anthropic account. If that one is reached first, Chat says the same thing (Anthropic answers a limit you set yourself differently from its own cap; the function reads both).

**What it costs** (estimates, at Anthropic's list prices on 12/1 for Claude Sonnet: $2 per million tokens read, $10 per million written; checked against Anthropic's pricing page that day).
- A question answered from figures: about 1 to 4 cents (the full Performance Report is the largest).
- A question that reads a document: Anthropic counts roughly 3,000 to 4,500 tokens a PDF page. A 30-page lease is about 20 to 27 cents on first read; an 80-page loan agreement about 50 to 70 cents. A follow-up within a few minutes costs about a tenth of that. Told to you on 12/1 as higher than the first estimate.
- The sample documents are 1 to 3 pages, so showing Chat on the sample portfolios costs cents.

**Different from the mockup, told to you on 12/1.**
- The key is kept in Supabase, not Vercel: the site is a set of plain pages with no server part, and changing how it is hosted was a risk not worth taking.
- **Put it in the letter** was built and then removed the same day, when you removed the letter from the Performance Report. **Put it in the memo** is not built: a memo draft has Copy and Open IC Memos. You agreed ("Ok to all") that putting a draft straight into a memo section comes in a later release.
- Filling uploaded Excel and PowerPoint templates is not part of Chat; proposed as its own release, and you agreed.

**Checked in** `tests/node/chat1210.test.cjs` (118 checks: the function run through Anthropic's own library against a stand-in for the API, so no request leaves the machine: who may ask, what Claude is sent, what is recorded, every error; the database script's rules as written; all sixteen kinds of figures against each screen's own function on the sample portfolio; documents; the conversation only growing; the app's code, the function and the library working together) and `tests/e2e/chat1210.e2e.cjs` (45 checks in a browser, with the function and Claude stood in for: the box on every tab; the figures Chat is given against the app's own; links to screens; a document quoted with its page; a draft with Copy and nothing saved; past chats; Try again; the limit; a viewer; someone not on the list; the Setup card; a phone). The database script was also tried on a throwaway Postgres on Claude's machine: an outsider, a viewer, an editor and an administrator each get exactly what the rules say, and the cost adds up to the cent.

### 7.84 Value by method (`lib/valuationMethods.js`, `components/ValueByMethod.jsx`, `lib/cashFlowStatement.js`, version 1.2.11; two discounted cash flows since 1.2.15)

**What it is (user, 12/1).** You asked whether the Cash Flow tab feeds valuations, and whether you could choose between a discounted cash flow and the traditional capitalisation methods. Until 1.2.11 the app worked out no value of its own: an asset is held at cost for six months, then carries its appraisal (Q2 and Q4) rolled forward (Q1 and Q3) (§7.15). The **Value by method** card, on the Valuation screen under the asset list, adds a **worked value**: the app's own working, by a method you choose for each asset, shown beside the value the asset carries.

**It is an addition (user, 12/1: "this should be an addition - I don't want to completely revamp the existing logic").**
- Nothing in §7.15 changed. The valuation rules, NAV, the returns, the quarterly reports and the Risk Report do not read the worked values.
- Nothing is written to the rent roll, a lease or the business plan. The card only reads them.
- An appraiser's value is never changed or replaced.
- The only way a worked value reaches the value carried is the **Use** button described below, which uses the value entry the Valuation screen has always had for Q1 and Q3.

**Three readings of an asset's income (user, 12/1).** The plan (the Cash Flow tab, projected from the business plan), the actuals to date (from property accounting), and the methods. The methods make no projection of their own; each reads income the app already holds:

| Method | What it reads | The working |
|---|---|---|
| **DCF (Remaining Hold)** (named "Discounted cash flow" until 1.2.15; the same working; second in the list) | The Cash Flow tab's cash flow before debt, year by year (`lib/cashFlowStatement.js`, the one statement both screens use) | Each remaining year of the plan (for the current year, the part still to come), discounted to the date at the **discount rate**; plus the sale at the end of the plan (the plan's exit NOI ÷ the **exit cap rate**, less selling costs at the plan's rate), discounted; less the capital budget not yet drawn |
| **DCF (10yr)** (1.2.15; shown at the top of the list) | The same underwriting run for ten years from the date valued. The years the plan holds are the Cash Flow tab's own lines, to the cent; the later years are that underwriting with only its hold period lengthened | Ten years of cash flow before debt from the date (the part of the current year still to come first, and the part of the last year that falls inside the ten), discounted at the same **discount rate**; plus a sale at the end of year 10 (the NOI of the 12 months that follow ÷ the **cap rate at year 10**, less selling costs at the plan's rate), discounted; less the capital budget not yet drawn |
| **Initial yield** (direct cap) | One year of NOI: the plan's (the same forward NOI this screen's implied cap rate uses) and, where actuals are entered, the actual NOI (§7.15's "on actual") | NOI ÷ the **initial yield**. Two values: on the plan's NOI (the method's value) and on actual NOI. The gap between them is how much of the value rests on the plan being delivered |
| **Term and reversion** | The rent roll on the date, lease by lease, and the asset's market rent | Each lease's net passing rent for the years it has left, at the **term yield**; then net market rent for ever, at the **reversion yield**, put back to the date |
| **Hardcore** (layer) | The same rent roll | Each lease's rent that is there now and after the lease ends (the lower of passing and market), for ever, at the **hardcore yield**; plus the uplift to market rent from the lease end, at the **top slice yield**. A unit let above market: market rent for ever, and the overage for the lease term only |

**The two discounted cash flows (1.2.15; you, 12/1: "Clearly label that DCF (10yr) and the existing one DCF (Remaining Hold)").** They answer different questions. DCF (Remaining Hold) is what the business plan as written is worth: on the sample assets about 85% of it is the one sale at the end. DCF (10yr) is the appraiser's usual period: ten years from the date whatever is left of the plan, so far less of the value rests on one sale price (about 56 to 62% on the sample assets). In the years past the plan's sale date the underwriting simply carries on by its own rules: leases roll to market rent, rents grow at the plan's rate, vacancy, costs and leasing costs as the plan has them, and no capital projects beyond the plan's. The working shades those years. When a plan's hold period has ended, DCF (Remaining Hold) has nothing left to discount and says so; DCF (10yr) is still worked. **Why ten years (you, 12/1).** The ten-year DCF is widely used for value-add real estate: cash flows over the first couple of years can be volatile while the asset is repositioned, the ten-year DCF smooths that out, and it is the way most buyers will value the asset. There is no intention of holding the asset for ten years; it is a valuation convention. **Your answers on the picture (`docs/mockups/dcf_1215_*`):** 1 ten years "from value date"; 2 the later years by the plan's rules, "yes"; 3 the sale on the next 12 months' NOI with its own cap rate, "ok"; 4 "one rate"; 5 "10 year is the start, followed by Remaining Hold and the other methods in the order they are in", and then "Assets should show all figures. the 10 year DCF should just be atop of the list": so DCF (10yr) is the first line of the list on every asset, every asset shows all five figures, and the method an asset starts on is as it was; 6 where it shows, "yes".

With one yield used throughout, term and reversion and hardcore give the same value (they are the same income cut two ways); the test checks this.

**The rent roll's details.** Rents, tenants and lease ends are the Rent Roll's own on the date. A lease that has ended and holds over reverts to market rent at once. A vacant unit earns nothing until it is let: market rent starts after the unit's own downtime between leases, at its asking rent if it has one. Market rent is the asset's market rent, grown as the underwriting grows it. Rents are taken net of **owner's costs and vacancy** (More settings), which starts at the share of gross rent that does not reach NOI in the plan's last year. Under the table the card shows the yields on the value: initial (net passing rent ÷ value), reversionary (net market rent ÷ value) and equivalent (the single yield that gives the same value).

**Where the rates start (your choice 4).** You set every rate, per asset; each shows where it starts, and one link puts them all back.
- Initial, term and hardcore yields: the last appraisal's cap rate (the one entered with it, else the one its value implies); with no appraisal yet, the cap rate the value carried implies. So before you change anything, initial yield gives the value carried.
- Exit cap rate, cap rate at year 10 (1.2.15), reversion yield and top slice yield: the business plan's exit cap rate. The cap rate at year 10 is its own box, so a spread for an older building can be added without touching the plan's exit.
- Discount rate: that exit cap rate plus the plan's rent growth (a cap rate is a discount rate less growth). One discount rate serves both discounted cash flows, so they stay comparable. The card also shows the plan's own return before debt (the Cash Flow tab's unlevered IRR) for comparison: at that rate, on the purchase date, the plan's cash flows are worth what was paid.
- Buyer's costs: zero, as is usual in the US (your choice 7). Set a percentage and it comes off every method (value ÷ (1 + rate)).
- DCF (Remaining Hold)'s period is the years left in the asset's business plan (your choice 6). When the plan's hold period has ended the method says so. DCF (10yr)'s period is always ten years from the date valued.

**The card.** One asset at a time (the picker, or tap an asset's Worked value in the list), as of the quarter chosen in "As of", so the worked value and the value carried beside it are of the same day. Two tiles: value carried, worked value. The five methods side by side (four until 1.2.15), each with its value, $ per SF and the difference from the value carried; the dot marks the asset's method (your choice 2). Tapping a method makes it the asset's (for someone who can edit) and opens its working: the rates, the facts it used, and its table. Below: **If the rates move**, the chosen method's value a step either side of each rate.

**Using a worked value (your choice 3).** Q1 and Q3 are the firm's own value: the last value rolled forward, unless one is entered. On the latest quarter, when it is a Q1 or Q3 past the six months at cost and holds no appraisal, the card offers **Use for {quarter}**. After a confirmation, the worked value is entered as that quarter's internal value, with the method, its rates, who chose it and when; the asset list's Basis then reads "Internal: {method}" and the valuation history's notes carry the rates. **Back to the roll-forward** takes it off again (if a value had been typed by hand for the quarter, that value comes back). It is never automatic, and the button does not exist for Q2 and Q4, which stay the independent appraisal. Typing a value over a used one by hand takes the method off it.

**Where else it shows (your choice 8).** A **Worked value** column in the Valuation asset list; the card's **Export Excel** (every asset's value by each method, then the chosen asset's working line by line; the file cannot be read back in as valuations by mistake); a **Value by method** page at the end of the valuation PDF; and Chat's asset figures, which carry each asset's worked value, method and rates and are told that it is not the value carried. The quarterly reports keep showing the value carried.

**Saved data.** The asset's method and any rate you set: `deals[i].inputs.valueMethod` (§11.9). A used value: fields on the quarter's valuation entry (§11.9).

**Sample data (version 28; not changed in 1.2.15).** DCF (10yr) is worked for every sample asset without being chosen for one, so there is nothing new to load. One of each of the four earlier methods on the sample assets, set the way the card sets it; no sample asset carries a rate of its own, so every sample rate is where the asset's own figures start it. On the sample assets the methods that count the uplift come out well above the appraisals, because the sample's market rents are far above its passing rents; that is the sample, not the method.

**Checked in** `tests/node/dcf1215.test.cjs` (89 checks, 1.2.15: on every sample asset the years the plan holds are the Cash Flow tab's NOI and cash flow to the cent, the tie-out; the ten years are re-added by hand; the two discounted cash flows share the same figures for the years they share; one discount rate moves both and each cap rate moves only its own; the Excel file and the PDF; using it for a quarter; a plan that has ended; a sold asset), `tests/e2e/dcf1215.e2e.cjs` (14 in the browser: the order of the list, both figures on every asset, the ten-year working row by row, the cap rate at year 10 saved and moving only its own value, the Excel file, a phone, a read-only person), `tests/node/value1211.test.cjs` (156 checks: each method against the figures it reads, on every sample asset: the discounted years are the Cash Flow tab's own line, the sale is its sale, and on the purchase date at its unlevered IRR the cash flows are worth what was paid; initial yield at the implied cap rate gives the value carried; the rent-roll methods read every unit of the Rent Roll and are re-added by hand; nothing moves until Use is pressed, with every valuation, NAV and return compared; using and taking off; the same worked value in the table, the Excel file and Chat) and `tests/e2e/value1211.e2e.cjs` (26 checks in the browser: every figure on the card against the app's own function on the saved data, choosing a method, typing a rate, Use and back, an earlier quarter, the Excel file and the PDF, a person who can only read, and a phone).

### 7.85 History for stress testing (`lib/publicHistory.js`, `lib/publicHistoryData.js`, `components/MarketHistory.jsx`, `scripts/build-public-history.cjs`, version 1.2.13)

**What it is (user, 12/1).** You asked whether market data could be sourced to back-test the stress odds: "Let's grab whatever free and public data we can", with "a default proxy we could use if market data is limited", and then "Can we save a snapshot of whatever data we ... bring into the stress test so we can reconcile the app calculations to the source data?" ... "Make it simple." From the mockup (`docs/mockups/history_1213_*`, "yes to 1-6"). This release is the first of three: the history, the measured figures and the source data. Uploads from each paid data service, and the back-test and replays, follow.

**Where:** Market Data, the card **History for stress testing** at the bottom of the tab; and the table of standard deviations on Return Stress Testing.

**How this works** (the link on the card; the same words):

*Where the Return Stress Testing odds get their history, and how to check it.*

- Public history ships with Baywise: the last published figure of each finished quarter, as received from its source. Overnight interest rates come from the New York Fed; construction cost, operating cost and industrial rent indexes come from the Bureau of Labor Statistics, and the card shows which are loaded. These are real public figures, the same for every firm.
- The overnight rates refresh by themselves once a quarter has finished and someone who can edit opens Market Data. What a refresh brings in is kept with your firm's data and never replaces a figure already held.
- Every figure is measured the same way: the yearly change at each quarter end, and one standard deviation of those changes.
- The Return Stress Testing tab takes each factor's standard deviation from the best history there is: the asset's submarket, then its metro (all your submarkets there), then its market from a data service you have uploaded, then a national public series, then a stated default.
- It is blended by years of data: each year of history takes a tenth of the weight still unassigned, so ten years stand alone and two years count for a fifth. A history that barely moves is set aside.
- No free public source has vacancy or cap rates by market, so those rest on your uploads and the defaults.
- Export to Excel gives one file: every figure as received with its source and date, and the working down to each standard deviation as live formulas.

**Public history (free).** Four groups, each with a chip:

| Group | Source | Measures | On the 12/1/2026 snapshot |
|---|---|---|---|
| Overnight interest rate | Federal Reserve Bank of New York, Markets Data API: the effective federal funds rate (from Q3 2000) and SOFR (from Q2 2018) | Interest rate (from fed funds, the longer series) | **150 bp** from 101 yearly changes, 26 years (default 120) |
| Warehouse construction cost | Bureau of Labor Statistics, producer price index for new warehouse building construction (from 12/2004) | Construction overrun | **6.5%** from 84 yearly changes, 22 years (default 8) |
| Operating costs | Bureau of Labor Statistics: commercial property insurance, cleaning, property management, commercial electric power, consumer prices (the plain average of their yearly changes, over the quarters all five have) | Opex overrun | **1.9%** from 88 yearly changes, 23 years (default 5) |
| Industrial rents, national | Bureau of Labor Statistics, leasing of manufacturing and industrial buildings (from 12/1995; a rough series: "Last resort") | Rent growth, below your own history | **4.0 points** from 120 yearly changes, 31 years (default 2) |

- **Read the cost figures with care.** They measure how much the national indexes move in a year. One building's operating costs, or one project's budget, can overrun by more than the nation's prices do, so the measured 1.9% for opex is a floor on the uncertainty, not the whole of it. You can type your own figure in the Return Stress Testing table; yours wins. This is on the list for the end-to-end review.
- **If a series is ever missing** from a snapshot, the card says "Not loaded yet", no figure is made up, and the factor keeps its default.
- **The Bureau's figures needed a registration key.** Its free data service allows 25 requests a day from one address without a key, and the cloud address used to build Baywise was over it. On 12/1 you registered for a free key (500 a day) and stored it yourself as `BLS_API_KEY` in the cloud environment's settings; it is used only when a snapshot is built and is never written into the app or the repository.
- **What is kept:** for each series, the last published figure of each finished calendar quarter, exactly as received (a rate: its last business day; an index: March, June, September, December), with the source's name and address.
- **These are real public figures,** the same for every firm. They are not sample data and hold nothing of any firm's. They are downloaded by `scripts/fetch-public-history.cjs` (which sends a Bureau of Labor Statistics registration key if one is set as `BLS_API_KEY`, and never prints or stores it) and generated into `lib/publicHistoryData.js` by `scripts/build-public-history.cjs` from the sources' own answers; the file is never edited by hand.

**Rates refresh by themselves.** When a quarter has finished since the newest rate held and someone who can edit opens Market Data, the app asks the New York Fed for that quarter and keeps its last published rate. What comes in is saved with your firm's Market Data (`comps.market.publicHistory.refreshes`: the day, the source and the rows), so everyone at the firm sees the same figures. A refresh adds; it never replaces a figure already held. With no connection nothing changes. A person who can only read never triggers one.

**Your history (uploads).** The card counts your submarkets with quarterly figures and the longest run in years. No free public source has vacancy or cap rates by market.

**The ladder** (`volatility()` in `lib/stressSigma.js`). For each factor, in order: the asset's submarket; its metro (your submarkets with the same metro, their yearly changes pooled; counted by the longest of them); since 1.2.14 its market from a data service you have uploaded (§7.86); a national public series, where one exists; a stated default. Each rung takes `min(1, years ÷ 10)` of the weight still unassigned, and the figure is the weighted sum. Ten quarters are 2.5 years: a quarter of the weight. A rung needs three yearly changes, and a history under a tenth of the default is set aside (§7.47). The table on Return Stress Testing says the result in words, for example "Your submarket, 2.5 years (25%) + default (75%)" or "New York Fed, fed funds, 26 years". A figure you type still wins and is marked "edited". On a phone each source is written out under the factor's name.

**Source data.** **See the source data** opens a short panel: the snapshot's date, the number of public series and of your submarkets, and **Export to Excel**. The file (`stress-history-source-data-<date>.xlsx`, one sheet) has:
- a summary: each measured factor's standard deviation as a live `STDEV` over its yearly changes, with the count and the quarters covered;
- each public series: what it is, its source and address, then every figure as received with the day it was brought in, and its yearly change as a live formula;
- each of your submarkets: its quarterly vacancy, asking rents and cap rate as they stand in Market Data, with their source, their yearly changes and a standard deviation each.

**Checked in** `tests/node/history1213.test.cjs` (53 checks: every formula in the Excel file is worked again from the figures as received and gives the app's value; each standard deviation is the same in the file, in its saved value and on the Return Stress Testing tab; the ladder's weights add to 1; a refresh adds and never replaces) and `tests/e2e/history1213.e2e.cjs` (29 in the browser since 1.2.14: the card, the file read back, the Return Stress Testing table, a refresh with the New York Fed stood in for, a read-only person, a phone, and on the phone the standard deviation box inside the screen).

### 7.86 Upload from a data service (`lib/dataService.js`, `components/DataServiceUpload.jsx`, `lib/sampleDataService.js`, `lib/xlsx.js`, version 1.2.14)

**What it is (user, 12/1).** "Since this the app is going to be licensed to different firms that may use different paid data sources, we should be able to pull from all the sources you listed." Then, with Green Street's files in hand: "Let's upload every one of these to the Market Data tab." From the mockup (`docs/mockups/service_1214_*`, "yes to 1-5, and yes to 6"). Green Street is the first service: its layout was read from the files you sent on 12/1. Those files are not in the repository, and neither is any figure from them; the tests write a made-up workbook in the same layout each run. Another service gets its own reader when a firm supplies a real export. A layout is never guessed.

**Where:** Library → Market Data, the card **Upload from a data service**, above History for stress testing.

**How this works** (the link on the card; the same words):

*Bring in the files of a paid data service, and what Baywise does with them.*

- Choose one or more files as they came from the data service. Baywise reads Green Street's Standardized Downloads (cap rates, growth, grades) and its sales comps, rent comps and grades downloads, and says what each file holds before anything is kept.
- Each of your submarkets is paired with the service's market, suggested by name. You confirm it and it is remembered. Figures are kept for matched markets only, with the service's own averages.
- What is kept is saved with your firm's data only, marked with the service, the file's name and its "as of" date. Licensed figures never ship with Baywise and no other firm sees them. The file itself is not stored.
- Forecasts are kept apart: a period that had not ended on the file's "as of" date is never used to measure history.
- The Return Stress Testing odds use the service's history for the asset's market as a rung of the ladder, after your own submarket and metro history and before the national public series: cap rates for the exit cap rate, rent growth for rent growth.
- Green Street's files have no vacancy series, so vacancy is worked out: supply growth less demand growth stands in for the year's change in vacancy, and the table says so.
- Market rents move far more from year to year than the rents in your leases, so read the rent growth figure with care. You can type your own figure in the Return Stress Testing table.
- Sales comps, rent comps, grades and cap rates by submarket and zip code are held for the comps, leasing and asset screens that follow.

**What the reader recognises.**

| File | What it holds | What 1.2.14 does with it |
|---|---|---|
| A Standardized Download (a contents sheet, then sheets with one row per market and one column per quarter or year) | Cap rates, rent growth, revenue growth, supply and demand growth, a property price index, NOI growth; market and submarket grades; cap rates by submarket and zip code | The series feed the Return Stress Testing odds. The tables are held |
| The forecast file for smaller markets (one sheet of about 100 MB) | The same series for several hundred markets, in several forecast scenarios | Read a row at a time, so it opens on an ordinary computer. Only the baseline scenario is read |
| Sales comps, rent comps and grade downloads (a header row, one row per record) | Sales with price and cap rate; leases with effective rent, term and free rent; grades | Held for the matched markets, for the comps, leasing and asset screens that follow |
| Anything else | | "Not a file Baywise recognises": nothing is kept |

- Several files can be chosen at once; each is shown in turn.
- A quarter-on-quarter series is never taken for a yearly one. Series the app has no use for yet (employment, retail sales and the like) are listed as recognised and not brought in.
- A file that states no "as of" date takes the day it is uploaded, so its forecast years are still kept apart.

**Matching.** Each of your submarkets is offered the service's market with the same metro, or whose name contains its city ("Fort Worth" inside "Dallas / Fort Worth"). You can change any of them or choose Not matched. The service writes one market two ways in different files ("Las Vegas" and "Las Vegas, NV"); they are treated as one place, and the same name in two states is not. A file that does not have one of your matched markets leaves that match alone.

**What is kept** (`comps.market.services`): the pairings, a line for each file (its name, service, "as of" date, who brought it in and when), each series for the matched markets and the service's own averages, and each table's rows for the matched markets. The file itself is not stored. **Remove** takes out exactly what a file brought in.

**Licensed data stays with the firm that licensed it.** It is saved in your firm's data only. It never ships with Baywise, it is not in the repository, and no other firm using Baywise sees it. You confirmed on 12/1 that Green Street's terms allow your firm to keep its figures here for its own use.

**What the Return Stress Testing odds measure from it** (`serviceFigure`), for the asset's matched market, from history only:

| Factor | Measured as | Marked |
|---|---|---|
| Exit cap rate | The cap rate less the cap rate a year before, in points | |
| Rent growth | Rent growth over the year before, as the service gives it; if it gives none, revenue growth (rent and occupancy together) | |
| Vacancy | Supply growth less demand growth, as a stand-in for the year's change in vacancy | "worked out from supply and demand" |

- It is one rung of the ladder (§7.85): after your own submarket and metro history, before the national public series. With more than ten years it takes all the weight your own history leaves.
- **Read the rent growth figure with care.** Market rents move far more from year to year than the rents in your leases. You can type your own figure in the Return Stress Testing table.
- The **source data** Excel file (§7.85) now also has, for each matched market, the service's figures as received with their file and date, each yearly change and standard deviation as a live formula, and the forecast listed apart.

**Sample data (version 29).** A made-up "Sample data service (fictional)" is matched to the nine sample submarkets and loads by itself, brought in by the upload's own function. Its figures are invented and nothing in it claims to be Green Street's.

**Checked in** `tests/node/data1214.test.cjs` (44 checks: the reader returns every figure of a written workbook; scenarios, forecasts and unrecognised files; matching; what is kept and removed; each measure re-worked by hand; the ladder's weights; every formula of the export worked again from the cells as received) and `tests/e2e/data1214.e2e.cjs` (23 in the browser: three files chosen together, the pairings, what is saved, the Return Stress Testing table, the Excel file read back, Remove, a read-only person, a phone).

### 7.87 The logo, the subtitle and the report header (`lib/logo.js`, `components/LogoMark.jsx`, `lib/pdfHeader.js`, `lib/logoData.js`, version 1.2.16)

**What you asked for (12/1).** "add a subtitle under Baywise in the upper left hand corner that reads: CRE Intelligence and Analysis"; "We also need a better logo", and on four sketches (`docs/mockups/logo_options_1201.png`), "go with B"; then "can we also include that logo in the header of the IC memos and reports we generate. Each report should also have the date created in the header and what version the document is."

**The logo.** The letter B, its two openings drawn as roll-up bay doors with two slats each. It is one drawing (`lib/logo.js`). The top bar draws it in the white tile beside the name; the browser-tab icon (`app/icon.svg`, and `app/favicon.ico` for older browsers), a phone's home-screen icon (`app/apple-icon.png`) and the PDFs' picture (`lib/logoData.js`) are the same icon in the same two colours on white. **One icon everywhere (you, 12/1: "I want the icon from the IC memo to be consistent throughout the app. I'm going to copyright it."):** it is never recoloured; on a dark background it sits on a small white tile, as in the top bar. A test fails if the drawing changes and any copy is not written again, or if a second version of the logo appears.

**The subtitle.** "CRE Intelligence and Analysis" shows under the Baywise name in the top bar on every screen, and in the browser tab's title. It replaces "Industrial Real Estate Management", which was there for screen readers only.

**The report header.** Every PDF Baywise makes (23 makers, 28 files: the IC memo, the quarterly and asset Performance Reports, the Risk Report, the business plan, the valuation trend, the lease report, the pipeline report, the closing calendar and the rest) calls one function, `stampPdf`, just before it returns its file. On every page, in the top right corner, it draws the logo and the name and, under them, one line: **Created {date}** and the document's version. On a report whose first page has a dark band across the top, the name and line are white on that page and the icon sits on a white tile. The business plan's cover photo moved down 14 points to leave the corner free.

**What "version" is, by document.**

| Document | The header's version |
|---|---|
| An IC memo | Its stage, whether it is issued, and its saved version: "Final, issued, version 3" or "Preliminary, draft, version 1" |
| The quarterly Performance Report, an asset's Performance Report, the Risk Report | "Issued, version N" once issued; "Draft" until then |
| A business plan | "Revision N", the revision printed |
| A fund impact scenario | "Version N" for a saved version; nothing for the live view |
| A Custom Report | "Run version N" once filed; "Not filed" until then |
| Every other export (one-off) | No version: the date created says which it is |

These follow the versions each document already had; nothing new is counted or saved. **This table is a proposal built while you were away (your "ok" on 12/1 was to settle it on a picture): tell me what to change.**

**Checked in** `tests/node/header1216.test.cjs` (70 checks: one drawing behind every use of the logo; the header's line; on a three-page document, every page carries the same icon, the name, the date created and the version, the icon on a white tile where the page has a dark band; each of the 23 makers stamps the header just before each file it returns, with its band and its document's version) and in the browser (`tests/e2e/layout.e2e.cjs`: the logo and the subtitle in the top bar, and the tab's title).

### 7.105 Design step 3, third part: Distribution Analysis opens on the answer (`components/DistributionAnalysis.jsx`, version 1.2.34)

The third page of step 3. The review: "The page is a wall of input boxes ... The answer only appears about 1.5 screens down."

**The page, top to bottom.**

| Part | What it shows |
|---|---|
| Title, quarter and buttons | As before: the quarter, Upload Yardi cash, Export Excel, Export PDF |
| The answer | **Distributable cash** for the quarter; the amount proposed and its split to LPs and the GP; and **All cash balances entered**, or how many are still projected |
| Four figures | From the assets; fund cash available; sub line repayment; yield to LPs. The first three add up to the answer |
| Propose a distribution | The box where you choose a share or an amount, see the split, what the waterfall holds and the yields, and save a proposal |
| History and proposals | As before; on a phone the history is cards |
| Asset cash and reserves (fold) | Each asset's cash, source, reserves, committed amount, working capital and distributable figure. Its line: "9 assets · $0 entered, $1.14M projected · $951,912 distributable" (the sample's) |
| Fund cash and sub line (fold) | Fund cash, the fund's minimum, the sub line rule and repayment |

**The asset fold opens by itself while a balance is projected.** A projected balance is something to do (enter it, or upload the Yardi file), so the boxes are in view when you arrive. Once every balance is entered, the fold is closed and its line carries the totals.

**The same figures.** The answer is the page's own total. The three tiles are its parts: a test checks on screen that the assets' cash, plus the fund's, less the sub line repayment, equals it, and that $1,000 of reserves typed on an asset takes $1,000 off the answer.

**The proposal box** was headed "Distributable cash" with the total repeated; it is now headed **Propose a distribution** and says "of $951,912 distributable".

**Step 3, what comes next:** Return Stress Testing; the Underwriter; Leases and the Document Library; Market Data and Operator Economics; with the one asset picker and the start buttons on empty pages.

**Tests.** `tests/node/answerfirst1234.test.cjs` (13) and `tests/e2e/answerfirst1234.e2e.cjs` (29), on a phone and a computer.

### 7.106 Design step 3, fourth part: Return Stress Testing opens on the answer (`components/StressTest.jsx`, version 1.2.35)

The fourth page of step 3. Before, the result of a stress (the four return figures) sat under the replay, the six sliders, the odds, the table of standard deviations and the risk-adjusted card: about four screens down on a phone.

**The page, top to bottom.**

| Part | What it shows |
|---|---|
| Title and asset | As before: the heading, How this works, and the tab's own asset dropdown |
| The answer | The asset's **IRR under this stress**; the plan's IRR and the change in points; and the odds of a return this bad or worse, with its word (Plausible, Unlikely, Highly unlikely). With no factor moved it reads **IRR, base case** and **Base case** |
| Four figures | Equity multiple, cash on cash in year 1, DSCR and the portfolio IRR. The plan's figure is in grey above each, and the change shows once a factor is moved |
| Replay a real year | As before |
| Risk factors | The six sliders with Reset and Reset all, as before |
| How unusual is this stress? (fold) | The two odds for the stress, the six standard deviations and their sources, "Has the bell curve held up?" and the simulation. Its line: "All shocks together: 2.3σ from the base case" (an example) |
| Risk-adjusted return (fold) | The card of 1.2.19. Its line: the expected IRR, the Sharpe ratio and the Sortino ratio |
| Portfolio impact (fold) | Every asset, base against stressed, and the portfolio IRR. Its line: the number of assets and the portfolio IRR, base and stressed |

**What you do stays open.** The replay and the sliders are the tab's actions, so they sit right under the figures and are never folded. What explains the answer (the odds, the standard deviations, the risk-adjusted return, the portfolio table) is one tap away. The three folds start closed.

**The same figures.** The answer is the IRR the tab already worked out for the stressed asset, and the odds beside it are the simulation's, word for word. A test checks on screen that the answer is the simulation's own stressed IRR, that the plan's IRR plus the change equals it, that the odds are the ones inside the fold, that each fold's line repeats figures inside it, and that the fourth figure is the portfolio IRR on the portfolio fold. Reset puts the answer back to the plan.

**The IRR is no longer one of the four figures,** since it is the answer above them. The portfolio IRR took its place, so the effect on the portfolio is in view without opening a fold.

### 7.107 Design step 3, fifth part: the Underwriter opens on the answer (`components/QuickUnderwrite.jsx`, version 1.2.36)

The fifth page of step 3. Before, the deal's returns sat under the term sheet card, the market card, the build-up, some 25 input boxes and the forward curve.

**The page, top to bottom.**

| Part | What it shows |
|---|---|
| The deal | As before: the Pipeline Deal picker, what is next for the deal, the portfolio it is modelled in, and the one-line effect on that portfolio |
| Heading and link | As before |
| The answer | The deal's **IRR** over its hold; the multiple and the profit on the equity; and **Nothing to check**, **2 things to check** (the number of warnings listed just below) or **Loses money** |
| Four figures | Equity multiple, profit, going-in cap, year 1 DSCR |
| Warnings | As before, now right under the figures |
| Term sheet and market | The loan's term sheet upload and the deal's submarket and zip code. They were above the heading; they sit here so the answer is on the first screen of a computer |
| The build-up | Quick or Detailed, as before |
| Inputs (four folds) | **Acquisition**, **Operations & exit**, **Loan** and **Rate cap**. Each fold's line carries its main figures, for example "$6,850,000 price · $400,000 closing costs" |
| Returns by exit cap rate | As before, in view. Its Base case row is the answer |
| Loan and equity figures (fold) | Equity, loan, all-in rate, and the per-SF and break-even figures |
| Equity cash flows (fold) | The year-by-year table |
| SOFR forward curve (fold) | The curve card, as before |

**When the input folds are open.** On a deal with no price yet they start open, since typing the inputs is the first thing to do. On a deal that has a price they start closed with their figures on one line. A fold you open stays open while you type.

**The same figures.** The answer is the model's own IRR, the one the eight headline figures showed; all eight are still on the page, each once. A test checks on screen that the answer equals the Base case row of the exit cap table, that half a point on the exit cap moves both to the model's figure, that each fold's line repeats figures inside it, and that the count on the answer is the number of warnings listed.

### 7.112 Leases and rent rolls read in the app, viewers, and the notes of 12/3 (version 1.2.41)

The mockup is `docs/mockups/leaseread_1241_*`; you confirmed its four recommendations on 12/3 ("yes to all your recomendations").

**Read this lease (`lib/leaseRead.js`, `components/Leases.jsx`).** On a lease card, **Read this lease** opens the panel and its button starts the reading.

| Step | What happens |
|---|---|
| 1 | The app asks the Chat function in your Supabase project to read the lease, as you. The function fetches the lease's files itself, in the order on the card, up to six |
| 2 | The lease is read in three parts, so each answer comes back inside the time a function may run: parties, term, rent, security and options with the rent steps and critical dates; then use, environmental, insurance, maintenance and operations; then expenses, legal and improvements with the risk flags. Parts 2 and 3 run together and reuse the pages already read, at about a tenth of the price |
| 3 | The parts are joined into the abstract Baywise already keeps (the 67 terms of the template, §7.24) and checked by the same check a pasted abstract gets |
| 4 | You see the counts (terms read, to check, not in the lease, rent steps, critical dates, risk flags) and the main terms with the words and page each came from. **Save abstract**, **Read again** or **Discard** |

Nothing is saved before Save abstract. A term the lease does not address is saved as "Not addressed"; a term read from ambiguous or conflicting wording is marked **Check**. After saving, **View abstract**, **Apply to rent roll** and the rest work as they did. The copy-and-paste way stays, folded under "Another way", for anyone Chat is not turned on for.

**A PDF rent roll (`components/RentRollRead.jsx`, `lib/dealDocApply.js`).** **Upload rent roll** on the Rent Roll tab takes CSV, Excel or PDF.

| File | What happens |
|---|---|
| CSV or Excel | Replaces the whole rent roll after a confirmation, as before |
| PDF | Filed in the asset's documents as a Rent roll; read by the Chat function; compared with the rent roll you hold by unit name, using the Document Library's own comparison (`rentRollDiff`). Changed and new units are listed with a tick each; **Apply** changes only the ticked units (`applyRentRollPicked`). A changed unit keeps its id and everything the PDF does not give. Nothing is removed: units you hold that the PDF lacks are listed and left alone |

**Cost and who may use it.** A reading counts under your firm's Chat spending limit, like a loan document. It is for the people Chat is turned on for (Setup). When the function has not been updated, or Chat is off for the person, the panel says so in a sentence.

**Viewers (`supabase/release_1_2_41.sql`).** You asked on 12/3 that read only access not submit AI requests, and that a viewer "be able to see that the function exists, just not use it". The database's Chat check now answers a viewer no before it looks at the Chat list, so neither Chat nor any reading runs for a viewer. In the app a viewer sees the Ask Baywise box, Read this lease and a PDF rent roll's panel greyed, with: "Viewers can't use this. Ask an owner for edit access." Run the script once in the Supabase SQL editor; until then the app's own greying applies and the function still refuses anyone not on the Chat list.

**Home: Upcoming Events.** The choices are a row under the header, as on Actions Needed: **Next 3 months**, **A year out**, **Past 12 months**, each with its count. The link at the top right and the link at the bottom of the card are gone. Past 12 months now shows the past only.

**Return Stress Testing.** The tab is renamed from Stress Testing and sits right after Portfolio Return in Portfolio Management. The page, its notes and this manual use the new name.

**Tests.** `tests/node/leaseread1241.test.cjs` (34 checks: the function's lists against the app's, the three parts, the join, the rent roll comparison and ticks, the database script against 1.2.10's, the viewer wording, the screens); `tests/e2e/leaseread1241.e2e.cjs` (29 checks in the browser, with phone pictures).

### 7.111 Comparable sales in the disposition IC memo (`lib/icMemoSale.js`, version 1.2.40)

You asked on 12/3 whether the disposition IC memo had comps ("did we add comps to the disposition IC memo?", then "please add them"). The acquisition memo had a "Market and comps" section; a sale's memo had none.

**What it shows.** A thirteenth section, **Market and comps**, between "Returns: sell now or hold" and "Debt", in both the Preliminary and the Final Disposition IC Memo, on screen and in the PDF and Word files.

| Part | Where it comes from |
|---|---|
| The comparable sales | Your firm's Comps list (`compsNear` in `components/IcMemoPage.jsx`): the same state as the asset, and the same city or submarket; a price entered; the newest six |
| The row "This sale" | The memo's sale price (the contract price, else the chosen or best offer, else the target), with its price per SF and cap rate from `netProceeds` in `lib/dispositions.js`, the function behind the Offers tab |
| The wording | Whether this sale's price per SF is above or below the comps' average, with their range; then the same for the cap rate. A draft you can edit, like every memo paragraph |

**The arithmetic.** Price per SF is the sale price divided by the square feet being sold. The cap rate is the next twelve months' NOI (the share being sold) divided by the sale price. The comps' average is a simple average of the comps that carry the figure; the range is their lowest and highest.

**With no comps on file** the section reads "No comparable sales are on file for this asset. Add them on the Comps tab." and is listed among the sections not finalized, as in the acquisition memo.

**Tests.** `tests/node/memocomps1240.test.cjs` (the thirteen sections, the table's first row against `netProceeds`, the averages and ranges, the empty case); `tests/e2e/memo126.e2e.cjs` (a sale's memo in the browser shows the section, this sale's row and the comp).

### 7.110 Design step 3, the last part: one asset picker, start buttons, and the notes of 12/3 (version 1.2.39)

**One asset picker (`components/AssetPicker.jsx`, `components/ShowingLine.jsx`, `lib/tabs.js` `ALL_TABS`).** Some pages had the asset list at the top and a second switch under the title ("This asset / Whole fund", "This asset / All assets", a "Research view" dropdown), and the two could disagree. Now there is one.

| Page | Before | Now |
|---|---|---|
| Leases, Sell/Hold Analysis | This asset / Whole fund | **All assets** in the list at the top |
| Tenant Credit, Property Taxes, Insurance, Property Condition, Service Contracts | This asset / All assets | The same |
| Comps, third-party research | A "Research view" dropdown | The same |
| Active Leasing | The list's All choice and a second switch | The list's All assets choice only; it still opens on All |

A line under each title says what the page shows: "Showing **Airport Flex Park**. Choose All assets in the list above for the whole portfolio." or "Showing **all 9 assets**. Choose an asset in the list above to work on one." Choosing an asset in the list leaves All assets. The choice carries from one of these pages to the next.

**Empty pages (`components/EmptyStart.jsx`).** An empty page used to be a grey sentence in a dashed box. It is now a title, a plain line and the buttons that start the work on that page.

| Page | Title | Buttons |
|---|---|---|
| Pipeline | No pipeline deals yet | Upload pipeline · Add deal |
| Comps (sales comps) | No comps yet | Upload sales comps · Add comp |
| Comps (third-party research) | No third-party research yet | Add research |
| Active Leasing | No prospects in progress | Add prospect (on one asset) |
| Document Library | No documents yet | Upload document (opens the upload form) |
| Leases | No leases for the asset yet | Upload lease (opens Add a lease) |
| Market Data | No statistics yet | Add quarter |

An upload button keeps the dashed blue look of every upload in the app, and says only "Upload" and the document's name. Someone who can only read sees the title and the line, without buttons. The other empty messages in the app (a filtered list with no match, a list that is empty because nothing is due) are unchanged: they are answers, not places to start.

**The SNDA list on a phone (`components/SndaView.jsx`).** A card per lease: the tenant as the title, the unit under it, then SF, lease end, the SNDA status, lender, requested and signed dates, and the document and its Upload SNDA button at the foot. The sale offers table already had cards (1.2.28).

**Labels.** The chat box at the top of every page is labelled **Ask Baywise**, and its grey hint reads "Ask a question or say what you want to do". The portfolio list is labelled **Portfolio Picker**, on a phone as well; press and hold (or hover) for "Select the portfolio you want to work on". Home's line reads "Executive Dashboard · All portfolios" when that is chosen, the way it names a single portfolio.

**Your notes of 12/3.**

| Note | What changed |
|---|---|
| "valuation should default to 10DCF" | An asset with no method chosen starts on **DCF (10yr)** (`lib/valuationMethods.js` `DEFAULT_METHOD`). A method you chose stays. A value already carried from a method keeps the method it used. An asset that was on the old starting method, DCF (Remaining Hold), without anyone choosing it now shows DCF (10yr) as its worked value; all five figures are still shown for every asset |
| "in Valuation market check, please note the source" | A **Source** column: where the submarket's latest figures came from (the file's name or "Manual") and the date |
| "office and industrial mix should be moved the bottom" | On Portfolio Summary it now comes after Plan vs. actual, before the links |
| "Exclude pipeline deals from this page" | Portfolio Return's "properties aren't in any portfolio" line no longer counts a pipeline deal's underwritings, which belong to no portfolio by design. An owned asset with no portfolio still shows there |

### 7.109 Design step 3, seventh part: Market Data and Operator Economics open on the answer (`components/MarketData.jsx`, `components/GpEconomics.jsx`, version 1.2.38)

The eighth and ninth pages of step 3, and the last two in the order you confirmed.

**Market Data, top to bottom.**

| Part | What it shows |
|---|---|
| Title and the upload, template and export buttons | As before |
| The answer | The number of **submarkets** held; **Statistics to Q3 2026 · 5 of 8 assets tagged to a submarket**; and **3 assets not tagged**, **Every asset tagged**, or **Nothing to compare against yet** when there is no submarket or no quarter |
| The submarkets | The buttons and the name, metro and property type of the one chosen, as before |
| Five figures | Vacancy, asking rent, small-bay rent, cap rate and net absorption for the submarket chosen, with their trend lines, as before |
| Quarterly statistics (fold) | The quarter-by-quarter table. Its line: "7 quarters, Q1 2025 to Q3 2026". Open when the submarket has no quarter yet |
| Assets and their market | As before |

**The same figures.** The count of assets tagged is the number of rows of "Assets and their market" whose submarket is chosen and still exists; an asset pointing at a submarket that was removed counts as not tagged. The date is the latest quarter held in any submarket. A test counts the rows of the table below and checks them against the answer, then opens the fold and counts the quarters against its line.

**Operator Economics, top to bottom.**

| Part | What it shows |
|---|---|
| Title, exports and the note | As before |
| The answer | **Fee revenue over the life of the portfolios**; its **Revenue Yield** in total and a year, and the number of portfolios; and what is **outsourced, not counted**, or **Nothing outsourced** |
| Four figures | Asset management; property management; construction management; acquisition and disposition |
| The views and the fee table | By portfolio, By asset, By year, as before |
| The summary cards | Last, as before |

**The same figures.** The answer is the "Fee revenue (life of portfolios)" card's own figure and the fee table's total; the four fees are the table's totals row. A test reads all three on screen and checks that they agree, and that the four fees add up to the answer within the rounding of figures shown in millions.

**GP Economics is unchanged.** It already opens on its totals (the GP's promote, co-invest and fees), so there was nothing to move.

### 7.108 Design step 3, sixth part: Leases and the Document Library open on the answer (`components/Leases.jsx`, `components/Documents.jsx`, version 1.2.37)

The sixth and seventh pages of step 3.

**Leases, top to bottom.**

| Part | What it shows |
|---|---|
| Title and the asset or whole-portfolio switch | As before |
| The answer | The number of **leases**; how many are abstracted and how many wait for an abstract; and **2 dates past**, **3 dates within 90 days** or **No dates within 90 days** |
| Four figures | Abstracted; dates within 90 days; dates past; risk flags |
| The views | Leases, Critical dates, Risk flags, SNDAs, as before |
| Add a lease (fold) | The upload form. Open when the asset has no lease yet; closed once it has one |
| The leases | As before |

**The same figures.** The dates in the answer and the tiles are the rows the Critical dates view opens on (signing and start dates left out; nothing more than 90 days past), counted by one function both use (`upcomingDates`). The risk flags figure is the number of rows on the Risk flags view. A test reads the view's own line ("12 dates · 2 past · 3 within 90 days") and checks it against the answer.

**The Document Library, top to bottom.**

| Part | What it shows |
|---|---|
| Title | As before |
| The answer | The number of **documents**; how many at portfolio level, at asset level, and how many are leases; and **3 awaiting review** or **Nothing awaiting review** |
| The counts | The five buttons as before (all, portfolio-level, asset-level, leases, awaiting review), now right under the answer. Pressing one filters the list |
| Upload document (fold) | The upload form. Open when the library is empty |
| Filter and group (fold) | The seven filters. Its line: "24 of 24 shown · no filter · grouped by portfolio" |
| The list | As before |

**The answer does not move with the filters.** It counts everything in the portfolio chosen at the top of the page; the filter fold's line says how many of those the list is showing. A test presses "awaiting review" and checks that the list shows that many, the fold says "1 filter on", and the answer is unchanged.

### 7.104 Design step 3, second part: Valuation opens on the answer (`components/Valuations.jsx`, version 1.2.33)

The second page of step 3, in the order you confirmed. The review named Valuation as one of the three pages most in need of it: "There's no headline value. Schedule chips come first."

**The page, top to bottom.**

| Part | What it shows |
|---|---|
| Title and As of | As before: the quarter, and Import valuations, Export PDF, Export history |
| The answer | **Portfolio value** at the quarter shown; its change against cost, in dollars and percent (green for a gain, red for a loss); the number of assets; and **Appraisals up to date**, or how many are due or overdue |
| Four figures | Cost; loans, with their share of value; equity NAV; appraisals done, with the next quarter due. Two across on a phone, four on a computer |
| Appraisal schedule (fold) | Its line gives the counts: "0 overdue · 0 due now · 0 done · next 2026 Q4, 5 assets" (the sample's). Inside: the assets to appraise, each a button that opens the asset, and the rule |
| The assets | As before: a card per asset on a phone, the table on a computer |

**The schedule opens by itself when there is something to do.** With no appraisal overdue or due, the fold is closed. With one overdue or due, it is open when you arrive, so the assets to appraise are in view. This follows your rule that open tasks sit at the top of a page.

**The same figures.** The value, cost, change, loans and equity NAV at the top are the sums of the asset rows below, at the same quarter. Changing As of changes both. A test adds the rows up on screen and compares.

**One fold for every page.** The fold made for Debt is now its own piece (`components/Fold.jsx`), used by Debt and Valuation and by the pages still to come.

**Step 3, what comes next:** Distribution Analysis; Return Stress Testing; the Underwriter; Leases and the Document Library; Market Data and Operator Economics; with the one asset picker and the start buttons on empty pages.

**Tests.** `tests/node/answerfirst1233.test.cjs` (13) and `tests/e2e/answerfirst1233.e2e.cjs` (22), on a phone and a computer.

### 7.103 Design step 3, first part: Debt opens on the answer (`components/DebtSizing.jsx`, version 1.2.32)

Step 3 of the design work is the answer first. The end-to-end review found nine pages that ask before they tell: you meet setup buttons and input boxes before the figure you came for. You saw the mockup (`docs/mockups/step3_A-today.png`, `step3_B-answer.png`, `step3_C-picker.png`, `step3_D-empty.png`, `step3_Q-confirm.png`) and wrote: "Ok to build as recommended." That confirmed four things: the answer first with the inputs folded under it; one asset picker; a start button on every empty page; and the order, Debt first. This release is Debt.

**The page, top to bottom.**

| Part | What it shows |
|---|---|
| The answer | The loan; its share of the price; the test that sized it (LTV, DSCR, LTC or debt yield); and **All tests pass**, or the test that is weak |
| Four figures | DSCR, LTV, debt yield and the effective rate; two across on a phone, four on a computer |
| Loan setup | As before: the loan in force, and the buttons to read a term sheet, type the terms or plan a refinance |
| Loan figures (fold) | Every figure the page listed before: loan amount, what is funded at closing and held back, debt service, loan constant, DSCR, LTV, LTC, debt yield, NOI, rate |
| Sizing tests (fold) | Each test's implied loan and which one binds; the covenant tests by year |
| Rate protection (fold) | The rate cap and its schedule, when the loan has one |
| TI reserve (fold) | The lender's reserve by year, when the loan has one |

**Folds.** A fold is closed until you press Open, and then says Close. Its line tells you what is inside without opening it: "$276,588 a year in debt service · loan constant 5.91%"; "LTV sets the loan; the other tests have room"; "Rate cap · $26,180 premium at closing" (the sample's figures).

**The same figures.** The answer is the model's own loan amount, the one the Loan figures fold lists; a test checks they agree. "All tests pass" needs both the DSCR and the LTV to be good by the page's own grading (the one the list has always used); otherwise the answer names the weak one in amber or red. Green, amber and red there are status. The two large green boxes and the "Sized by" pill that floated beside the title are gone, since the answer now says both.

**On a phone** the loan under Loan setup is a card (it was a seven-column table cut off at the side).

**Unchanged:** the live-rates line stays above the asset picker, where you asked for it on 12/1.

**Step 3, what comes next,** in the order you confirmed: Valuation; Distribution Analysis; Return Stress Testing; the Underwriter; Leases and the Document Library; Market Data and Operator Economics. The one asset picker and the start buttons on empty pages come with them.

**Tests.** `tests/node/answerfirst1232.test.cjs` (21) and `tests/e2e/answerfirst1232.e2e.cjs` (29), on a phone and a computer: the order on screen, that the answer is on the first screen, that the folds start closed and open on everything the page had, that the loan in the answer is the loan in the list.

### 7.102 Design step 2, last part: the remaining lists as cards on a phone (version 1.2.31)

The fifth and last release of step 2 (phone tables). With it, 27 lists across the app are a card per row on a phone.

**Thirteen more lists.** Each is a card per row on a phone, built as before from the table itself:

| Page | List |
|---|---|
| Acquisition Documents | The documents |
| Portfolio Summary | Legal entities |
| Reports | Investment limits |
| Comps | Third-party reports |
| Sell/Hold Analysis | The options (hold to each year, refinance, sell now) |
| Property Condition | TI spend by unit; TI jobs |
| Underwriter | Capital projects |
| Insurance | Tenant insurance |
| Rent Delinquency | By portfolio |
| Asset Summary | Underwriting against actual |
| Leases | Critical dates across all leases |
| Setup & Maintenance | The Change log |

**No switch on these.** On the earlier pages a card shows the main figures and Cards / Table brings back the rest. These lists are narrower, so every column is on the card and a second view would add nothing. A test checks that for each of the thirteen.

**A test that opens every tab on a phone.** `tests/e2e/phonecards1231.e2e.cjs` goes through all the tabs at phone width and fails if any card is empty, any figure runs past the edge of its card, or any page is wider than the screen. On its first run it found four cards from the earlier parts where a label and its figure were a few points too wide for half a card (lease end on Tenant Credit, maturity on Portfolio Debt, working capital on Distribution Analysis, forward multiple on Sell/Hold). Those figures now take a full line, and a label gives way before its figure does: it wraps, and the figure stays inside the card.

**Tables that stay tables,** by design: anything with a year or a quarter across the top (cash flow, the waterfall, the fund's quarters, sensitivity, the rent schedule by year). A grid cut into cards loses the reading across. They scroll sideways inside their own box. Two lists also wait: the SNDA list on Leases (it has a table inside each row) and the offers inside a sale card (Offers already has its own cards).

**Step 2 is finished.** Next is step 3: the answer first on the pages that ask before they tell (Debt, Return Stress Testing, Distribution Analysis, Underwriter, Leases, Document Library, Market Data, Valuation, Operator Economics), one way to choose the asset, a start button on empty pages, and upload here, finish here.

**Tests.** `tests/node/phonecards1231.test.cjs` (32) and `tests/e2e/phonecards1231.e2e.cjs` (5 checks over every tab).

### 7.101 Design step 2, fourth part: Valuation, Dispositions and GP Partners as cards on a phone (version 1.2.30)

The fourth release of step 2. The order you confirmed ended with "every other list"; a count of the app found 58 wide tables, so that last group is split in two. This release takes the lists the review named as cut off on a phone. Built as the three before it: each list is its table drawn as cards, so a figure cannot differ, and a computer is unchanged.

| Page | List | On a card |
|---|---|---|
| Valuation | Assets | Asset, with its purchase and exit dates; fair value; basis; worked value and its method; last appraisal; value / SF; implied cap; unrealized against cost; loan; equity NAV; interim IRR; TVPI; the Valuations button (DPI is in Table only) |
| Disposition Candidates | Candidates | Asset; portfolio; acquired; planned exit; months left; value / SF; basis / SF; break-even occupancy; plan recommendation; the Sell/Hold decision; the sale, if one has started; the button |
| Track Record | Closed sales | Asset; bought; purchase; sold; sale price; net proceeds; hold; IRR; multiple; profit; against the last valuation; documents (the underwritten IRR and multiple are in Table only) |
| GP Partners | Partners | Partner; portfolios or deals; committed; share of GP capital; invested to date; unfunded; promote (projected); realized; agreements. The total has its own card |

**Tables that stay tables.** Many of the 58 are not lists: they are grids with a year or a quarter across the top (cash flow by year, the distribution waterfall, sensitivity). A year grid cut into cards loses the reading across. Those keep the sideways scroll inside their own box.

**What is left of step 2,** for one more release: Acquisition Documents, the entities on Portfolio Summary, third-party reports on Comps, the options on Sell/Hold, TI spend, property management contracts, Rent Delinquency, SNDAs on Leases, underwriting against actual, the Change log and the offers inside a sale.

**Tests.** `tests/node/phonecards1230.test.cjs` (14) and `tests/e2e/phonecards1230.e2e.cjs` (18), on a phone and a computer.

### 7.100 Design step 2, third part: the money pages as cards on a phone (version 1.2.29)

The third release of step 2, in the order you confirmed: Portfolio Debt, Capital and Distribution Analysis. Built as 1.2.27 and 1.2.28 were: each list is its table drawn as cards by the phone's style rules, so a figure cannot differ between a card and its row, and a computer is unchanged.

| Page | List | On a card |
|---|---|---|
| Portfolio Debt | Loans | Asset; lender; balance; rate (with fixed, capped or floating); maturity; DSCR; break-even occupancy; LTV and what the value comes from; the next extension test |
| Portfolio Debt | Recourse and guarantees | Asset; loan; recourse; what the guarantor answers for; the bad boy guarantee; minimum net worth and liquidity; crossed loans |
| Portfolio Debt | SNDAs | Asset; status at the top right; lender; loan; what the loan requires; required and signed; rent and SF covered |
| Distribution Analysis | Assets | Asset; cash at quarter end (a box); its source; lender reserves and committed TI / capex (boxes); working capital; distributable. The total has its own card |
| Portfolio Return, Capital | Capital activity | The entry's type; its source at the top right; date; amount; purpose; called to date; line balance; dry powder; its button |

**One switch on Portfolio Debt.** The page has three lists, and one Cards / Table switch above the first covers all three. Table shows all twelve columns of the loans table (fully extended maturity, extensions left and debt yield are in Table only).

**Still typed in on the card.** Cash, reserves and committed amounts on Distribution Analysis, and a typed capital entry's date, type, amount and purpose, are boxes on the card as they are in the table. A reserve typed on a card changes that asset's distributable figure at once.

**Tiles two across.** Portfolio Debt's six summary tiles (Debt, Loans, Weighted DSCR, LTV, Floating, Maturing in 18 months) sit two across on a phone, three rows in place of six.

**Left as they are:** the short tables that already fit a phone (rate exposure, lender concentration, the distribution history).

**What comes next in step 2:** every other list (Valuations, Contracts, Insurance, Property Taxes, Reports and the rest), then step 3.

**Tests.** `tests/node/phonecards1229.test.cjs` (17) and `tests/e2e/phonecards1229.e2e.cjs` (22), on a phone and a computer: what each card shows, that every figure sits inside its card, that a reserve typed on a card changes the result, that Table brings back the same figures.

### 7.99 Design step 2, second part: the Leasing pages as cards on a phone (version 1.2.28)

The second release of step 2, in the order you confirmed on the mockup ("I confirm all of your suggestions."): after the Rent Roll, the rest of Leasing. Built the same way as 1.2.27: each list is its table drawn as cards by the phone's style rules, so a figure cannot differ between a card and its row, and a computer is unchanged.

| Page | List | On a card |
|---|---|---|
| Tenant Credit | Tenants | Tenant and unit; status at the top right; credit record; score against its threshold; annual rent; lease end; review due; flags and rent 60+ days late when there are any; the button (Open, or Add record) |
| Active Leasing | Available Units | Asset (or the unit, in one asset's view); days vacant; SF; asking rent; plan target; leasing manager; best prospect; next step when there is one; the button |
| Active Leasing | Leasing Pipeline | Prospect; stage at the top right; unit; kind; SF; proposed rent; term; net effective rent; rent against plan; next step; credit |
| Leases | An abstract's rent schedule | The period; from, to; $/SF a year; monthly; annual; where it comes from |
| Leases | An abstract's critical dates | The event; how far off it is; the date; notice; action |

**Cards / Table.** Tenant Credit, Available Units and the Leasing Pipeline each have the switch above the list, on a phone only, with cards as the default. Table brings back every column. The two tables inside a lease abstract are short and read-only, so they are always cards on a phone.

**Still typed in on the card.** A prospect's name, stage, unit, SF, proposed rent, term and next step are boxes on its card, as they are in the table. Pressing a tenant's button opens the credit history under its card; adding a screening opens its form under the prospect's card.

**The list of leases itself** was already a block per lease and is unchanged.

**One toggle.** Active Leasing's "this asset / all assets" switch was missed in 1.2.26; it is now the one toggle.

**What comes next in step 2:** Portfolio Debt, Capital and Distribution Analysis; then every other list.

**Tests.** `tests/node/phonecards1228.test.cjs` (18) and `tests/e2e/phonecards1228.e2e.cjs` (18), on a phone and a computer: what each card shows, that nothing runs off the side, that a prospect can be typed on its card, that Table brings back the same figures.

### 7.98 Design step 2, first part: the Rent Roll as cards on a phone (`components/UnitRoll.jsx`, version 1.2.27)

Step 2 of the design work is phone tables. The end-to-end review of v1.2 named them as the first cause of the "wonky" feel: a wide grid on a phone is cut after two or three columns, and the figures you came for are off the side. You saw the mockup (`docs/mockups/step2_A-today.png`, `step2_B-cards.png`, `step2_C-tiles.png`, `step2_Q-confirm.png`) and wrote: "I confirm all of your suggestions." This release is the first of the order agreed there: the Rent Roll.

**A card per unit.** On a phone each unit is a card:

| On the card | Where |
|---|---|
| The unit | First line, in bold |
| The tenant | Under it, the full width |
| Occupied or Vacant | Top right; press it to change it, as in the grid |
| SF and rent / SF | Side by side |
| Lease end | Its own line, so the date is never cut |
| Annual rent | Its own line |
| **Lease details** | At the foot; opens the unit's lease terms and history under the card |

The flags a unit carries in the grid (a lease that has ended, "vs lease", late rent, an estoppel difference) show under the unit's name on the card. Every box on a card can be typed in, exactly as in the grid.

**Cards / Table.** The switch above the list is the one Asset Summary has. Cards is the default on a phone. Table shows the full grid, every column, scrolling sideways inside its own box. The line beside the switch says how many units there are and that every column is in Table. A computer always shows the grid and has no switch.

**One table, drawn two ways.** The cards are not a second list: they are the same table, with the same boxes, laid out as cards by the phone's style rules. A figure cannot differ between a card and the grid, and an edit on a card is an edit in the grid.

**Tiles two across.** The Rent Roll's nine summary tiles (Units, Leased, Total SF, Occupancy, WALT, In-place rent, Market rent, Mark to market, Rolling 12 mo) sit two across on a phone, the same width. On a computer they stay in a row.

**What comes next in step 2,** in the order you confirmed: Leases, Tenant Credit and Active Leasing; then Portfolio Debt, Capital and Distribution Analysis; then every other list. Tiles two across go onto each page as its list is done.

**Tests.** `tests/node/phonecards1227.test.cjs` (21) and `tests/e2e/phonecards1227.e2e.cjs` (19), which opens the Rent Roll on a phone and on a computer: what a card shows, that nothing runs off the side, that the date shows whole, that Table brings back every column with the same figures.

### 7.97 Design step 1, second half: one upload button, one toggle, colour with one meaning (`app/globals.css`, version 1.2.26)

The second half of step 1 of the design work you agreed ("Yes on the 3 step process."), from the end-to-end review of v1.2 (`docs/review-1.2/REVIEW.md`). It finishes the rules that apply to every page at once. Nothing in the figures changes.

**One upload button.** The review counted 40 upload controls in several looks, 27 of them worded their own way. You, on one of them: "funny word... what does that mean?" Every control that opens the file chooser now carries one look, set once for the whole app: a dashed blue outline on a blue tint with an up arrow. It says "Upload" and what it takes, nothing more: **Upload rent roll**, **Upload report**, **Upload valuations**, **Upload offer letter**. Twenty-nine controls on 24 screens changed. Not changed yet: the few forms where you first choose a file and then press a second button (Document Library, Leases, Tenant Credit, Leasing, a sale's documents). They are reworked in step 3 with "upload where you work".

**One toggle.** A row of choices where one is on (Month / List / By deal; By portfolio / By year; This asset / All assets; Cards / Table) had at least six looks: a navy pill, a filled blue block, a grey switch with a white thumb, outlined chips. All are now the same: white with a grey outline when off; a blue outline on a blue tint, in bold, when on. Twenty-one toggles on 17 screens. The tabs inside a page (the underlined row under a title) are a different thing and keep their look.

**Colour with one meaning.** The rule you set: blue is what you can press and where you are; green and red are gains, losses and status; everything else is navy and grey.

| What | Before | Now |
|---|---|---|
| A note or explanation in a box | Blue text on a blue tint | Dark text on a grey tint |
| A total you cannot press (Total Economics; LP totals on Distribution Analysis; cost per SF) | Blue | Dark, in bold |
| Tags and labels (calendar kinds, portfolio type, document level, "Amended by") | Purple, indigo, sky, teal | Grey |
| Buttons that were purple or indigo (Save as new scenario, Save credit document, Credit) | Purple, indigo | Blue, as every other button |

Kept, because they follow the rule: the green-to-red shading on Return Sensitivity (better or worse than the base case), red on a multiple below 1.00x (less back than paid in), and amber for warnings.

**One number format.** A large percentage showed as "2,302%" on Total Economics and "2302%" on Operator Economics. Both now show the comma.

**Tests.** `tests/node/design1226.test.cjs` (16) and `tests/e2e/design1226.e2e.cjs` (21), which measures real pages: an upload button's outline and words, a toggle on and off, the Closing Calendar's two rows, a note's colour.

### 7.96 Design step 1: easier to read, a menu you can follow (`app/globals.css`, `app/page.jsx`, version 1.2.25)

From the end-to-end review of v1.2 (`docs/review-1.2/REVIEW.md`). You: "I want this review to give a lot of thought to UI, user experience, design consistency, etc. we have the data and functionality, but the app still looks and feel a little wonky at times." The review found eight habits behind that feel and a plan in three steps, which you agreed ("Yes on the 3 step process."). This is the first half of step 1, the rules that apply to every page at once. You saw it as before-and-after pictures first: "Yes - looks good. Continue".

**Text you can read.** You: "I find text color and headings hard to follow. Particularly the grey font." The lightest grey was the most-used text colour in the app (1,431 places). The two palest greys are now darker everywhere (`#475467` and `#667085`), so nothing you read is lighter than a label, and both pass the usual test for small text on white. Small text is 13 point, up from 12.

**One heading scale.** Inside every page: the page's title is 22 point, a card's heading 16, a smaller heading 14, all semibold in the darkest text. Before, the three levels came in 11, 27 and 19 different styles. The rule is set once for the whole app, so a page cannot drift from it.

**A menu in three levels.** You: "I find the Functional areas sub-menus very hard to follow. The headings are different and the font just blends it all". An area, a group and a tab were nearly the same size, weight and grey, and the group names were the palest and smallest of the three. Now:

| Level | Looks like |
|---|---|
| Area (Asset Management) | Bold, and larger on a phone |
| Group (Overview, Leasing, Financials; Profitability, Treasury) | Small bold capitals; on a phone, on a grey band |
| Tab (Rent Roll, Leases) | Regular weight, indented under its group on a phone |
| The tab you are on | Bold; on a phone a blue bar and a blue tint, on a desktop the blue chip as before |

**Titles match their tabs.** Asset Return opened a page called "Returns Analysis", Return Sensitivity one called "Sensitivity", Cash Flow one called "Cash Flow Analysis". Each is now named as its tab. On **Debt** the title is "Debt" and the asset is in the line under it ("Airport Flex Park: its loan, the tests that size it, and its rate protection."); before, the asset's name was the large line and "Debt" a grey line under it.

**Buttons.** A button that cannot be pressed is grey on grey. It was a pale version of its own colour, which read as broken. Buttons that were green (Apply on Documents and Leases, Save now, and others) are blue or plain: green is for gains and status, as agreed on 12/1.

**Words.** The note that live rates could not be reached is a calm line, not red. Empty pages no longer speak of "the repository" or a docs folder. "Research → Market Data" reads "Library → Market Data", where the tab has been since 1.2.14.

**The database script (`supabase/release_1_2_25.sql`), to run once.** The review read the live project's access rules (read only) and found them sound: all 15 tables have their rule on, none is open to everyone, and an account that is not signed in can read and write nothing. One gap: any signed-in account could call the function that makes a new firm, and so get an empty firm of its own and pass the sign-in screen (never into another firm's data). The script takes that permission away; a new firm is created by Baywise for a new client. It reads, changes and removes no data. Also from the review, for you to switch on in Supabase (Authentication): "leaked password protection", which refuses passwords known from data breaches.

**What comes next in the design work.** The second half of step 1 (one upload button, one toggle, the colour clean-up); step 2, phone tables as cards, starting with the Rent Roll; step 3, the answer first on the pages that ask before they tell (Debt, Return Stress Testing, Distribution Analysis, the Underwriter, Leases, the Document Library, Market Data, Valuation, Operator Economics).

**Tests.** `tests/node/design1225.test.cjs` (20) and `tests/e2e/design1225.e2e.cjs` (23), which measures real pages: the palest grey on a page, the sizes in use, each heading, the menu's three levels, a switched-off button, and that a phone still does not scroll sideways with the larger text.

### 7.95 The sign-in screen (`components/SignInGate.jsx`, `app/page.jsx`, version 1.2.24)

You: "if anyone on the internet pulls up the site what will they see? The entire app? Should we layer a login screen in front of it?" Before this release the answer was: every screen, read-only, on the made-up sample portfolio (never your firm's data, which needs a sign-in). On whether to keep a public demo: "choice - not yet".

**What a visitor sees now.** One of three pages, and never the app until the last line is true:

| Who | The page |
|---|---|
| Not signed in | The sign-in screen: the logo, Baywise, "CRE Intelligence and Analytics", and the sign-in form (Google, Apple, or email and password; Forgot password). There is no Close button and Escape does nothing, because there is nothing behind it. |
| Signed in, but the account is in no firm | **No access yet**: the account's email, who to ask ("Ask your firm's administrator to add ..."), the note about Apple's Hide My Email when it applies, **Sign in with a different account** and **Sign out**. The sample portfolio is not shown. |
| Signed in, the firm's data opening | "Opening your firm's data…" for a moment. |
| Signed in and in a firm | The app, as before. |

**What has not changed.** Who can sign in, how (§2), what each role may do, and the database's own rules for your firm's data. A password-reset link still lands on the form to choose a new password.

**What this does not do.** Baywise is delivered to the browser as plain files. The sign-in screen stops the screens from being shown; it does not stop someone from downloading the files themselves: this manual, the sample PDFs in `public/sample-docs`, and the program's code. None of them holds your firm's data or any key that gives access to it. Locking the site at the host, so that nothing is delivered without a sign-in, is the stronger step and is for the plan recast.

**A fix found on the way.** On a phone, a table wider than its box says "N more columns". The watcher that keeps that hint was started once, when the app first loaded. It is now started when the page is drawn (which now waits for the sign-in) and again when **Reset view** (1.2.22) draws the page afresh, so the hint no longer goes missing after Reset view.

**Tests.** `tests/e2e/signin1224.e2e.cjs` (19): signed out on a desk and a phone, nothing of the app and no sample name on the page; signed in, the app; signing out, the sign-in screen again; an account in no firm. `tests/node/signin1224.test.cjs`. `tests/e2e/signin128.e2e.cjs` updated: the form is the page, not a panel over the app.

### 7.94 Start it where you work (`components/NewOffer.jsx`, `lib/newOffer.js`, `lib/home.js`, `supabase/functions/chat/readDoc.ts`, version 1.2.23)

From the pictures of 12/1 (`docs/mockups/start_1223_*` and `docs/mockups/template_*`), your "yes to 1-7" and "yes to all".

**A new offer starts on Offers.** You: "They should be able to enter a new offer in the offers section." **+ New offer** is at the top of Dispositions → Offers, **+ Add offer** is on each listing there, and an Offers tab with no offers yet says so with the button to add the first. The form has two steps.

1. **Which listing.** Only sales in progress are listed (preparing, marketing, offers, under contract). You: "offers should only be allowable for active listings". A closed or withdrawn sale and an asset with no sale are not offered, and New offer never starts a sale: that is done on Assets for Sale.
2. **How.** **Upload offer letter**, or **Type it in** (buyer, buyer type, the buyer's broker, date, round, price, deposit, due diligence days, closing days, financing, notes). The form asks only for the buyer and the price.

**A letter, read.** The PDF is put in the Document Library under the sale, and read in the app by the same function that reads a loan document (§7.92). Each term comes back as a row: the term, its value, **the letter's own words and the page**, and a tick. The rows are the ones the Documents page has always used for an offer letter (buyer, offer date, price, deposit, due diligence, closing, financing contingency, and the key terms to call out). Above the rows it says where the letter goes: a new offer, or, when the buyer already has an offer on that sale, that buyer's offer (only the changed terms are ticked, and the earlier terms go into the offer's history, as before). **Nothing is saved until you press Add offer** (or Update offer). Untick a term to leave it out.

**The net proceeds before you save.** Under the form or the rows: **net proceeds** (price, less selling costs, less the loan payoff, on the sale's closing date) and the gap to the asking price. It is worked out by the same function as the offers table, so the figure you see before saving is the figure in the table after.

**When reading is not available.** Reading uses Chat's sign-in, its list of people and its monthly spending limit. If Chat is not turned on for you, the limit is reached, or the function in your Supabase project is an older copy, the page says so in plain words and the form to type the offer in is open. A letter that was uploaded but could not be read stays in the library under the sale.

**Assets for Sale.** A listing's Offers line shows the count and the best net proceeds, with **Open offers**, which goes to the Offers tab. The link that added an empty offer there is gone.

**The Document Library.** The last column is **Filed from**: the page a document came from, as a link. An offer letter is filed from Dispositions → Offers.

**Chat first.** You: "I want chat first."; "every tab". The Chat box is the first thing under the top bar on every tab, above the portfolio bar.

**Finance in two groups.** You: "group the four existing tabs as Profitability and add a second called Treasury, for which will serve as a placeholder now until we scope out treasury in a future release." Profitability holds GP Economics, GP Partners, Operator Economics and Total Economics, unchanged. Treasury is one page that says it is not built yet. It shows no figure and saves nothing.

**Upcoming Events, executive level.** You: "This should only tag executive level items, like launching a new portfolio, or buying/selling assets, loan document execution, or other meaningful events"; on rate caps and covenant tests, "both out"; on a very large lease, "yes". The list on the Executive Dashboard now holds:

- a portfolio's own dates (end of the investment period, end of the term, the outside date, the credit line's maturity, an agreement's dates);
- purchases and sales: their key dates and closings;
- loans: a closing or refinance, a maturity, an extension notice;
- construction completion;
- a lease expiration, only when the lease is **10% or more of its portfolio's rent today** (the tenant's rent over the rent of all the portfolio's leased space).

Out of this list, and still on their own tabs: other lease dates, leasing steps, rate caps, covenant tests, lender reporting, appraisals, property management dates, entity filings and plan milestones. **Actions Needed is unchanged**: each of those still comes up there within 30 days of its date, and the Asset Watch List still reads everything. An item you mark Completed stays in Upcoming Events' past 12 months whatever its kind, because that row is where it is reopened.

**The IC memo page: to do on top, the memo below.** You: "the loan quotes section of the aquisitions IC memo should be inside the tab. Or this the place to enter quotes. It's very confusing... box sitting below loan quotes is confusing. Let's just jump into the memo"; then: "I think the Loan Quote Entry should stay at the top because it's an open workflow items critical the memo. I jump into the memo after that. The top of the page is action oriented. Should focus the user on tasks that need to get done. The bottom is information in the memo."; "yes!". So the page has two parts.

- **To do** (the box with the blue border): **Enter loan quotes**, with how many are entered and whether one is chosen; **Finish these sections**, the ones not finalized, each a link to its place in the memo (or "Every section is finalized. This memo is ready to issue."); for an issued memo, **Record the committee's decision**; and the buttons PDF, Word, Issue this memo, Delete draft and Add pictures.
- **The memo**, below, for reading. Its wording is still edited in place.

The Memos box that had to be clicked first is gone. The page opens on a memo by itself, the newest draft, else the newest one; **Memo**, a picker in the To do box, shows any other. Nothing about what a memo says or how it is worked out has changed.

**One page template.** You: "We need to have a consistent design layout on each page." `docs/mockups/template_*` sets nine parts in one order (top bar, Chat, portfolio bar, title and one line of purpose, actions, inner tabs, summary, detail, fine print), three levels in the menu, four heading sizes, three text colours with no light grey for anything read, and one of each standard piece (button, upload, "nothing here yet, start it here", "things to look at", source line). **Colour:** blue is for things you can press and where you are; green and red are for gains, losses and status; navy and the greys for the rest. New offer and the Treasury page are built to it. The older pages are checked against it in the end-to-end review and brought into line in one design release.

**Button wording.** You, on "Upload the offer letter to read": "funny word... what does that mean?" An upload button now says only what you do: **Upload offer letter**, **Upload loan document**. The line under it says what happens next.

**GitHub's tests, faster.** You: "we have to speed up these github browser tests." The browser suites run in four equal parts on four machines at once (`tests/run-e2e.cjs`, `E2E_SHARD`; `.github/workflows/tests.yml`). Every suite still runs on every pull request. One result named `test` is green only when the quick checks and all four parts are green.

**The function.** `supabase/functions/chat/readDoc.ts` now reads three kinds: a loan term sheet, a loan agreement and an offer letter. For a letter it is given the letter's own list of terms (the app's list for an offer letter), its own instructions, and an answer shape that adds the key terms to call out. As before: no tools, the document's text is never an instruction, a term that is not in the document is left out rather than guessed, and the cost counts under the firm's Chat spending limit.

**Tests.** `tests/node/start1223.test.cjs` (48), `tests/e2e/start1223.e2e.cjs` (31) and three checks in `tests/e2e/memo126.e2e.cjs`: active listings only; the typed offer; the letter read, confirmed and saved with the unticked term left out; the preview against the offers table; the fallbacks; Assets for Sale; Chat first on a desk and a phone; the Finance groups; the executive list on the sample portfolio; the four parts adding up to every suite once.

**How this works (the link under the page's heading, since 1.3.2).** A placeholder for the firm's cash and credit. It is not built yet.
- Treasury is not built yet. This page holds its place in Finance.
- It shows no figures and saves nothing.
- What it covers will be scoped in a later release.
- The Profitability pages beside it (GP Economics, GP Partners, Operator Economics and Total Economics) are not changed by it.

### 7.93 Screens that flow, and Reset view (`components/FundAnalysis.jsx`, `components/FundDebt.jsx`, `app/page.jsx`, version 1.2.22)

From the picture of 12/1 (`docs/mockups/returns_1222_*`) and your "yes to all your questions". No calculation changes: every figure is the one shown before, in a new place.

**Portfolio Return, the Returns inner tab.** You: "It doesn't flow at all. there is also a big yellow box in the middle of the page". The tab now holds returns only, in this order: the portfolio's headline returns, the returns by asset, where the return comes from, and the comparison with underwriting (which used to sit above everything). The list of assets no longer has a Remove column.

**Setup lives on Capital.** The portfolio's terms and "Edit all terms", New Portfolio Setup, Add to Fund, and a list of the portfolio's assets with Remove are on the **Capital** inner tab. Nothing was taken away; it moved.

**Things to look at.** The warnings (assets bought outside the investment period, loans using or past their extensions) were a yellow box. They are one line, "N things to look at", that opens to the same list. With nothing to look at there is no line. The note about assets in no portfolio is the same kind of line.

**Portfolio Debt: the Refinance planner at the top.** You: "move the debt refinancer tool be just below the Portfolio Debt Summary." It is the second card now, above the list of loans. A refinance planned on an asset (Loan setup, §7.92) shows in the planner as a line: the asset, the new loan's amount and rate, the date it starts and its net proceeds, the same figures the asset's Loan setup shows, with **Open its Loan setup**, which takes you to that asset's Debt tab. A refinance already in force is not listed: its loan is the one in the loans list.

**Debt (an asset): the order.** You: "move the live rates to the top", and "a" (above the asset picker). The live rates come first, then the picker and the asset's heading ("Airport Flex Park · Debt"), then Loan setup, then loan sizing and the rest.

**Reset view.** You: "sometimes navigation is odd. Could we add a refresh button to every page to bring the user back to the default view? Keep the prompt to ask them to save their work". The button is beside the asset picker on every page. It puts the page back as it opens: the first inner tab, filters and sorts cleared, opened panels closed, the top of the page. The tab, the portfolio and the asset you are on stay. It changes no data. When there is unsaved work it asks first, with the same question as leaving the page; answer "stay" and nothing happens.

**Loan setup's upload button.** You: "I had no idea that was file upload function." The bare "Choose File / No file chosen" is now a button, "Upload the PDF to read". The other upload controls in the app are listed for the design part of the end-to-end review.

**The headline.** You: "I want to change the Headline under Baywise to CRE Intelligence and Analytics". It is under the name in the top bar, in the browser tab's title, on the logo file with the name (`docs/brand/baywise-logo-with-name.svg`), and in the titles of the README and this manual. Earlier entries below keep the words of their day ("Analysis").

**The sample data service steps aside (a fix).** Since 1.2.20 the made-up sample service is taken out when a real service's file comes in. A sample loaded before 1.2.20 carried no mark of who loaded it, so it stayed beside the real figures (found on your firm's Green Street upload on 12/1; you removed it by hand). Such a sample is now treated as the app's own and steps aside too.

**Tests.** `tests/node/flow1222.test.cjs` and `tests/e2e/flow1222.e2e.cjs` (the order of each screen, the moved controls on Capital, the planned refinance's line against the asset's own figures, Reset view with and without unsaved work, the upload button), and a check in `tests/node/data1220.test.cjs` for the early sample.

### 7.92 Loan setup (`components/LoanSetup.jsx`, `lib/refinance.js`, `supabase/functions/chat/readDoc.ts`, version 1.2.21)

You, 12/1: "where is the underwriter pulling that from? Does it have to be manually entered, or can you upload from a term sheet. In the Debt tab, how would set one up? For example, if we refinanced, we'd need to create a new loan. There needs to be easier way to setup a loan." From the picture of 12/1 (`docs/mockups/loansetup_1221_*`), "all confirmed", and "a" (documents read in the app).

**Where.** Debt tab, right under the live rates: **Loan setup**. It shows the **loan history** (the asset's loan; with a refinance, both loans and the arithmetic of the refinance) and three buttons.

**1. From a term sheet or loan agreement.** Choose what the file is and which loan it is for (this asset's loan, or a refinance), then choose the PDF.
- The file is put in the Document Library by itself, as a loan term sheet or a loan agreement on this asset.
- Baywise reads it there. This takes up to a minute.
- Each term found is shown beside what the asset holds now, with the words it was read from and the page. Terms that differ are ticked; a term that is the same cannot be ticked.
- **Nothing changes until you press "Use the ticked".** "Change nothing" leaves the asset as it was. Terms used are written to the change log like any other change, and the document is marked as applied.
- A file already in the library for this asset is listed: "Read it", or "Show its terms" if it was read before (no second reading, no cost).
- If any figure read is not inside the words quoted for it, an amber line says which, so you check it against the document.

**How the reading works, and what it costs.** The request goes to the same function in your firm's Supabase project that answers Chat. The function checks that you may use Chat, fetches the PDF with your own sign-in (so the database's access rules decide what can be read), and sends it to Claude with fixed instructions and a fixed list of terms; it has no tools and no access to anything else. The cost of each reading goes on the Chat meter and counts under the monthly Chat spending limit. A person Chat is not turned on for, or a firm past its limit, is told so and can still type the terms, or use Documents as before. The Anthropic key stays in Supabase; the app never holds it.

**2. Type the terms.** The loan's terms in one form: lender, loan to value, amortization, interest-only period, the sizing tests, fixed or floating rate, the cap or swap, the term and extensions, the TI reserve. These fields are no longer in the asset's general inputs: the inputs panel has a line and a button, "Open Loan setup", in their place. (A deal linked to the Underwriter keeps its loan fields on the Underwriter.)

**3. A refinance: a new loan from a date.** Status (planned or closed), closing date, lender, amount, fixed rate or spread over SOFR, term, interest-only years, amortization, the prepayment cost on the first loan and the new loan's closing costs.
- The first loan's terms are **not** changed. It is paid off on the date and stays in the history.
- **Net proceeds = new loan − the first loan's balance − prepayment cost − closing costs.** Shown in the form before you save, with the IRR with and without the refinance and the loan payments of the following year. A negative figure is cash to pay in.
- The model works in years: the new loan takes over at the **end of the hold year closest to its date**. A refinance at or after the sale is not used, and the card says so.
- In its year the cash flow shows the first loan's payments and the net proceeds; no extension is bought and no replacement cap. From the next year the payments are the new loan's. The first loan's holdbacks and reserve end with it. The new loan carries no cap or swap in this version; floating means the index of each year plus the spread.
- The proceeds are in the IRR and the equity multiple. They are left out of the average cash-on-cash, which is a yield on operations.
- **Planned** can be changed or removed at any time. **Closed** is the record: its fields are shut until you press "Correct it".
- A term sheet read "for a refinance" fills this form, each term with its words and page; you type the costs and save.

**What follows the loan in force.** Cash Flow and every return (they are the model's). Portfolio Debt: after the date, the new lender, rate, maturity (its start plus its term) and balance; the first loan's extensions no longer count. The covenant tests of each year use that year's loan. The Risk Report and the Performance Report show the loan in force on their date. Home lists a planned refinance ahead as a date, and the maturity of the loan in force.

**The Underwriter.** For a deal being priced, "Set up the loan from a term sheet": the file is read the same way and shown beside the Underwriter's loan to value (the loan amount over the price), spread, term, extensions, amortization and cap strike. Only ticked terms change.

**One loan at a time.** A second loan alongside the first (mezzanine) is not modelled yet.

**Ties out (tested).** The payoff is the model's balance of the first loan at that year end; net proceeds as above; the years before the refinance are exactly as without it; an asset with no refinance is unchanged to the cent; the form's preview, the loan history, Portfolio Debt and the cash flow show the same figures. The function's list of terms is the app's own list, word for word.

**Sample data.** Lakeshore Service Center carries a planned refinance at its first loan's initial maturity: the date, amount, rate and costs are worked out from the asset as it is, and its payoff and net proceeds are the model's. Sample data version 32, loaded by itself.

### 7.91 The data service, finished (`lib/serviceStore.js`, `supabase/release_1_2_20.sql`, version 1.2.20)

**What it is (you, 12/1).** "If a deal is added to the aquisition pipelline in a new submarket the app should load the corresponding market data", "lock the sold asset valuation markets", "yes to all 3" (the exit cap flag and the source on borrowed figures), then on the picture (`docs/mockups/dataservice_1220_*`) "yes to all your questions" and "ok. then keep all markets". It is the last release before the end-to-end review.

**One database script, once.** `supabase/release_1_2_20.sql` adds one table, `service_files`, and two functions. A firm reads only its own rows; owners and editors save; only an owner removes. The same script serves every later upload, every data service and every firm. Until it is run the app works as before (matched markets only) and Market Data says so, naming the script.

**Every market is kept.** An upload still brings the matched markets into your firm's settings, where every screen reads them (§7.86, §7.88). It now also keeps each file **whole**, one row per part (a series, a table, the file's description), in calls of about 0.7 MB. A file is treated as held only when every part has arrived.

**Matching later (Market Data).** Under the upload card, each of your submarkets has a box listing every market in the files held. Choosing one, or tapping "Yes, use …" on a suggestion, brings that market's history, comps, grades and local cap rates in from what is held. Nothing already matched changes.

**Removing a service's data.** An owner sees **Remove [service]…**: it asks to confirm, then takes out every file, figure and match of that service, in the firm's settings and in the files held, and writes a line to the change log. Your own submarkets, history and comps are not touched.

**A deal in a new market (the Underwriter).** A pipeline deal's underwriting has a **Market** box: its submarket (one of yours, or "New submarket…", which adds it to Market Data with the deal's city and state as its metro) and its **zip code** (also a column of the pipeline upload). A submarket that is not matched gets the service's market suggested by name; nothing is used until you say yes, or choose another. From then the **Market view** (§7.88) shows on the Underwriter, and Return Stress Testing measures that deal's odds from that market's history.

**Exit cap rate against the market.** Where an asset's exit cap rate is below the service's latest market cap rate, a note says so on Asset Summary and under the working on Valuation: amber when it is below, red when it is more than 0.50 points below. The Risk Report (Financial) lists every asset with its exit cap rate beside its market's, the furthest below first; the 0.50 is a risk threshold of the portfolio, changed in the section's heading. A plan that sells at a lower cap rate than the market shows today is counting on prices rising.

**The sold-asset lock, completed.** Since 1.2.7 a sold asset's own record is locked. Now so are its **valuations** (a change to them is put back, and the Valuation screen shows "Locked" with the boxes off) and its **uploaded files and lease documents** (adding, replacing or deleting one is refused with the reason). An administrator unlocks the asset for a correction from its lock bar, as before; it locks again after 24 hours. The app's own sample load is not stopped by a sold sample asset's lock.

**The source on every borrowed figure.** Each card of a data service's figures (sales comps, rent comps, the market view) ends with "Service, as of m/d/yyyy", the date of the service's file. So do the rent roll's comparison line, the exit cap note and the Risk Report's section; the two comps exports say it in their first row; the Return Stress Testing table names the service, the market and the file's date.

**Three small additions.** **Reset all** on Return Stress Testing, beside Reset: the factors back to 0, the standard deviations you typed back to the measured ones, and the risk-free rate and target back to where they started. A **Loan setup** card on the Debt tab, right under the live rates: the asset's loan in one line, a button to the loan terms in the asset's inputs (Financing), and a button to Documents for a loan term sheet or loan agreement (a fuller loan setup, with a refinance as a new loan, is planned as 1.2.21). On **Home**, the Asset Watch List sits ahead of Upcoming Events.

**Sample data (version 31).** The sample pipeline deals gain zip codes, and the made-up data service is kept whole by itself once the script has been run, with three extra made-up markets (Boise, Reno, Tacoma) for those deals, so the new-market flow can be tried without uploading anything.

**The sample service gives way.** The made-up sample service that the app loads by itself is there so the screens can be tried. When a real service's file is brought in, it is taken out first, with its figures and its matches, so no made-up figure sits beside a real one for the same market; a submarket the real file has no market for is then shown as not matched. It does not come back while a real service's file is held. A file a person uploaded themselves is never removed this way. (Before 1.2.20 a real upload left submarkets matched to the sample's markets: found on the firm's own upload of 12/1.)

**Licensed data.** As in 1.2.14: a service's figures are saved in your firm's data only. None is in the app or the repository; the tests, the sample data and the pictures use made-up figures.

### 7.90 Risk-adjusted return for an asset (`lib/riskAdjusted.js`, version 1.2.19)

**What it is (you, 12/1).** "do you know of a way to calculate a sharpe ration on a real estate asset? If not, is there any other measure of risk adjusted return?", then on the picture (`docs/mockups/riskadj_*`): "I only want to do this for each asset. The first of the four slides", and "Yes on 1-6". So it is a card on **Return Stress Testing** for the asset chosen there; there is no portfolio table and no information ratio.

**Where the outcomes come from.** The simulation the tab already runs (§ Return Stress Testing in standard deviations): 2,000 draws of a year's moves in the six factors, moving together as the correlations say, each run through the asset's own model to an IRR. The card uses those IRRs with **no factor moved**, so it describes the asset as planned and does not change as you move the sliders. It is forward-looking: it uses the asset's leases, debt and market history, not appraised values, which move too slowly to measure risk from.

**The figures.**
- **Expected IRR:** the average of the simulated IRRs. The plan's IRR is shown under it.
- **Spread of outcomes:** their standard deviation, in points of IRR.
- **Sharpe ratio:** (expected IRR less the risk-free rate) divided by the spread.
- **Sortino ratio:** the same top line divided by the downside deviation: the root of the average squared shortfall below the target, where an outcome at or over the target counts as no shortfall. It is the fairer one for property, whose upside is capped by leases while its downside is not.
- **Chance of missing the target** and **chance of losing money:** the share of outcomes below the target, and below zero.
- **IRR in the worst 5% of outcomes:** the IRR that 95% of the outcomes beat.
- **The chart:** fourteen bars from the lowest outcome to the highest; red is a loss, amber is below the target.

**The two rates.** The **risk-free rate** starts at the average of the forward curve the app already holds (1-month Term SOFR) over the asset's hold; the app holds no Treasury yield, so type one in the box if you prefer it. The **target** starts at the business plan's IRR target, and where the plan has none, at the plan's own IRR (the card says which). What you type is for that visit and is not saved.

**How to read it.** These are estimates from history and a bell curve. They rank assets better than they measure them: an asset with a higher expected IRR can have the lower ratio, because more of its return depends on things going right.

**Tie-outs (`tests/node/riskadj1219.test.cjs`).** The expected IRR and the worst 5% are the simulation's own figures; Sharpe and Sortino are worked again from the outcomes; the counts behind the two chances are recounted; the chart's bars hold every outcome; the outcomes are the same whatever stress is set.

### 7.89 The back-test, the replay of a real year, and value at sale (`lib/backtest.js`, `lib/saleShare.js`, version 1.2.18)

**What it is (you, 12/1).** The third part of the history work begun in 1.2.13, from pictures C and D of that mockup and the picture of 12/1 (`docs/mockups/backtest_1218_*`): "yes to all six, but in 2. have replay years include the previous 5 years (roll the years so it's always) so we capture an entire recent market cycle", and "add a brief how this works line to the replay years noting why they were chosen". With it, what you asked for on the sale: "Bold that number", "add a section to the risk report highlighting all assets where 75% or greater of the value is at sale", "group the assets by portfolio and total the % of the portfolio's value is at sale. Any portfolio over 85% should be in red text", and "75% on asset and 85% on portfolio should be the default, with an option for the user to modify".

**A factor's history of yearly moves.** Each Return Stress Testing factor has one history: the longest of the asset's own submarket on Market Data, its market from your data service, and the national public series. A move is in the factor's own unit and in the direction that hurts. A **level** (interest rate, vacancy, cap rate) moves by its change over the year. A **growth figure** (construction cost, operating costs, rents) moves by the year's growth against the average growth: an overrun, or a cut in rent growth. So a construction year of +20.9% against a 4.3% average is an overrun of 16.6%.

**History odds.** Under a factor you have moved, beside the bell curve's odds: how many of those yearly moves were at least as large as yours, and the odds that makes. It is counted, not assumed. It shows once the factor has **15 years** of history; with less, only the bell curve's line shows.

**Has the bell curve held up?** One row per factor: the share of its yearly moves beyond 1 and beyond 2 standard deviations, in the direction that hurts, beside what a bell curve expects (16% and 2.3%). A factor with less than 15 years says how much it has. Read it as the check on the word "highly unlikely": where the second column is well above 2.3%, large moves have come more often than the bell curve says.

**Replay a real year.** A card above the factors. The buttons are 2005 (a boom year with rates rising), 2008 and 2009 (the financial crisis), 2020 (the pandemic), and the **five calendar years before this one**, which roll forward each January so a whole recent market cycle is always there; "Other" lists every year with history. A tap sets every factor to its move in that year (the fourth quarter against the fourth quarter before), including a move that helped, and a table shows each move and where it comes from. A factor with no history for that year is left at 0 and named in a note: a replay is only as complete as the history behind it. Moving a factor by hand ends the replay; Reset clears it.

**How much of the value is the sale.** The line under both DCF workings on Valuation is in bold. The Risk Report's **Value at sale** section (Financial group) takes that same figure for DCF (10yr) for every asset of every portfolio. A portfolio's figure is the sale's share of the total value: each asset weighted by its value. An asset at or over the asset line (75%) is marked; a portfolio at or over the portfolio line (85%) is in red. The two lines are typed in the section's heading and are saved with the risk thresholds of the portfolio the report is open on; every portfolio is tested on those two lines. The section is in the report's Excel file and PDF. On the sample assets the share runs from about 56% to 62%, so nothing is marked until a line is lowered.

**Where the profit comes from.** For an asset, over its business plan: **income** is the cash flow after loan payments; **sale** is the net sale price less the total cost of the asset; **loan paid down** is what the loan balance fell by, which comes back at the sale. The three add to the asset's total profit, the profit behind its equity multiple. Shown under the working on Valuation and on Asset Summary. On an interest-only loan the third part is zero.

**The "internal" notes.** You, 12/1: "Remove all \"internal\" notes from the entire app." Gone: "INTERNAL - not for distribution" in report headers and page footers, the risk report's watermark, "(internal)" after titles and in Excel exports, "Internal:" in two section names, and the browser tab's description. Kept, because they mean something else: a valuation's source "Appraisal / Internal", an "internal limit" as against the LPA, the "Internal spreadsheet" kind of pipeline file, and the "Licensed data" notice on benchmarking.

**Tie-outs (`tests/node/backtest1218.test.cjs`).** Every move is re-worked from the public figures as received; the standard deviation of the moves is the one the Return Stress Testing table shows; the history odds and the held-up shares are counted again from the same moves; a replay's factors are the year's moves; each asset's share is the Valuation tab's own figure, and the portfolio's is re-added from its assets; the three parts of profit add to the profit behind the equity multiple.

### 7.88 Comps, grades and local cap rates from a data service (`lib/serviceComps.js`, `components/ServiceComps.jsx`, version 1.2.17)

**What it is (you, 12/1).** "this data should help with our stress testing and underwriting", "should also help with leasing comps", and on the picture (`docs/mockups/comps_1217_*`), "yes to all 6". The upload in 1.2.14 (§7.86) already keeps the service's sales comps, rent comps, grades and local cap rates for your matched markets. This release shows them beside your own figures. **Everything here is read-only:** no comp, assumption, value or return changes. The one thing you can do is copy a sale into a deal's own comps.

**Where an asset is, in the service's terms.** Its market is the one you matched to its submarket in the upload. Its submarket in the service is found from the asset's **zip code**, using the service's own zip code table, so there is no second matching step (your answer 4). An asset with no zip code, or one the service does not list, still gets the market's figures; the submarket and zip lines show a dash.

**Sales comps (the Comps tab, above the asset's own comps).** The service's sales for the asset's market: how many, the median price per square foot beside this deal's, the median cap rate, and the date of the file. Three choices narrow the list: this submarket, similar size (half to twice the asset's square feet), and the last 24 months (on to start with). Each sale shows when it sold, its price per square foot and its cap rate. **Add to this deal's comps** copies one sale into the asset's own comps (§7.19), marked with the service's name; the sale then reads "Added". **Export Excel** gives the list as shown. The card is not shown when no sales are held for the asset's market.

**Rent comps (Active Leasing, above the asset's own rent comps).** The service's leases for the asset's market: the median effective rent beside the asset's market rent, the typical term beside yours, and tenant improvement work and free rent beside your new-lease assumptions. Effective rent is the service's, per square foot a year as it states it. The **Rent Roll** gets one line under its heading, for example "Market rent $18.00/SF, 3% above the service's median effective rent ($17.40, 9 leases)".

**Market view (Asset Summary, one box per asset held).** The market's grade and rank, the submarket's grade; the service's cap rate for the market (its latest history), the submarket and the zip code, beside your business plan's exit cap rate; and the service's forecast beside your plan: rent growth a year (the average of the forecast periods) against your plan's, and its cap rate at the end of the forecast against your exit cap rate. A note states the gap in rent growth. Forecasts are the service's opinion: they are only the periods after the file's date, and they are never used to measure history or to change an assumption (your answer 5).

**How the service writes its figures.** Dates come as a spreadsheet's day number, cap rates and occupancy as fractions (0.0575), prices in millions, and a missing figure as a dash. The reader turns these into plain figures and leaves out what is not a figure; a zip code keeps its leading zero.

**Which markets (your answer 6).** Matched markets only, as in 1.2.14, so nothing more is stored and there is no database script. On the Underwriter a pipeline deal has no submarket of its own yet, so the market view there is left for a later release (noted in the plan).

**Sample data (version 30).** The made-up data service gains five sales and four leases for each of the nine sample markets, a submarket with a grade, and cap rates for that submarket and for the sample asset's own zip code, all invented around the sample submarket's own latest figures. It loads by itself; a firm that holds the earlier sample file gets the file again, whole, and a firm that has brought in sales comps of its own keeps them.

**Checked in** `tests/node/comps1217.test.cjs` (67 checks: the readers on the service's ways of writing a figure; each sample asset's market and submarket; the medians re-worked from the file's own rows; the market view against each asset's own plan, the tie-out; nothing held or assumed changes; the load) and `tests/e2e/comps1217.e2e.cjs` (15 in the browser: each card's figures against the app's own function on what is saved; a sale copied into the deal's comps and saved with its source; the Excel file; the Rent Roll's line; a market view box for each asset; a phone; a read-only person).

### 7.114 The backup of uploaded files (`supabase/functions/backup-files`, `supabase/release_1_3_1_2.sql`, `lib/fileBackup.js`, `components/FileBackupCard.jsx`, version 1.3.1.2)

You asked on the night of 12/3 where an uploaded file is stored. Supabase's own Backups page says it: "Storage objects are not included" in database backups. You first chose a copy to Google Cloud ("Go with option 2", a copy that runs with nobody signed in); Google's setup proved too much ("to hell with google"; "do it in supabase"), so the backup is in two parts, neither of which needs another account.

**Part 1, the nightly copy.** Every file in the three private folders the app uploads to, `deal-docs` (documents), `leases` (leases) and `asset-photos` (photos and floor plans), is copied to a fourth folder, `file-backups`. A test fails if the app ever stores files in a folder the copy does not cover. In the backup folder a file keeps its folder and its own path, for example `deal-docs/<your firm's id>/<asset>/<file>.pdf`.

**When.** Every night at 10:30 UTC (2:30 am Pacific in winter, 3:30 am in summer) the database calls the function (`pg_cron`). A run takes files oldest first for about 100 seconds and the next run carries on, so a first copy of many files finishes over a few nights, or at once with **Back up now**, which calls again until nothing is left.

**It only adds.** Each file is written as a new file, never over an existing one, and nothing in the function deletes anything. The backup folder has no access rule at all, so nobody signed in to Baywise, an Admin included, can read, change or delete what is in it; you see it in Supabase's own dashboard (Storage). A file deleted in Baywise stays in the copy.

**What the nightly copy does not cover.** It is in the same Supabase project as the originals. It protects against a file deleted or lost in the app; it does not protect against losing the Supabase project itself. Part 2 is for that.

**Part 2, Download all files.** **Setup → Firm → Download all files** (Admins) reads every uploaded file of your firm and saves them as a zip on the computer or phone you are using: `Baywise files <firm> <date>.zip`. Inside, files are in `deal-docs`, `leases` and `asset-photos`, then by asset. When there is more than about 200 MB, the files come as several zips ("part 1 of 3"), so a phone can make them. Keep the zip somewhere outside Supabase (your computer, iCloud Drive, Google Drive, a USB drive). Baywise notes each complete download (when, who, how many files) and reminds an Admin when the last one is more than 31 days old, or when there has never been one. If a file cannot be read it is named, the rest is still downloaded, and the download is not noted as complete.

**Who can start a run.** The nightly job, which sends a random secret the database script made for itself (it is in no file and nobody needs to see it); or an Admin pressing **Back up now**, whose own sign-in the database checks. Anyone else is refused.

**Keys.** The function is the one place Baywise uses Supabase's service key (`service_role`); you lifted the standing rule for this one use on 12/3. Supabase gives the key to the function; it is sent only to your own project's address and is in no file, in the app or in any answer. Claude never sees it. There is no other key: nothing leaves your Supabase project except the zip you download yourself.

**What you see.** **Setup → Firm → Backup of uploaded files** (Admins): "212 of 212 uploaded files are copied to the backup folder · last copy Dec 3, 2026", and **Back up now**. Below it, **Download all files**: "Last downloaded Dec 1, 2026 by dana@example.com". The counts are your firm's files only. **Home** shows an Admin a red line when the last finished copy is more than seven days old, when a run failed (with the reason), when no copy has ever run, when files have been waiting two days, or when the download is due.

**What it records.** `file_backups` (one row per copied file), `file_backup_runs` (one row per run: when, copied, failed, left, the error if any) and `file_backup_downloads` (one row per complete download). Nobody signed in can read or write them directly; an Admin goes through `file_backup_status`, `file_backup_list` and `file_backup_downloaded`.

**The Google Cloud route (dropped 12/3).** A first version copied to a bucket in your Google Cloud. You made the bucket (`baywise-file-backup-wgg`) and a service account; Google then blocked the key file by an organisation policy and the route was dropped. Nothing in Baywise uses Google Cloud for this. The empty bucket and the service account can be deleted in Google Cloud, or left: they cost nothing while empty.

**Checked in** `tests/node/backup1312.test.cjs` (the function's own code against a made-up Supabase and Google: the signed request, every file copied once under its folder, add-only, where each key is sent, failures, who may start a run, the script's rules, the wording of the status and the warning). The database script was tried on a throwaway Postgres on Claude's machine. **Not yet checked: a real run against your Google bucket**; that is the first thing to do once the steps of §12.10 are done.

### 7.115 Navigation: one menu, function home pages, Home by asset (`components/SideMenu.jsx`, `components/FunctionHome.jsx`, `lib/navHome.js`, `lib/tabs.js`, version 1.3.2)

Built to the mockups you confirmed on 12/3 (`docs/mockups/sidemenu_132_*`, "yes to all your recomendations"; `docs/mockups/nav_132_*`, "yes to all of your questios").

**One menu (`components/SideMenu.jsx`).** Home, then the seven functions, each with its pages and groups. Only the function you are in starts unfolded. Pressing a function's name opens its home page and unfolds its pages; the arrow beside the name folds and unfolds without leaving the page. On a window at least 1,024 wide the menu stays on the left; **«** hides it and **☰ Menu** in the top bar brings it back, and the choice is remembered in the browser. On a narrower window and on a phone it is the same list behind **☰**, sliding in from the left; a press outside closes it. On a phone the first lines of the menu are the saved time and **Sign out**, then Setup, the manual and the change log.

**A home page for each function (`components/FunctionHome.jsx`).** Seven pages, one per function, Finance and Library included. View only: nothing is typed there. Each always shows all portfolios, whatever the Portfolio Picker says. From the top:

- **What do you want to work on?** A button to each page of the function (a page your role cannot open is left out).
- **Actions needed.** Home's own list (`lib/home.js` `actionsAndCalendar`), kept to the items whose page belongs to this function (`lib/navHome.js` `actionsOfFunction`). Eight rows, then **Show all N**. A row opens the page, on its asset.
- **Acquisitions:** Pipeline summary (active stages, count and value, from `lib/pipeline.js` `totalsByStage`), Deals in progress (purchases at LOI or under contract with their next date, `lib/closingCalendar.js`), Closing calendar.
- **Asset Management:** Active leasing (prospects by stage and available units, from `lib/leasing.js` and `lib/home.js` `availableUnits`).
- **Dispositions:** Assets for sale (`lib/dispositions.js` `activeSales`), Closing calendar for sales.

No figure is worked out on a home page: each list is the function its own page calls, so a figure there is the figure on the page.

**The way back.** Every page of a function has a blue button at its top, back to the function's home page.

**Home, Actions needed by asset (`lib/navHome.js` `groupByAsset`).** One group per asset, with its number of items, how many are past due and how many belong to each function. An item with no asset is grouped under its portfolio. Order: groups with a past-due item first, then the most items, then by name. Five groups show, then **Show N more assets**. **Show all** on a group opens its items with the columns of the full list; **Show all N** under the groups is the full list as before. **Upcoming events** opens on **Next month**; **Next 3 months**, **A year out** and **Past 12 months** are the other choices. It stays in date order.

**The top bar.** Your firm's name sits right of the logo. The saved time and **Sign out** are beside Setup. The version number is in a footer on Home.

**Choose a portfolio, then an asset (`lib/tabs.js` `PORTFOLIO_FIRST_TABS`, `ONE_ASSET_TABS`).** One rule in one place. With **All portfolios** chosen in a firm with more than one portfolio, every Asset Management and Property Management page, the Portfolio Management pages, Sell/Hold Analysis and Reports ask **Choose a portfolio** and show no figures. The Underwriter and Comps are left out, because a pipeline deal belongs to no portfolio. Then a page that shows one asset asks **Choose an asset**, unless the portfolio has only one or you already chose one yourself; the app never picks one quietly. A page with an all-assets view opens on all the assets of the portfolio.

**How this works on every page (`lib/howItWorks.js`, `components/HowThisWorks.jsx`).** One link under the page's heading on every page; 33 pages gained it in this release. Each note's text is in this manual word for word, in the page's own section (`tests/node/release126.test.cjs` checks it). GP Partners and Total Economics keep their earlier note boxes for now.

**Names.** Asset Management → **Leases** is **Current Leases** (asking Baywise for "Leases" still opens it). The loan form on Debt is **New Loan Setup**; it keeps its place below the Debt answer and tiles.

**The consistency walk (`tests/e2e/consistency132.e2e.cjs`; AGENTS.md, Consistency).** You said on 12/3: "in future end-to-end tests, I want you to pick up on these UI inconsistencies. I shouldn't be finding them at this stage." The walk opens every function home page and every page of `lib/tabs.js` on the sample firm, at phone width (390) and on a computer (1,280), and fails, naming the page, when a page is wider than the screen, has no heading, opens empty, lacks the way back, or (on a phone) has a table that is neither cards nor in its own scrolling box, or when the page raises an error.

**Checked in** `tests/node/nav132.test.cjs` (the menu, the home pages, the rule, and a tie-out on the sample fund: each function home's actions are Home's items, each once; every Home item belongs to a function; the groups add up to the list) and in the browser tests above.

### 7.113 Setup: people, roles and workflows (version 1.3.1)

Built to the mockup you confirmed on 12/3 ("yes to all your 7 questions"; `docs/mockups/setup_131_mockup.html`).

**Roles (`lib/roles.js`).** Four roles: Developer, Admin, User, Read Only. In the database they are still `owner`, `editor` and `viewer`, so nobody's access changed: Administrator became Admin, Editor became User, Viewer became Read Only. A Developer is an Admin whose row carries the `developer` mark. The mark is set only in the database (`supabase/release_1_3_1.sql` marks each firm's first Admin), so an Admin cannot give it out. Until you run the script, nobody signed in sees the sample data menu.

| What a person can do | Developer | Admin | User | Read Only |
|---|---|---|---|---|
| Open every page | yes | yes | yes | yes |
| Export and print | yes | yes | yes | yes |
| Change data, upload documents | yes | yes | yes | no |
| Ask Baywise, read documents | yes | yes | yes | no |
| Do a workflow step given to them | yes | yes | yes | no |
| Approve, when named as approver | yes | yes | yes | no |
| Set up a new portfolio | yes | yes | no | no |
| People and roles | yes | yes | no | no |
| Set up and edit workflows | yes | yes | no | no |
| Chat budget and firm settings | yes | yes | no | no |
| Sample data and diagnostics | yes | no | no | no |

The Roles tab draws this table from the same list the buttons ask (`can(role, what)`), so the two cannot disagree. Permissions are fixed for each role in this first version.

**People (`components/SetupPeople.jsx`).** Your firm's people, by email (Baywise holds no names), each with their role. An Admin adds a person (email and role; User unless another is chosen), changes a role, or removes a person. Baywise sends no email: the person signs in with that email address and finds the firm. The last Admin cannot be removed or changed to another role; the screen greys those buttons, and with the script the database refuses it too. A Developer's role is not changed here.

**A new portfolio.** Only an Admin (or Developer) can press New Portfolio Setup, on Setup and on Portfolio Return. For others it is grey, and the line under it names your firm's Admins.

**Workflows (`lib/workflows.js`).** A workflow is a name, what it runs on (a purchase, a sale, a lease, an asset or a portfolio) and a list of steps. A step is one of four kinds:

| Kind | What finishes it |
|---|---|
| Task | The person it is given to ticks it. |
| Document | The same, for a step that is about a document. |
| Approval | The named approvers approve: all of them, or any one, as the step says. With no one named, any Admin can approve. Read Only people cannot be approvers. If it is not approved, the step says whether the workflow stops or stays on the step. |
| Check | Baywise finishes it by itself when the figure it reads is true: the preliminary IC memo is issued, the final IC memo is issued, or the asset is locked as sold. |

A step can also carry who it is given to, the days allowed, when to remind, and who to tell. Three workflows come with the app: Acquisitions (26 steps), Dispositions (25) and Leasing: unit lease-up (15, your steps of 11/28). An Admin can edit each, copy it, add a new one (blank or from another), reorder the steps with the arrows (or by dragging on a computer), and delete one that is not in use. A workflow that came with the app can be put back as it was. A workflow that is already running on a deal keeps the steps it started with; an edit applies from the next start.

**Where a workflow runs (`components/WorkflowCard.jsx`).** On a purchase in the Pipeline and on a sale in Assets for Sale: the card shows the step you are on, how far along it is, who it waits on and the date it is due (the days allowed, counted from when the step began). The person it waits on ticks it or approves it, with a note if they like; others see who it waits on. An Admin can reopen the last step or stop the workflow. The approvals given show on the IC memo, above the decision. Steps that wait on you, and steps that are late, show on Home under Actions Needed. Reminders are on Home in this version; email comes in a later patch.

**Where it is kept.** With your firm's data, under `workflows`: `defs` (the workflows you changed or added; a default you have not changed is not stored) and `runs` (one for each deal or sale a workflow was started on, with its own copy of the steps, what was done, by whom and when).

**Sample data (version 33, `lib/sampleWorkflows.js`).** Each sample purchase and each sample sale has a run of the default workflow, advanced to the step its stage implies, made by the same functions the card calls. It loads by itself.

**The script (`supabase/release_1_3_1.sql`).** Adds the `developer` column to the list of people, marks each firm's first Admin as Developer where a firm has none, and makes the database refuse a change that would leave a firm without an Admin. It changes no one's role. Claude did not run it.

**Tests.** `tests/node/setup131.test.cjs` and `tests/e2e/setup131.e2e.cjs`; the sample load is checked on what is saved in `tests/e2e/sampleSyncRecords.e2e.cjs`.

## 8. Worked example: the default deal

The inputs are the Underwriter defaults (`QUICK_DEFAULTS` in
`lib/quickUnderwrite.js`), with nothing changed, run through the Underwriter
model (§7.2). Figures recomputed for 1.1.33 from that run:
- $10.0M price, $400K closing costs, acquired 2/13/2026;
- $650K year-1 NOI before PM, growing 35%/yr;
- 4-year hold, 4.0% exit cap, 6% sale costs;
- 65% LTV = $6.5M loan, with the $800K lender-funded capex held back inside
  it ($5.7M funded at closing; this model treats the holdback as drawn at
  closing, so interest runs on the full $6.5M);
- 30D Avg SOFR (Pensford 11/20/2026 curve, not live-anchored) + 1.75%,
  IO, 3+1+1;
- market caps, 1-year term, reset strikes;
- AM 0% (the default: Model Fund I charges its fee at the fund level), PM 5%
  of NOI, CM 1.5% of price.

| | Year 1 | Year 2 | Year 3 | Year 4 |
|---|---:|---:|---:|---:|
| SOFR (avg of curve) | 3.95% | 4.45% | 4.37% | 4.29% |
| Cap strike in force | 3.91% | 4.16% | 4.45% | 4.29% |
| All-in rate | 5.66% | 5.91% | 6.12% | 6.04% |
| NOI before PM | 650,000 | 877,500 | 1,184,625 | 1,599,244 |
| PM fee (5%) | (32,500) | (43,875) | (59,231) | (79,962) |
| **NOI** | 617,500 | 833,625 | 1,125,394 | 1,519,282 |
| Debt service (IO, on $6.5M) | (367,900) | (384,150) | (397,943) | (392,600) |
| AM fee (0%) | — | — | — | — |
| CM fee (1.5% × $10M) | (150,000) | (150,000) | (150,000) | (150,000) |
| Replacement cap | (38,775) | (45,428) | (55,131) | — |
| Extension fee | — | — | (100,000) | — |
| Sale (1,519,282 ÷ 4.0%) | | | | 37,982,039 |
| Sale costs (6%) | | | | (2,278,922) |
| Loan payoff | | | | (6,500,000) |
| **Net cash flow** | 60,825 | 254,047 | 422,320 | 30,179,798 |

- Equity = 10,000,000 − 6,500,000 + 400,000 + 36,361 (initial cap) +
  800,000 (capex) = **$4,736,361**.
- Levered IRR = **60.9%**; equity multiple = **6.53×** (distributions of
  $30,916,990 ÷ equity); year-1 cash-on-cash = 1.3%; year-1 DSCR = 1.68×.

**How sensitive this is:**
- The result rests on 35% NOI growth and a 4.0% exit cap, which is 250 bp
  below the 6.5% going-in cap (6.2% after the PM fee). The Underwriter
  shows a warning for this.
- At the example comps' 6.6% median cap + 25 bp, the exit value falls to
  about $22.2M.
- The live app's figures differ slightly because the curve is shifted to the
  live NY Fed rate.

---

## 9. Key assumptions and limitations

1. **Exit value uses the final hold year's NOI** (trailing), not the
   following year's NOI.
2. **Annual periods** for deal cash flows and deal IRR; fund returns use
   actual dates.
3. **The CM fee defaults to 1.5% of purchase price every year** of the hold,
   below NOI, and on that basis does not end when the works are finished.
   Set the basis to construction spending (`cmFeeBasis` "spend") and it is
   charged on the capital budget and tenant improvements only, as the three
   sample portfolios do (§7.7).
4. **The AM fee is on initial invested equity**, flat each year. It does not
   fall as capital is returned.
5. **Caps** are priced on the forward curve as of its date. Replacements are
   priced at today's forward view of their future purchase date, not at
   future market levels. The vol surface is calibrated to one day's Pensford
   quotes.
6. **Promote tiers are marginal by default:** each split applies only to the
   dollars between one LP IRR hurdle and the next. A portfolio can be set to
   **Cliff** (one tier, chosen from the whole IRR) in its terms.
7. **Taxes, depreciation and refinancing are not modeled.** A hold longer
   than the fully extended loan only triggers a warning.
8. **Sub line** repayments are modeled at the max days outstanding. Calls are
   not batched or timed to dates the GP picks.
9. **Recycling** of returned capital is not in dry powder.
10. **Sample assets and example comps are illustrative.** Replace them with
    real deals and comps.
11. **You need to be online and signed in to save.** Nothing is kept in
    the browser, so changes made while the database can't be reached stay
    on screen only until a save succeeds. The save bar shows "Unsaved
    changes" until then.
12. **Automatic saves happen 2 minutes after the first unsaved change.**
    Closing the tab sooner triggers a save and a "leave page?" prompt; use
    **Save changes** if in doubt.
13. **The working change log is a working record.** It goes into backup
    files, so anyone who can edit a backup file can edit it. The verified log is the database's: the signed-in
    user and server time are recorded on each save, and entries can't be
    edited or deleted.
14. **The database is only as private as its access list.** Owners decide
    who can open your firm's data. Supabase hosts the data (encrypted at
    rest). A firm can't be deleted from the app (since 1.1.31 the database
    rule that allowed it is removed).

---

## 10. Maintenance

**Run locally:** `npm install`, then `npm run dev` (open
http://localhost:3000/underwriting-calculator).

**Check:** `npm run lint`, then `npm run build` (writes the static site to
`out/`).

**Hosting (1.1.7, user 11/25): Vercel.** The code stays on GitHub; Vercel
(Pro plan) builds and hosts the site from it. GitHub Pages was retired on
11/26 once sign-in, saving and documents were checked on Vercel.
- **Address:** **https://baywise.baysidecre.com** (the firm's domain,
  registered through Vercel, which manages its DNS). Vercel's own address,
  `https://underwriting-calculator-nine.vercel.app`, redirects to it
  (`vercel.json`; Vercel's settings don't offer a redirect on its built-in
  address), so everyone signs in on one address. Preview links aren't
  redirected.
- **Deploy:** merge to `main`. Vercel builds and publishes production within
  a minute or two. **Check it went live:** the project's **Deployments** in
  Vercel shows the newest Production deployment as **Ready**, and the app's
  header shows the new version.
- **Preview links:** every pull request gets its own Vercel preview address
  (posted on the pull request by the Vercel bot), so a patch can be clicked
  through before it's merged. Previews are visible only to the Vercel team
  and use the same database, so treat them as the live firm's data.
- **Base path:** `next.config.js` serves the site at the root on Vercel
  (Vercel sets `VERCEL=1` when it builds). Elsewhere (local builds and the
  browser tests) it keeps the old `/underwriting-calculator` path, so
  `npm run dev` opens at http://localhost:3000/underwriting-calculator.
- **Sign-in:** Supabase's Site URL is the firm's address, and its Redirect
  URLs list the firm's address, the .vercel.app address and the preview
  pattern (§12.1).
- **Tests:** `.github/workflows/tests.yml` still runs every check on each
  pull request and push to main; Vercel only builds and hosts.

**Releases:** see §13 (tags `v1.0.0`, …). To revert to an earlier release:
in Vercel → the project → **Deployments**, find the deployment of that
release's merge commit and click **Promote to Production** (one click; the
tag itself never changes). For a release older than 1.1.7 (built for GitHub
Pages), put `main` back to the tag's code with a revert commit instead.

**Refresh the forward curve:**
- **In the app:** Underwriter → Update from Pensford, then upload
  Pensford's Excel export (Table view → Download & Share → Excel).
- **For everyone (new default snapshot):** replace the `FORWARD_CURVE` rows
  in `lib/forwardCurve.js` and update `FORWARD_CURVE_AS_OF`.

**Re-calibrate cap vols:** take new Pensford cap-pricer quotes and update
`VOL_SURFACE` in `lib/capPricer.js` (term structure in bp, smile slope).

**Change defaults:**
- Deal: `QUICK_DEFAULTS` (`lib/quickUnderwrite.js`).
- Fund: `DEFAULT_FUND_TERMS` (`lib/fundTerms.js`).
- Comps: `DEFAULT_COMPS_STATE` (`components/SalesComps.jsx`).
- Data saved earlier picks up new default fields the next time it opens.

---

## 11. Data dictionary

Every field the app stores, imports or reports: its name in the data, its
units, its default, and what it means.

**Conventions:**
- **Units:** `$` = US dollars; `%` = a percent entered as a number (6.5 means
  6.5%); `bp` = basis points (25 = 0.25%); `$/SF` = dollars per square foot.
- **Dates:** ISO `YYYY-MM-DD`. Imports also accept `M/D/YYYY` and Excel
  dates.
- **Defaults:** the value a new deal or fund starts with.

### 11.0 Where data is stored

Your firm's data is stored in the database **record by record** (since
11/22, phase Q): one row of the `firm_records` table for each asset, each
saved copy, each portfolio, each asset's valuation marks, and one row for
the firm's settings. Before that it was one file per firm (the `data` column
of the `workspaces` table); that old copy is still there, untouched since
the move, and is not what the app reads.

| Location | What it holds | When it's written |
|---|---|---|
| **Supabase database** (project `nydqmigxorahfkfpkjnq`) | `firm_records`: the firm's data, one row per record. `firm_record_versions`: every earlier version of each record. `audit_log`: the verified change log. Members and invites. Documents, leases and tenant credit rows, with their files in three private file stores (§11.13, §12.4). | Automatically 2 minutes after the first unsaved change, on **Save changes**, and when you hide or close the browser tab. Only the records that changed are written |
| **Download backup** file | A copy of all the firm's data as one JSON file | When you click Download backup (and automatically before a restore) |
| **Browser storage** | The sign-in session (`sb-nydqmigxorahfkfpkjnq-auth-token`) and which asset was last on screen. None of the firm's data. Data left there by early versions of the app is cleared on sign-in. | On sign-in; the session is removed on sign-out |
| **Import files** (rent roll, fund terms, comps, marks, capital activity, Pensford curve) | Read once; contents copied into the firm's data | — |
| **Not stored anywhere** | Live NY Fed rates, calculated results (§11.12), snapshots of open deals | Recalculated on every load or change |

**The records.** Each row of `firm_records` has a `kind`, a `key` and the
record itself in `data`:

| `kind` | `key` | `data` holds | In the "Stored at" column below |
|---|---|---|---|
| `deal` | the deal's id | one open deal (§11.2) | paths starting `deals[]` |
| `saved_deal` | the deal's id | one saved copy (§11.6) | paths starting `savedDeals[]` |
| `fund` | the portfolio's name | its terms, with capital activity (§11.7, §11.8) | paths starting `funds["Fund name"]` |
| `valuation` | the deal's id | that asset's marks, by quarter end (§11.9) | paths starting `valuations["deal id"]` |
| `settings` | `main` | everything else: comps, market data and benchmarks (`comps`), the pipeline (`pipeline`), GP partners (`gpPartners`), the forward curve (`baseCurve`, `anchorToLive`) | every other path |
| `local_log` | `main` | the working change log as it stood at the move; read, never re-saved (§7.17) | `auditLog` |

**Reading the "Stored at" column (§11.1–11.11).** A path is where the field
sits when the records are put together, which is also its place in a
Download backup file:
- `deals[].inputs.exitCapRatePct` means "in each deal, under `inputs`". In
  the database it is `data -> 'inputs' ->> 'exitCapRatePct'` on the row with
  `kind = 'deal'` and the deal's id as `key`.
- `funds["Fund name"].targetEquity` is `data ->> 'targetEquity'` on the row
  with `kind = 'fund'` and the portfolio's name as `key`.
- `valuations["deal id"]["quarter end"]` is `data -> '2026-06-30'` on the
  row with `kind = 'valuation'` and the deal's id as `key`.
- Anything else (`comps…`, `pipeline…`, `gpPartners…`, `baseCurve…`) is
  inside `data` on the one `settings` row.

In Supabase SQL a path is written with `->` for each step (`->>` for the
last step when you want plain text):

```sql
-- Model Fund I's commitments
select data ->> 'targetEquity' as commitments
from firm_records
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
  and kind = 'fund' and key = 'Model Fund I' and not deleted;

-- Each asset, its portfolio and its exit cap
select key as deal_id,
       data -> 'inputs' ->> 'propertyName'   as asset,
       data -> 'inputs' ->> 'fundName'       as portfolio,
       data -> 'inputs' ->> 'exitCapRatePct' as exit_cap
from firm_records
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
  and kind = 'deal' and not deleted
order by sort;
```

A record removed in the app stays in the table with `deleted = true`, so
add `not deleted` to see what the app shows. Earlier versions of a record
use the same paths in `firm_record_versions.data`. The other columns of
both tables (`version`, who saved and when) are in §11.13.

### 11.1 Workspace (`workspaces.data` in Supabase; also exports)

This is the firm's data put together as one object: what the app holds in
memory, and what a **Download backup** file contains. (The section keeps its
old name so links to it still work; "workspace" was the old word for your
firm's data, and `workspaces.data` was where the whole object used to be
saved.) In the database each top-level field below now lives in the record
named in §11.0.

| Field | Stored at (path, §11.0) | Type | Meaning |
|---|---|---|---|
| `v` | `v` | number | Format version (1) |
| `app` | `app` | text | `"industrial-uw"` (files written by the app) |
| `savedAt` / `exportedAt` | `savedAt`<br>`exportedAt` | date-time | When it was saved / exported |
| `deals` | `deals` | list of Deal (§11.2) | Open deals: the assets and deals in the Asset dropdown (one `deal` record each) |
| `savedDeals` | `savedDeals` | list of Deal snapshot (§11.6) | Fixed copies added with **Add to Fund** (one `saved_deal` record each) |
| `funds` | `funds` | map: fund name → Fund terms (§11.7) | Portfolio terms, including capital activity (one `fund` record each) |
| `baseCurve` | `baseCurve` | Forward curve (§11.11) | Imported Pensford curve (before live anchoring) |
| `anchorToLive` | `anchorToLive` | yes / no | Shift the curve to today's NY Fed 30-day average SOFR |
| `activeDealId` | `activeDealId` | text | The asset on screen. In backup files only: it is kept per browser, not saved with the firm's data |
| `comps` | `comps` | Sales comps (§11.10) | Comps and their settings. Also holds `comps.market` (Market Data: `submarkets`, `stats`, `mapping`; §7.47; since 1.2.14 `services`: `{ mapping: { submarket id: the service's market }, files: [{ name, service, kind, asOf, by, at, held }], series: { capRate | rentGrowth | revenueGrowth | supplyGrowth | demandGrowth | priceIndex | noiGrowth: { market: { rows: [[period, figure]], freq, asOf, file, service } } }, tables: { sales | rents | marketGrades | submarketGrades | capBySubmarket | capByZip: { header, rows, of, asOf, file } } }`, §7.86; since 1.2.13 `publicHistory.refreshes`, each `{ takenAt, source, rows: { effr: [[date, rate]], sofr: [...] } }`: the overnight rates a refresh brought in, §7.85), `comps.benchmarks` (Benchmarking uploads: `index`, `monthly`, `vintage`; §7.50) and `comps.actionsDone` (Home: the actions marked Completed, by whom and when; §7.42) |
| `pipeline` | `pipeline` | `{ deals: [...], mappings: { [source]: column mapping } }` | Acquisitions → Pipeline (§7.35). Each deal: `id`, `name`, `address`, `city`, `state`, `market`, `sf`, `askingPrice`, `noi`, `capRatePct`, `seller`, `source`, `stage` (`watching`, `screening`, `loi`, `psa`, `closed`, `passed`), `stageDate`, `probabilityPct`, `underwritings` (1.1.35: one `{ fund, dealId, at }` per portfolio the deal is underwritten in; §7.69), `targetFund` (since 1.1.35 only a mirror of the underwriting last opened, kept so an earlier release still reads the row; nothing filters on it), `owner`, `nextStep`, `nextDate`, `expectedClose`, `dateAdded`, `passReason`, `notes`, the contract dates (`psaDate`, `depositDue`, `hardDate`, `ddStart`, `ddDeadline`, `loanClosing`), `omDocId` (the offering memo it came from) and `dealId` (the deal record of the underwriting last opened; each underwriting's own record is in `underwritings`, and that record carries `uwAt`, the day the underwriting was last changed) |
| `auditLog` | `auditLog` | list of Change (§7.17) | The working change log: `id`, `at`, `user`, `area`, `item`, `field`, `path`, `from`, `to`, `note`. In backup files; in the database only as the `local_log` record (§7.17). The verified log is the `audit_log` table (§11.13). |
| `valuations` | `valuations` | map: deal id → quarter end → Mark (§11.9) | Fair value marks (one `valuation` record per asset) |
| `gpPartners` | `gpPartners` (settings record) | `{ partners: [{ id, name, addedBy, addedAt }], agreements: [{ id, partnerId, portfolio, dealId, capitalPct, gpSideSharePct, effective, docId, fileName, source, status, checkedBy, checkedAt, quotes }] }` | Finance → GP Partners (1.1.10, §7.64). Saved agreements also set the fund terms' `gpParties` (an outside partner as `{ who: "external", partnerId, name, capitalPct, promotePct, terms: [{ effective, dealId, capitalPct, gpSideSharePct }] }`) |

### 11.2 Deal

| Field | Stored at (path, §11.0) | Type | Meaning |
|---|---|---|---|
| `id` | `deals[].id` | text | Unique id (`deal-1`, `sample-deal-1` … `sample-deal-9`, or generated) |
| `linked` | `deals[].linked` | yes / no | Underwriter drives every tab (§7.3) |
| `pipelineId` | `deals[].pipelineId` | text | The Pipeline deal this Underwriter deal was screened from (§7.61) |
| `quick` | `deals[].quick` | Underwriter inputs (§11.3) | The deal's Underwriter inputs |
| `inputs` | `deals[].inputs` | Full-model inputs (§11.4) | Inputs to the full engine. For linked deals, rebuilt from `quick`. |

### 11.3 Underwriter inputs (`quick`)

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `propertyType` | `deals[].quick.propertyType` | text | Light industrial | Label only |
| `purchasePrice` | `deals[].quick.purchasePrice` | $ | 10,000,000 | Purchase price |
| `closingCosts` | `deals[].quick.closingCosts` | $ | 400,000 | Acquisition closing costs (one amount) |
| `noiYear1` | `deals[].quick.noiYear1` | $ | 650,000 | Forward 12-month NOI **before** property management |
| `noiGrowthPct` | `deals[].quick.noiGrowthPct` | % / yr | 35 | NOI growth from year 2 |
| `holdYears` | `deals[].quick.holdYears` | years | 4 | Hold period; sale at the end of the last year |
| `exitCapPct` | `deals[].quick.exitCapPct` | % | 4.0 | Exit cap rate on final-year NOI |
| `saleCostPct` | `deals[].quick.saleCostPct` | % of sale price | 6 | Total sale costs |
| `acquisitionDate` | `deals[].quick.acquisitionDate` | date | 2026-02-13 | Closing date; anchors the forward curve and fund dates |
| `ltvPct` | `deals[].quick.ltvPct` | % of price | 65 | Loan at closing |
| `capex` | `deals[].quick.capex` | $ | 800,000 | Up-front capex budget |
| `capexLenderFunded` | `deals[].quick.capexLenderFunded` | yes / no | yes | Capex held back inside the loan and drawn as built (yes), or paid by equity at closing (no). 1.1.32: no longer added to the loan |
| `sofrPct` | `deals[].quick.sofrPct` | % | 3.91 | Flat SOFR when no curve applies |
| `sofrCurveSource` | `deals[].quick.sofrCurveSource` | `pensford` / `manual` | pensford | Where SOFR by year comes from |
| `sofrIndex` | `deals[].quick.sofrIndex` | `avgSofr30D` / `termSofr1M` | avgSofr30D | Pensford column: 30-Day Average SOFR or 1-Month Term SOFR |
| `sofrCurve` | `deals[].quick.sofrCurve` | list of % | [] | Manual SOFR by hold year (index 0 = year 1) |
| `forwardCurve` | `deals[].quick.forwardCurve` | Forward curve (§11.11) | snapshot | Curve this deal uses (anchored to live SOFR when on) |
| `spreadPct` | `deals[].quick.spreadPct` | % | 1.75 | Loan spread over SOFR |
| `amortYears` | `deals[].quick.amortYears` | years | 0 | 0 = interest-only |
| `initialTermYears` | `deals[].quick.initialTermYears` | years | 3 | Initial loan term |
| `extensionCount` | `deals[].quick.extensionCount` | count | 2 | Extension options |
| `extensionTermYears` | `deals[].quick.extensionTermYears` | years | 1 | Length of each extension |
| `extensionFee` | `deals[].quick.extensionFee` | $ | 100,000 | Fee per extension exercised |
| `capStrikePct` | `deals[].quick.capStrikePct` | % SOFR | 3.91 | Initial cap strike; 0 = no cap |
| `capRenewalStrike` | `deals[].quick.capRenewalStrike` | `reset` / `same` | reset | Replacement caps struck at-the-money (reset) or at the initial strike |
| `capTermYears` | `deals[].quick.capTermYears` | years | 1 | Term of each cap |
| `capPricing` | `deals[].quick.capPricing` | `market` / `manual` | market | Price caps off the curve and vols, or use the costs below |
| `capVolShiftBp` | `deals[].quick.capVolShiftBp` | bp | 0 | Parallel shift to the cap vol surface (market pricing) |
| `initialCapCost` | `deals[].quick.initialCapCost` | $ | 350,000 | Initial cap cost (manual pricing) |
| `replacementCapCost` | `deals[].quick.replacementCapCost` | $ | 250,000 | Each replacement cap (manual pricing) |
| `amFeePct` | `deals[].quick.amFeePct` | % of equity / yr | 0 | Asset-level asset management fee (Model Fund I charges its fee at the fund level, §7.20) |
| `pmFeePct` | `deals[].quick.pmFeePct` | % / yr | 5 | Property management fee |
| `pmFeeBasis` | `deals[].quick.pmFeeBasis` | `noi` / `value` | noi | PM fee basis: NOI before the fee, or purchase price |
| `cmFeePct` | `deals[].quick.cmFeePct` | % of `cmFeeBasis` | 1.5 | Construction management fee |
| `cmFeeBasis` | `deals[].quick.cmFeeBasis` | `value` / `spend` | `value` | 1.1.26: what the fee is charged on: asset value each year, or construction spending (the capital budget) |

### 11.4 Full-model inputs (`inputs`)

Fields set from Underwriter on linked deals are marked **Q**.

**Property and fund:**

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `propertyName` | `deals[].inputs.propertyName` | text | | Deal name shown everywhere |
| `fundName` | `deals[].inputs.fundName` | text | | Fund the deal belongs to (matched ignoring capitals and spaces; §2) |
| `squareFootage` | `deals[].inputs.squareFootage` | SF | 60,000 | Rentable SF (summed from units when a rent roll is used) |
| `purchasePrice` **Q** | `deals[].inputs.purchasePrice` | $ | 9,000,000 | Purchase price |
| `acquisitionDate` **Q** | `deals[].inputs.acquisitionDate` | date | | Closing date (fund timeline; falls back to final close) |
| `closingCosts` **Q** | `deals[].inputs.closingCosts` | $ by item | see below | `titleInsuranceOwner`, `titleInsuranceLender`, `transferTax`, `loanOrigination`, `acquisitionFee`, `legalFees`, `environmentalReport`, `appraisal`, `surveyAndPCA`, `miscClosingCosts` |
| `capexBudget` **Q** | `deals[].inputs.capexBudget` | $ | 0 | Up-front capex |
| `capexLenderFunded` **Q** | `deals[].inputs.capexLenderFunded` | yes / no | | Capex funded by the loan |

**NOI source:**

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `noiOverrideEnabled` **Q** | `deals[].inputs.noiOverrideEnabled` | yes / no | no | Direct NOI (yes) instead of the rent roll |
| `noiYear1` **Q** | `deals[].inputs.noiYear1` | $ | | Year-1 NOI before PM (direct NOI) |
| `noiGrowthPct` **Q** | `deals[].inputs.noiGrowthPct` | % / yr | | NOI growth (direct NOI) |
| `pmFeePct`, `pmFeeBasis` **Q** | `deals[].inputs.pmFeePct`<br>`deals[].inputs.pmFeeBasis` | %, `noi`/`value` | 5, noi | PM fee in direct-NOI mode |
| `cmFeePct` **Q** | `deals[].inputs.cmFeePct` | % of `cmFeeBasis` | 1.5 | Construction management, below NOI |
| `cmFeeBasis` **Q** | `deals[].inputs.cmFeeBasis` | `value` / `spend` | `value` | 1.1.26: `value` = % of the purchase price every year; `spend` = % of construction spending (the capital budget in year 1 and each year's tenant improvements; not leasing commissions or free rent) |
| `moveOut` | `deals[].inputs.units[].moveOut` | `{ date, tenantName, reason, note, by, at }` | none | 1.1.27: a tenant that moved out with no replacement. `date` is its last day; `reason` is `expired`, `terminated`, `default` or `other`. The lease running that day ends then and the unit is vacant from the next day |
| `tenantInsurance` | `deals[].inputs.tenantInsurance` | `{ [tenant]: { requested, received, notes } }` | none | 1.1.29: when proof of insurance was requested from and received from each tenant, and a note (Insurance tab → Tenant insurance). Keyed by the tenant's name in lower case with hyphens. The lease's requirements, the certificate and its expiry are read from the documents, not stored here |
| `capitalProjects` | `deals[].inputs.capitalProjects` | `[{ id, project, type, scope, budget, startMonth, months, expectedReturn }]` | none | 1.1.30: the capital projects of the underwriting. `capexBudget` is kept equal to the total of `budget`. Absent or empty: the asset has a single Capex Budget |
| `mixTargets` | `deals[].inputs.mixTargets` | `{ sf: { use: % }, rent: { use: % }, officeBuildoutPct }` | none | 1.1.30: the target office and industrial mix by SF and by rent, and the target office build-out. Uses: `industrial`, `flex`, `office`, `retail`, `other` |
| plan `capital[]` | `deals[].inputs.businessPlan.revisions[].plan.capital[]` | `{ id, project, type, scope, budget, start, end, spent, expectedReturn, source }` | — | 1.1.30 adds `type` and `source` (`underwriting` or `unbudgeted`). `spent` is used only when the project has no construction job |
| `sampleCreditStory` | `deals[].inputs.units[].sampleCreditStory` | `true` | none | 1.1.28: marks the unit carrying a sample tenant credit story on the sample joint venture and separate account, so the load adds the story once. Not used by any calculation |

**Rent roll and operations** (used when direct NOI is off):

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `leaseType` | `deals[].inputs.leaseType` | NNN / MG / Gross | NNN | Who pays expenses (§7.1) |
| `rentPerSF` | `deals[].inputs.rentPerSF` | $/SF / yr | 14.00 | Market rent |
| `annualRentEscalationPct` | `deals[].inputs.annualRentEscalationPct` | % / yr | 3 | Market rent growth and default in-lease escalation |
| `vacancyPct` | `deals[].inputs.vacancyPct` | % | 10 | General vacancy (no rent roll) |
| `creditLossPct` | `deals[].inputs.creditLossPct` | % | 1 | Bad debt on revenue after vacancy |
| `otherIncomePSF` | `deals[].inputs.otherIncomePSF` | $/SF / yr | 0.25 | Other income |
| `realEstateTaxPSF`, `insurancePSF`, `utilitiesPSF`, `maintenancePSF`, `janitorialPSF` | `deals[].inputs.realEstateTaxPSF`<br>`deals[].inputs.insurancePSF`<br>`deals[].inputs.utilitiesPSF`<br>`deals[].inputs.maintenancePSF`<br>`deals[].inputs.janitorialPSF` | $/SF / yr | 1.20, 0.35, 0.50, 0.40, 0.20 | Operating expenses (landlord-paid per lease type) |
| `managementFeePct` | `deals[].inputs.managementFeePct` | % of EGR | 5 | Management fee (rent-roll mode) |
| `leasingFeesPSF`, `capitalReservesPSF` | `deals[].inputs.leasingFeesPSF`<br>`deals[].inputs.capitalReservesPSF` | $/SF / yr | 0.10, 0.30 | Leasing fees; capital reserves |
| `unitCount` | `deals[].inputs.unitCount` | count | 20 (sample assets: 9–22) | Units field (Property). Used when the deal has no rent roll; otherwise the rent roll's count is shown |
| `avgLeaseTerm` | `deals[].inputs.avgLeaseTerm` | years | 2 | Rollover assumption without a unit roll |
| `renewalProbabilityPct` | `deals[].inputs.renewalProbabilityPct` | % | 60 | Chance a tenant renews |
| `downtimeBetweenLeases` | `deals[].inputs.downtimeBetweenLeases` | months | 2 | Vacancy between leases |
| `tiPerSFNew`, `tiPerSFRenewal` | `deals[].inputs.tiPerSFNew`<br>`deals[].inputs.tiPerSFRenewal` | $/SF | 8, 2 | Tenant improvements |
| `leasingCommissionNewPct`, `leasingCommissionRenewalPct` | `deals[].inputs.leasingCommissionNewPct`<br>`deals[].inputs.leasingCommissionRenewalPct` | % of lease value | 6, 2 | Leasing commissions |
| `freeRentMonthsNew`, `freeRentMonthsRenewal` | `deals[].inputs.freeRentMonthsNew`<br>`deals[].inputs.freeRentMonthsRenewal` | months | 1, 0 | Free rent at rollover |
| `tiConcessionPSFNew`, `tiConcessionPSFRenewal` | `deals[].inputs.tiConcessionPSFNew`<br>`deals[].inputs.tiConcessionPSFRenewal` | $/SF | 0, 0 | TI concessions charged against income |
| `constructionCosts` | `deals[].inputs.constructionCosts` | $/SF by trade, % markups | see app | Build-up of new-lease TI: trades plus `generalConditionsPct`, `overheadProfitPct`, `contingencyPct` |
| `units` | `deals[].inputs.units` | list of Unit (§11.5) | [] | Unit roll; when present it drives income |
| `customIncomeItems`, `customExpenseItems`, `customRolloverItems` | `deals[].inputs.customIncomeItems`<br>`deals[].inputs.customExpenseItems`<br>`deals[].inputs.customRolloverItems` | `{label, psf}` | [] | Extra income / expense / rollover lines in $/SF |
| `amFeeItems` **Q** | `deals[].inputs.amFeeItems` | `{label, basis, value}` | | AM fees; `basis` = `fixed` $, `psf` $/SF, `pctEGR` %, `pctEquity` % of equity |

**Debt:**

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `ltvPct` **Q** | `deals[].inputs.ltvPct` | % of price | 65 | LTV sizing |
| `loanSizingConstraints` | `deals[].inputs.loanSizingConstraints` | | on: 1.25× DSCR, 75% LTC, 8% debt yield | `minDSCR…`, `maxLTCPct…`, `minDebtYieldPct…`, each with an `…Enabled` switch (§7.6) |
| `floatingRate` **Q** | `deals[].inputs.floatingRate` | yes / no | yes | Floating (SOFR + spread) or fixed |
| `indexRatePct` **Q** | `deals[].inputs.indexRatePct` | % | | Flat SOFR when there's no curve |
| `sofrForwardCurve` **Q** | `deals[].inputs.sofrForwardCurve` | list of % | [] | SOFR by hold year |
| `spreadPct` **Q** | `deals[].inputs.spreadPct` | % | | Spread over SOFR |
| `interestRatePct` | `deals[].inputs.interestRatePct` | % | 7.50 | Fixed rate (fixed loans) |
| `amortizationYears`, `ioPeriodYears` **Q** | `deals[].inputs.amortizationYears`<br>`deals[].inputs.ioPeriodYears` | years | 25, 0 | Amortization; interest-only years |
| `loanTermYears`, `extensionCount`, `extensionTermYears` **Q** | `deals[].inputs.loanTermYears`<br>`deals[].inputs.extensionCount`<br>`deals[].inputs.extensionTermYears` | years, count, years | 3, 2, 1 | Term and extensions |
| `extensionFeeAmount` **Q** / `extensionFeePct` | `deals[].inputs.extensionFeeAmount`<br>`deals[].inputs.extensionFeePct` | $ / % of balance | | Extension fee (amount wins if set) |
| `hedgingType` | `deals[].inputs.hedgingType` | `cap` / `swap` / none | cap | Rate hedge |
| `capStrikeRatePct` **Q** | `deals[].inputs.capStrikeRatePct` | % all-in | | Cap strike on the all-in rate (SOFR strike + spread) |
| `capStrikeRatesByYear` **Q** | `deals[].inputs.capStrikeRatesByYear` | list of % | | All-in strike in force each hold year |
| `capTermYears` **Q** | `deals[].inputs.capTermYears` | years | | Cap term |
| `capPremiumAmount` **Q** / `capPremiumPct` | `deals[].inputs.capPremiumAmount`<br>`deals[].inputs.capPremiumPct` | $ / % of loan | | Initial cap cost |
| `capReplacementCosts` **Q** / `capReplacementCost` | `deals[].inputs.capReplacementCosts`<br>`deals[].inputs.capReplacementCost` | list of $ / $ | | Replacement cap cost by hold year / flat |
| `swapFixedRatePct`, `swapTermYears` | `deals[].inputs.swapFixedRatePct`<br>`deals[].inputs.swapTermYears` | %, years | 7.75, 3 | Swap terms |
| `tiReserve` | `deals[].inputs.tiReserve` | | off | `enabled`, `reservePSF`, `minDrawDSCR` (§7.6) |
| `loanCovenants` | `deals[].inputs.loanCovenants` | | DSCR 1.25 on | `dscrMin`, `debtYieldMin`, `ltvMax`, `occupancyMin`, each with `…Enabled` |
| `lenderName` | `deals[].inputs.lenderName` | text | | Label only |

**Exit and deal waterfall:**

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `holdPeriodYears` **Q** | `deals[].inputs.holdPeriodYears` | years | 4 | Hold period |
| `exitCapRatePct` **Q** | `deals[].inputs.exitCapRatePct` | % | 6.75 | Exit cap rate |
| `sellingCosts` **Q** | `deals[].inputs.sellingCosts` | %, $ | 2.0 / 0.5 / 0.2 %, $15k, $5k | `brokerCommissionPct`, `transferTaxPct`, `titleInsurancePct`, `legalFees`, `miscDispositionCosts` |
| `customDispositionItems` | `deals[].inputs.customDispositionItems` | `{label, basis, value}` | [] | Extra sale costs; `basis` `pct` of exit value or fixed $ |
| `waterfallEnabled`, `waterfall` | `deals[].inputs.waterfallEnabled`<br>`deals[].inputs.waterfall` | | on | Deal-level LP/GP: `lpEquityPct`, `preferredReturnPct`, `catchUpGpPct`, `tiers` (§7.8) |

**More asset fields** (added since 1.0; each is on the asset, so it saves
and logs with it):

| Field | Stored at (path, §11.0) | Meaning |
|---|---|---|
| `zip` | `deals[].inputs.zip` | ZIP code (Location) |
| `assetManager`, `leasingManager` | `deals[].inputs.assetManager`<br>`deals[].inputs.leasingManager` | The asset manager (the Owner on Home when an item has none of its own) and the leasing manager (the default for the asset's vacant units) |
| `propertyManager`, `propertyManagementFirm` | `deals[].inputs.propertyManager`<br>`deals[].inputs.propertyManagementFirm` | The property manager (person) and `{ type, name }`: `sponsor` (this firm) or `third` (a servicer, named). Since 1.1.19 the type decides who is paid the asset's property management fee (§7.42) |
| `extensionNoticeDays` | `deals[].inputs.extensionNoticeDays` | **Ext. Notice** on Debt: days before maturity an extension notice is due (60 when not set) |
| `sellingCostsPct` | `deals[].inputs.sellingCostsPct` | Total selling costs, % of the sale price (set from the Underwriter's sale cost %) |
| `capProviders` | `deals[].inputs.capProviders` | Rate cap providers: hold year the cap is bought for (`"1"`, …) → the institution's name (risk report) |
| `envRisk` | `deals[].inputs.envRisk` | Environmental and climate entries for the risk report: `phase1Date`, `floodZone`, `wildfire`, `heat` and others |
| `tiFacility`, `tiPlanned` | `deals[].inputs.tiFacility`<br>`deals[].inputs.tiPlanned` | TI funding for the risk report: the facility `{ psf, minDscr, minDebtYieldPct, availableUntil }` and planned TI / leasing costs `[{ date, amount, note }]` |
| `site` | `deals[].inputs.site` | Location and site facts (§7.66) |
| `submarketId` | `deals[].inputs.submarketId` | The Market Data submarket the asset is tagged to (§7.47) |
| `salesComps` | `deals[].inputs.salesComps` | The asset's own acquisition comps, same shape as §11.10 (§7.48) |
| `research` | `deals[].inputs.research` | Third-party research items: `id`, `type`, `title`, `provider`, `date`, a link (`url`) or a document (`docId`), and a summary (§7.48) |
| `dispositions` | `deals[].inputs.dispositions` | The asset's sales: `id`, `scope` (whole asset or units), `unitIds`, `reason`, `targetPrice`, `targetCapPct`, `targetClose`, `stage`, broker opinions (`bovs`), offers and the closing (§7.43) |
| `propertyMgmt` | `deals[].inputs.propertyMgmt` | Property Management rows: `parcels` and `bills` (taxes), `policies` (insurance), `items` (property condition), `contracts` (§7.46) |
| `sampleVenture` | `deals[].inputs.sampleVenture` | `true` on the assets of the sample joint venture and separate account |

### 11.5 Unit (rent roll row)

**Unit Roll → Import CSV / Excel** reads these columns (a `.csv` or
`.xlsx` file). The template's header is listed first; names in brackets are
also accepted (case, spaces and symbols ignored).

| Field | Stored at (path, §11.0) | CSV column | Units | Default | Meaning |
|---|---|---|---|---|---|
| `name` | `deals[].inputs.units[].name` | unit [unitname, name, suite] | text | row no. | Unit / suite |
| `squareFeet` | `deals[].inputs.units[].squareFeet` | **sf** [squarefeet, sqft, size] | SF | required | Unit size (rows without SF are skipped) |
| `tenantName` | `deals[].inputs.units[].tenantName` | tenant [tenantname, lessee] | text | | Tenant |
| `businessDescription` | `deals[].inputs.units[].businessDescription` | business [description, use] | text | | Tenant's business |
| `use` | `deals[].inputs.units[].use` | not imported | `industrial` / `flex` / `office` / `retail` / `other` | none (counts as industrial, "not confirmed") | 1.1.30: how the unit is leased or meant to be leased |
| `officeSF` | `deals[].inputs.units[].officeSF` | not imported | SF | none (the whole unit when its use is office, else 0) | 1.1.30: finished office area inside the unit. The units' total should equal the building's Office SF |
| `creditRating` | `deals[].inputs.units[].creditRating` | credit [creditrating, rating] | text | | Credit rating |
| `sicCode` | `deals[].inputs.units[].sicCode` | SIC [sic, siccode] | text | 4-digit SIC, e.g. 3444 | Tenant industry (SIC); suggested from the business (§7.19) |
| `naicsCode` | `deals[].inputs.units[].naicsCode` | NAICS [naics, naicscode, industry] | text | | NAICS industry code (optional) |
| `leaseStatus` | `deals[].inputs.units[].leaseStatus` | status [leasestatus, occupied] | occupied / vacant | occupied | "occupied", "yes", "1" etc. = occupied |
| `leaseType` | `deals[].inputs.units[].leaseType` | lease_type [lease, type] | NNN / MG / Gross | NNN | Expense responsibility |
| `currentRentPSF` | `deals[].inputs.units[].currentRentPSF` | rent [rentpsf, currentrent] | $/SF / yr | 0 | Contract rent |
| `otherIncomePSF` | `deals[].inputs.units[].otherIncomePSF` | otherincome | $/SF / yr | 0 | Other income |
| `annualEscalationPct` | `deals[].inputs.units[].annualEscalationPct` | escalation [esc] | % / yr | 3 | In-lease escalation |
| `monthsRemaining` | `deals[].inputs.units[].monthsRemaining` | months_remaining [months] | months | 12 | Lease term left |
| `newLeaseTerm` | `deals[].inputs.units[].newLeaseTerm` | new_term [newleaseterm] | months | 24 | Term of the next lease |
| `renewalProbabilityPct` | `deals[].inputs.units[].renewalProbabilityPct` | renewal_pct [renew] | % | 60 | Renewal chance |
| `tiNewPSF`, `tiRenewalPSF` | `deals[].inputs.units[].tiNewPSF`<br>`deals[].inputs.units[].tiRenewalPSF` | ti_new, ti_renewal | $/SF | 8, 2 | TI at rollover |
| `leasingCommissionNewPct`, `leasingCommissionRenewalPct` | `deals[].inputs.units[].leasingCommissionNewPct`<br>`deals[].inputs.units[].leasingCommissionRenewalPct` | lc_new, lc_renewal | % | 6, 2 | Leasing commissions |
| `realEstateTaxPSF` … `janitorialPSF` | `deals[].inputs.units[].realEstateTaxPSF`<br>`deals[].inputs.units[].janitorialPSF` | retax, insurance, utilities, maintenance, janitorial | $/SF / yr | property rates | Per-unit expense overrides |

**Lease fields** (Unit Roll → ▸ Lease details, or the import). All optional;
reference data except lease end, which sets months remaining (§7.19).

| Field | Stored at (path, §11.0) | Column | Units | Meaning |
|---|---|---|---|---|
| `leaseStart` | `deals[].inputs.units[].leaseStart` | Lease start [start, commencement] | date | Lease commencement |
| `leaseEnd` | `deals[].inputs.units[].leaseEnd` | Lease end [expiration, expires, end] | date | Lease expiration; sets `monthsRemaining` |
| `securityDeposit` | `deals[].inputs.units[].securityDeposit` | Security deposit [deposit] | $ | Deposit held |
| `guarantor` | `deals[].inputs.units[].guarantor` | Guarantor [guaranty] | text | Lease guarantor |
| `recoveries` | `deals[].inputs.units[].recoveries` | Recoveries | text | How expenses are recovered (e.g. base year) |
| `renewalOptions` | `deals[].inputs.units[].renewalOptions` | Renewal options [options] | count | Number of renewal options |
| `renewalOptionYears` | `deals[].inputs.units[].renewalOptionYears` | Years per option | years | Length of each option |
| `renewalNoticeMonths` | `deals[].inputs.units[].renewalNoticeMonths` | Renewal notice (months) | months | Notice before lease end to exercise |
| `renewalRentBasis` | `deals[].inputs.units[].renewalRentBasis` | Renewal rent | text | e.g. 95% of market, fixed $15.00 |
| `terminationDate` | `deals[].inputs.units[].terminationDate` | Termination date | date | Earliest early-termination date |
| `terminationNoticeMonths` | `deals[].inputs.units[].terminationNoticeMonths` | Termination notice (months) | months | Notice required |
| `terminationFee` | `deals[].inputs.units[].terminationFee` | Termination fee | $ | Fee payable on termination |
| `otherRights` | `deals[].inputs.units[].otherRights` | Other rights [expansion, rofr] | text | Expansion, ROFR, ROFO, relocation, etc. |
| `leaseNotes` | `deals[].inputs.units[].leaseNotes` | Notes [comments] | text | Free-form notes |
| `rentSteps` | `deals[].inputs.units[].rentSteps` | (from an applied lease abstract; not imported) | [{ start, end, rentPSF }] | Dated rent steps, $/SF/yr on the unit's SF; drive the rent while the in-place lease runs (§7.25) |

**Document fields on the deal** (`deals[].inputs`, set by the Documents tab, §7.28):

| Field | Meaning |
|---|---|
| `yearBuilt` | From the offering memo |
| `dealTerms` | `{ deposit, additionalDeposit, depositHardDate, ddDays, ddExpiry, closingDays, closingDate, financingContingency, repsSurvivalMonths, repsCap, loiDate, psaDate }` from the LOI / PSA |
| `icApproved` | As-approved baseline from the final IC memo (reference only) |
| `icConditions` | `[{ id, text, deadline, done, doneBy, doneAt }]` conditions of approval |
| `actualBasis` | `{ loanProceeds, equityFunded, sellerCredits, prorations, depositsTransferred, docId }` from the acquisition closing statement |
| `realizedSalePrice`, `realizedSellingCosts`, `realizedSaleDate`, `realizedNetProceeds`, `realizedLoanPayoff` | From the disposition closing statement; price and costs replace the modelled exit (§7.7) |
| `loanAmountActual` | From the loan agreement; replaces the sizing tests (§7.7) |
| `loanTerms` | `{ lender, maturityDate, floorPct, capMaxStrikePct, capMinRating, capReplacementDays, prepayment, reserves, reporting, docId, holdbackCapex, holdbackTI, interestOnUndrawn, holdbackConditions, termSheetDocId }` (the last five since 1.1.32: the holdbacks a loan term sheet or agreement states) |
| `loanCovenants` | `{ dscr, debtYieldPct, ltvPct, testing, cure }` |
| `businessPlan` | `{ revisions: [{ n, at, by, note, reason, changes, plan, budget, model }], actuals: { "YYYY-MM": lines }, actualsSource, comments: { "<period>|<line>": text }, thresholdPct }` (§7.30) |
| `uwBaseline` | `{ at, by, note, source: "closing" \| "ic", inputs }`: the frozen underwriting (model inputs without `businessPlan`, `assetMedia`, `icApproved`) (§7.32) |
| `assetMedia` | `{ photos: [{ id, path, name, caption, date, order, cover }], floorPlan: { path, name, kind, boxes: { unitId: { x, y, w, h } } }, geo: { lat, lon, label, query, source, at } }` (§7.31). Files are in the private `asset-photos` bucket at `<firm id>/<deal id>/photos/…` and `…/floorplan/…`; box coordinates are fractions of the plan; `geo` is a point entered by hand (`source: manual`); without it the map uses the address |
| `executedCaps` | `[{ holdYear, provider, rating, strikePct, effective, termination, notional, premium, index, tradeDate, docId }]` from cap confirmations |

Fund terms (`funds[name]`) also get `limits`: `[{ key, label, limit, unit, basis, clause, quote, docId }]` from the LPA / PPM.

**More unit fields:**

| Field | Stored at (path, §11.0) | Meaning |
|---|---|---|
| `laterLeases` | `deals[].inputs.units[].laterLeases` | 1.1.24: leases signed after purchase, each `id`, `kind`, `tenantName`, `start`, `end`, `rentPSF`, `escalationPct`, `freeMonths`, `tiPSF`, `lcPct`, `source`, who added it and when (§7.19) |
| `vacantSince` | `deals[].inputs.units[].vacantSince` | Date the unit became vacant (Vacant Units counts days from it; else from the lease end, else from the acquisition) |
| `leasingManager` | `deals[].inputs.units[].leasingManager` | The unit's leasing manager; blank uses the asset's |
| `snda` | `deals[].inputs.units[].snda` | 1.1.17: the lease's SNDA: `status`, `requestedOn`, `signedOn`, `lender`, `docId`, `note` (§7.66) |

### 11.6 Deal snapshot (fund deals and saved deals)

Every fund view works from snapshots of each deal. **Add to Fund** stores
one as a fixed copy in `savedDeals`. Live deals are snapshotted fresh every
time they change.

| Field | Stored at (path, §11.0) | Meaning |
|---|---|---|
| `id`, `inputs` | `savedDeals[].id`<br>`savedDeals[].inputs` | Deal id and its full-model inputs at the snapshot |
| `irrFlows` | `savedDeals[].irrFlows` | Equity cash flows by hold year: [year 0 (negative), year 1 … year N incl. sale] |
| `opFlows` | `savedDeals[].opFlows` | Operating cash flow by hold year, excluding the sale |
| `reversion` | `savedDeals[].reversion` | Net sale proceeds after costs and loan payoff |
| `reserveBasis` | `savedDeals[].reserveBasis` | Per hold year: debt service + TI/LC + AM + PM + CM fees (the reserve target, §7.9) |
| `metrics` | `savedDeals[].metrics` | `irr` %, `equityMultiple` ×, `yearOneCashOnCash` %, `equityRequired` $, `loanAmount` $ |
| `live` | Live deals: recalculated, not stored | Snapshot of an open deal (recalculates) rather than a saved copy |

### 11.7 Fund terms (`funds[name]`)

**Fund terms template** (Excel or CSV) uses the labels in the second
column.

| Field | Stored at (path, §11.0) | Template label | Units | Default | Meaning |
|---|---|---|---|---|---|
| `name` | `funds["Fund name"].name` | Fund name | text | | Must match the deals' Fund field |
| `type` | `funds["Fund name"].type` | — | `Fund` / `Separate Account` / `Joint Venture` | Fund (when missing) | Type tag, a label only (11/23): chosen in New Portfolio Setup, editable in the terms; badge on Asset Summary, Valuation, Portfolio Return, pickers and PDF covers; Portfolio Return can filter by it. No effect on any calculation |
| `investorType`, `investorEntity`, `sponsorEntity`, `investorContactName`, `investorContactEmail`, `investorNotes` | `funds["Fund name"].…` | — | text | none | 1.1.29: who the capital partner (joint venture) or client (separate account) is. Recorded and shown; no calculation |
| `authority` | `funds["Fund name"].authority` | — | `discretionary` / `approval` | `approval` on a new separate account | 1.1.29: whether the client approves each deal. Recorded only (the approval step is version 1.2) |
| `fundPlanTargets` | `funds["Fund name"].fundPlanTargets` | — | `{ netIrrPct, netMultiple, cashYieldPct, grossIrrPct }` | none | The target return, set in New Portfolio Setup (step 4) or on the portfolio plan; one set. `cashYieldPct` is new in 1.1.29 |
| `outsideSaleDate`, `buySellDate` | `funds["Fund name"].…` | — | date | none | 1.1.29: a joint venture's outside sale date and the date its buy-sell opens; on Upcoming Events |
| `terminationNoticeDays` | `funds["Fund name"].terminationNoticeDays` | — | days | none | 1.1.29: a separate account's termination notice |
| `termSources` | `funds["Fund name"].termSources` | — | `{ [term]: "doc" }` | none | 1.1.29: the terms taken from the agreement (the setup review page marks them) |
| `finalClose` | `funds["Fund name"].finalClose` | Final close date | date | 2025-12-31 | Start of the fund timeline |
| `investmentPeriodYears` | `funds["Fund name"].investmentPeriodYears` | Investment period (years) | years | 2 | From final close |
| `termYears` | `funds["Fund name"].termYears` | Fund term (years) | years | 5 | From final close |
| `extensionCount`, `extensionYears` | `funds["Fund name"].extensionCount`<br>`funds["Fund name"].extensionYears` | Extension options; Extension length | count, years | 2, 1 | Fund term extensions |
| `targetEquity` | `funds["Fund name"].targetEquity` | Total commitments ($) | $ | 0 (Model Fund I: 100,000,000) | LP + GP commitments; drives dry powder and sub line size |
| `gpCommitPct` | `funds["Fund name"].gpCommitPct` | GP commitment (% of equity) | % | 5 | GP share of every capital call |
| `prefPct` | `funds["Fund name"].prefPct` | Preferred return (% / yr) | % | 9 | LP pref, compounding annually |
| `hurdleRatePct` | `funds["Fund name"].hurdleRatePct` | Hurdle rate / cost of capital (% / yr) | % or blank | blank = pref | Override of the hurdle rate (§7.22) |
| `catchUpGpPct` | `funds["Fund name"].catchUpGpPct` | GP catch-up (%) | % | 100 | Share of distributions to the GP during catch-up |
| `tiers` | `funds["Fund name"].tiers` | Tier n IRR hurdle / LP split / GP split | %, %, % | 12% 80/20, 18% 70/30, above 60/40 | Promote tiers (up to 5; blank hurdle = top tier) |
| `mgmtFeePct` | `funds["Fund name"].mgmtFeePct` | Management fee (% / yr) | % / yr | 0 (Model Fund I: 1.5) | Fund-level fee, quarterly in advance, LPs only (§7.20) |
| `mgmtFeeBasis` | `funds["Fund name"].mgmtFeeBasis` | Management fee basis | `commitments-then-invested` / `invested` | commitments-then-invested | LP commitments during the investment period, then LP invested capital |
| `rentRollModel`, `testDataModel`, `noiModel`, `sicModel`, `sizingModel` | `funds["Fund name"].…` | — | text | mtm-v1, v2, rentroll-v1, sic-v1, lsc-v1 (Model Fund I) | Mark one-time updates already applied to the saved data (rent rolls, removed sample assets, rent-roll NOI, tenant SIC codes, loan sizing tests); not edited |
| `sellHold` | `funds["Fund name"].sellHold` | — | object | {} | Sell / hold: `decisionDate`, `capRates` {deal id: %}, `refi` {deal id: {ltvPct, minDscr, spreadPct, feePct, termYears}}, `decisions` {deal id: {decision, years}}, `scenarios` [{name, decisionDate, decisions, savedAt}] (§7.23) |
| `cashReserveQuarters` | `funds["Fund name"].cashReserveQuarters` | Fund cash reserve (quarters of expenses) | quarters | 2 | Minimum fund cash: quarters of projected fees + sub line costs |
| `feeModel` | `funds["Fund name"].feeModel` | — | text | fund-v1 (Model Fund I) | Marks data already moved to the fund-level fee (set once; not edited) |
| `distributionPolicy` | `funds["Fund name"].distributionPolicy` | Distribution policy | `reserve` / `payout` | reserve | How quarterly income is distributed (§7.9) |
| `reserveYears` | `funds["Fund name"].reserveYears` | Reserve (years of …) | years | 1 | Reserve policy target |
| `incomePayoutPct` | `funds["Fund name"].incomePayoutPct` | Quarterly income payout (%) | % | 100 | Payout policy share |
| `incomeTreatment` | `funds["Fund name"].incomeTreatment` | Income distributions | `prefThenROC` / `full` | prefThenROC | Income pays pref then capital, or runs the full waterfall |
| `subLineEnabled` | `funds["Fund name"].subLineEnabled` | Subscription line | yes / no | yes | Model a subscription line |
| `subLineSizePct` | `funds["Fund name"].subLineSizePct` | Sub line size (% of commitments) | % | 80 | Facility size |
| `subLineSpreadPct` | `funds["Fund name"].subLineSpreadPct` | Sub line spread over SOFR (%) | % | 1.75 | Over 30-day average SOFR |
| `subLineUnusedFeePct` | `funds["Fund name"].subLineUnusedFeePct` | Sub line unused fee (% / yr) | % | 0.25 | On the undrawn facility |
| `subLineMaxDays` | `funds["Fund name"].subLineMaxDays` | Sub line max days outstanding | days | 365 | Each draw repaid by an LP call after this |
| `capitalActivity` | `funds["Fund name"].capitalActivity` | — | list of §11.8 | [] | Actual capital calls and line activity |
| `delinquency` | `funds["Fund name"].delinquency` | — | `{ mapping: { properties: {code: deal id}, tenants: {code: unit id} }, months: { "YYYY-MM-DD": { rows, file, uploadedAt } }, notes: {tenant code: text}, ledger, work }` | none | Aged receivables by month-end (§7.29). 1.1.37: `mapping.system` (`yardi`, `mri`, `appfolio`, `other`) and `mapping.columns` (a hand-matched layout); each month also has `system` and `by`; `work: { tenant code: { status, nextBy, history: [{ id, at, by, text, from, to }] } }` is each tenant's collection status, next step and dated notes (§7.70). `notes` is the one free-text note from before 1.1.37, shown as an earlier note |

**More portfolio fields:**

| Field | Stored at (path, §11.0) | Default | Meaning |
|---|---|---|---|
| `tierMethod` | `funds["Fund name"].tierMethod` | `marginal` | 1.1.12: how the promote tiers apply: `marginal` (each split only within its IRR band) or `cliff` (one split on all profit) (§7.10) |
| `portfolioManager` | `funds["Fund name"].portfolioManager` | none | The portfolio manager (the Owner on Home when the asset has no asset manager) |
| `partnerName`, `clientName` | `funds["Fund name"].partnerName`<br>`funds["Fund name"].clientName` | none | Joint venture: the JV partner. Separate account: the client (§7.52) |
| `incentiveFeePct`, `incentiveHurdlePct` | `funds["Fund name"].incentiveFeePct`<br>`funds["Fund name"].incentiveHurdlePct` | none | Separate account: the incentive fee, % of profit above the IRR hurdle; it replaces the promote tiers |
| `acqFeePct`, `dispFeePct` | `funds["Fund name"].acqFeePct`<br>`funds["Fund name"].dispFeePct` | 0 | Acquisition fee, % of purchase price; disposition fee, % of sale price |
| `feeToMgmt`, `feeToPm`, `feeToCm`, `feeToAcq`, `feeToDisp` | `funds["Fund name"].feeTo…` | `sponsor` | Who is paid each fee: `sponsor` or `third` (outsourced, nobody's revenue). An older `gp` reads as the sponsor (§7.55) |
| `pmThirdParty`, `cmThirdParty` | `funds["Fund name"].pmThirdParty`<br>`funds["Fund name"].cmThirdParty` | none | The outside property manager's and construction manager's names |
| `promoteGpPctByAsset` | `funds["Fund name"].promoteGpPctByAsset` | `{}` | Per-asset override of the GP side's share of the promote: deal id → % |
| `sponsorWho`, `sponsorName`, `sponsorCommitPct` | `funds["Fund name"].…` | `firm`, none, 0 | Kept for terms saved before 1.1.10; the sponsor is now always this firm and these are no longer used |
| `revenueYieldBasis`, `revenueYieldBasisSource` | `funds["Fund name"].…` | `lp+gp`, none | What fee revenue is measured against: LP + GP commitments or LP only; and whether it was read from the agreement (`doc`) or set by hand (`user`) |
| `entities` | `funds["Fund name"].entities` | none | Legal entities (Portfolio Summary): `id`, `name`, `role`, `state`, `formed`, `einLast4`, `agent`, `annualReportDue`, `dealId`, `parentId` (§7.38) |
| `sampleDataVersion` | `funds["Model Fund I"].sampleDataVersion` | none | The version of the sample material already loaded; the automatic load runs when it is behind `SAMPLE_DATA_VERSION` (§7.13) |
| `sampleVenture` | `funds["Fund name"].sampleVenture` | none | `true` on the sample joint venture and separate account |

### 11.8 Capital activity entry (`capitalActivity[]`)

| Field | Stored at (path, §11.0) | Import column [also accepted] | Units | Meaning |
|---|---|---|---|---|
| `id` | `funds["Fund name"].capitalActivity[].id` | — | text | Unique id |
| `date` | `funds["Fund name"].capitalActivity[].date` | **Date** [call date, value date, transaction date] | date | Date of the call, draw or repayment |
| `type` | `funds["Fund name"].capitalActivity[].type` | Type [transaction, activity] | `call` / `draw` / `repay` / `expense` | Capital call, sub line draw, sub line repayment ("paydown", "draw", "call" recognized; blank = call), or fund expense paid (record only) |
| `amount` | `funds["Fund name"].capitalActivity[].amount` | **Amount** [total, call amount, capital called] | $ (LP + GP) | Positive; "(500,000)" and "-500,000" are read as 500,000 |
| `purpose` | `funds["Fund name"].capitalActivity[].purpose` | Purpose [asset, use, description] | `acq:<deal id>` / `fees` / `line-repay` / `line-interest` / `other` | What it funded. An asset name in the text tags that asset. |
| `notes` | `funds["Fund name"].capitalActivity[].notes` | Notes [memo, comments, details] | text | Details; shown when hovering over the Source label |
| `source` | `funds["Fund name"].capitalActivity[].source` | — (export: Source) | blank / `import` / `kept` | How the entry was created: User added (blank), User imported, or Automatic, kept. Automatic entries (§7.20) are not stored. |

### 11.9 Valuation mark (`valuations[dealId][quarterEnd]`)

| Field | Stored at (path, §11.0) | Import column | Units | Meaning |
|---|---|---|---|---|
| (key) quarter end | `valuations["deal id"]` key | **Quarter end** (any date in the quarter, or "2026 Q2") | date | Calendar quarter end the mark applies to |
| `value` | `valuations["deal id"]["quarter end"].value` | **Fair value ($)** | $ | Gross asset fair value; blank = roll-forward |
| `source` | `valuations["deal id"]["quarter end"].source` | Source (Appraisal / Internal) | `appraisal` / `internal` | Independent appraisal or internal mark (default by quarter: Q2/Q4 appraisal) |
| `appraiser` | `valuations["deal id"]["quarter end"].appraiser` | Appraiser | text | Firm |
| `capRate` | `valuations["deal id"]["quarter end"].capRate` | Cap rate (%) | % | Appraisal cap rate (reference) |
| `capex` | `valuations["deal id"]["quarter end"].capex` | Capex since last mark ($) | $ | Added to the roll-forward and to cost |
| `notes` | `valuations["deal id"]["quarter end"].notes` | Notes | text | Free text |
| (row) asset | Import file only (matched to a deal id) | **Asset** | text | Matched to the deal name |
| `method`, `methodRates`, `methodAsOf`, `methodBy`, `methodAt`, `methodWas` | `valuations["deal id"]["quarter end"].method` and beside it | none | text, %, date | 1.2.11: set only when a worked value was used for the quarter (§7.84): the method (`dcf`, `initial`, `term`, `hardcore`), the rates it used, the date valued, who chose it and when, and the value typed by hand before it, if any (so it can be put back) |

**The asset's valuation method (1.2.11):** `deals[i].inputs.valueMethod` holds `method` (`dcf`, `dcf10` since 1.2.15, `initial`, `term`, `hardcore`) and any of `discountRatePct`, `exitCapPct`, `terminalCapPct` (1.2.15: the cap rate at year 10), `initialYieldPct`, `termYieldPct`, `reversionYieldPct`, `hardcoreYieldPct`, `topSliceYieldPct`, `costPct`, `buyersCostsPct`. Only what differs from where it starts is kept; an asset on the starting method with no rate changed has no `valueMethod`. Nothing in the valuation rules reads it.

### 11.10 Sales comps (`comps`)

**Settings:**

| Field | Stored at (path, §11.0) | Units | Default | Meaning |
|---|---|---|---|---|
| `marketGrowthPct` | `comps.marketGrowthPct` | % / yr | 3 | Time adjustment of $/SF to the acquisition date |
| `spreadBp` | `comps.spreadBp` | bp | 25 | Exit cap = comps median + spread |
| `filters` | `comps.filters` | | none | `sinceISO` sold on/after, `minSF`, `maxSF`, `type` text filter |
| `comps` | `comps.comps` | list of Comp | [] | The comps |

**Comp:**

| Field | Stored at (path, §11.0) | Import column (CoStar names recognized) | Units | Meaning |
|---|---|---|---|---|
| `name` | `comps.comps[].name` | Property / address [Property Address, Building Name] | text | Property |
| `city`, `state`, `submarket` | `comps.comps[].city`<br>`comps.comps[].state`<br>`comps.comps[].submarket` | City, State, Submarket [Property City, Submarket Name] | text | Location |
| `propertyType` | `comps.comps[].propertyType` | Property type [Secondary Type] | text | Type |
| `saleDate` | `comps.comps[].saleDate` | Sale date [Sold Date, Close Date] | date | Sale date |
| `price` | `comps.comps[].price` | Sale price ($) [Sold Price] | $ | Price (filled from $/SF × SF if missing) |
| `sf` | `comps.comps[].sf` | Building SF [RBA, Bldg SF] | SF | Building size |
| `pricePSF` | `comps.comps[].pricePSF` | Price / SF [Price Per SF] | $/SF | Filled from price ÷ SF if missing |
| `capRate` | `comps.comps[].capRate` | Cap rate (%) [Actual Cap Rate] | % | 0.065 is read as 6.5% |
| `yearBuilt`, `clearHeight`, `occupancy` | `comps.comps[].yearBuilt`<br>`comps.comps[].clearHeight`<br>`comps.comps[].occupancy` | Year built, Clear height [Ceiling Height Range], Occupancy [Percent Leased] | year, ft, % | Building details |
| `buyer`, `seller` | `comps.comps[].buyer`<br>`comps.comps[].seller` | Buyer, Seller [True Buyer Company …] | text | Parties |
| `adjPct` | `comps.comps[].adjPct` | Adjustment (%) | % | Comp-specific adjustment to $/SF |
| `include` | `comps.comps[].include` | — | yes / no | Counted in statistics |
| `example` | `comps.comps[].example` | — | yes / no | Made-up example comp |

### 11.11 Forward curve

| Field | Stored at (path, §11.0) | Meaning |
|---|---|---|
| `source` | `baseCurve.source`, `deals[].quick.forwardCurve.source` | "Pensford" (or the imported file) |
| `asOf` | `baseCurve.asOf`, `deals[].quick.forwardCurve.asOf` | Curve date (snapshot: 2026-11-20) |
| `points` | `baseCurve.points`, `deals[].quick.forwardCurve.points` | Monthly resets: `[date, 1-Month Term SOFR %, 30-Day Average SOFR %]` |
| `anchoredTo` | `baseCurve.anchoredTo`, `deals[].quick.forwardCurve.anchoredTo` | When shifted to live: `{ rate, shiftBp }` |

### 11.12 Calculated metrics (glossary)

| Metric | Stored | Definition | Where |
|---|---|---|---|
| NOI | Calculated, not stored (not in the database) | Net operating income: revenue less operating expenses (direct NOI: entered NOI less PM fee) | §7.1 |
| EGR | Calculated, not stored (not in the database) | Effective gross revenue: gross revenue less vacancy and credit loss | §7.1 |
| Going-in cap | Calculated, not stored (not in the database) | Year-1 NOI ÷ purchase price | §7.7 |
| Exit value | Calculated, not stored (not in the database) | Final-year NOI ÷ exit cap | §7.7 |
| Equity | Calculated, not stored (not in the database) | Price + closing costs + cap premium + capex − loan | §7.6 |
| Loan / price | Calculated, not stored (not in the database) | The full loan ÷ purchase price | §7.16 |
| Loan constant | Calculated, not stored (not in the database) | Annual debt service ÷ loan (the rate if interest-only) | §7.6 |
| DSCR | Calculated, not stored (not in the database) | NOI ÷ debt service | §7.6 |
| Debt yield | Calculated, not stored (not in the database) | NOI ÷ loan balance | §7.6 |
| Cash-on-cash | Calculated, not stored (not in the database) | Year's cash flow ÷ equity | §7.7 |
| IRR | Calculated, not stored (not in the database) | Rate that sets the NPV of equity cash flows to zero. Annual periods for deals; actual dates (XIRR) for funds and interim returns. | §7.7, §7.10 |
| Equity multiple | Calculated, not stored (not in the database) | Total distributions ÷ equity contributed | §7.7 |
| Gross / Net fund / Net LP | Calculated, not stored (not in the database) | Assets before fund costs / all investors after fund costs / LPs after pref, promote and fees | §7.10 |
| Pooled IRR | Calculated, not stored (not in the database) | XIRR of all assets' dated equity cash flows together | §7.16 |
| Fair value | Calculated, not stored (not in the database) | Gross asset value from an appraisal, internal mark, roll-forward or cost | §7.15 |
| NAV | Calculated, not stored (not in the database) | Fair value − loan balance + asset cash reserve | §7.15 |
| TVPI / DPI / RVPI | Calculated, not stored (not in the database) | (Distributions + NAV) ÷ contributions / distributions ÷ contributions / NAV ÷ contributions | §7.15 |
| Unrealized gain | Calculated, not stored (not in the database) | Fair value − cost (price + capex spent by the date) | §7.15, §7.68 |
| Dry powder | Calculated, not stored (not in the database) | Commitments − capital called − sub line outstanding (− untagged purchases) | §7.12 |
| Uncommitted capital | Calculated, not stored (not in the database) | Dry powder − future capital needs of current deals | §7.12 |
| Status | Calculated, not stored (not in the database) | Pipeline (acquisition after today), Owned, Sold (exit on or before today) | §7.16 |

---

### 11.13 Database tables (Supabase)

Created by the scripts in `supabase/` (§12.2 lists them). Relationships and
access rules are in §12.4 and §12.5. All tables are in the `public` schema.
Users come from Supabase Auth (`auth.users`). The table and column names
still say `workspace`: a workspace is a firm, and `workspace_id` is the
firm's id.

**`firm_records`**: your firm's data, one row per record (created by
`supabase/firm_records.sql`; §11.0 says what each kind holds). Primary key
(`workspace_id`, `kind`, `key`). Written only through `save_records`.

| Column | Type | Default | Meaning |
|---|---|---|---|
| `workspace_id` | uuid → `workspaces.id` (cascade) | | The firm |
| `kind` | text, required | | `deal`, `saved_deal`, `fund`, `valuation`, `settings` or `local_log` |
| `key` | text, required | | The deal's id, the portfolio's name, or `main` |
| `sort` | integer, required | 0 | Order of the open deals |
| `data` | jsonb, required | | The record itself (§11.1–11.11) |
| `deleted` | boolean, required | false | A record removed in the app is marked, never erased (Change log → Recently deleted) |
| `version` | integer, required | 1 | +1 each time the record is saved; a save names the version it started from, which is how two people's saves are told apart |
| `updated_by`, `updated_by_email` | uuid, text | signed-in user | Who saved this version |
| `updated_at` | timestamptz, required | now | When |

**`firm_record_versions`**: the history of `firm_records` (created by
`supabase/firm_record_versions.sql`, 1.1.12). Each time a record's data,
order or deleted flag changes, the version being replaced is copied here by
a database trigger. Owners and editors can read it; nobody can write to it.
The `settings` and `local_log` records keep their last 200 versions; every
other record keeps all of them. Index on (`workspace_id`, `kind`, `key`,
`version` desc).

| Column | Type | Meaning |
|---|---|---|
| `id` | bigint, primary key | Row id |
| `workspace_id`, `kind`, `key` | uuid, text, text | Which record |
| `version` | integer, required | The version this row holds (the one that was replaced) |
| `sort`, `data`, `deleted` | integer, jsonb, boolean | The record as it was |
| `saved_by`, `saved_by_email`, `saved_at` | uuid, text, timestamptz | Who had saved that version, and when |
| `replaced_by`, `replaced_by_email`, `replaced_at` | uuid, text, timestamptz | Who saved the next version, and when |

**`workspaces`**: one row per firm. (Besides your firm, two rows from before
11/22 are kept, marked archived; the app never shows them.)

| Column | Type | Default | Meaning |
|---|---|---|---|
| `id` | uuid, primary key | random | The firm's id |
| `name` | text, required | | Name shown in the app (**Baywise**) |
| `data` | jsonb, required | | The old one-file copy of the firm's data, as it stood at the move to records on 11/22. Kept as a fallback; the app no longer reads or writes it |
| `version` | integer, required | 1 | Version of that old copy (it no longer changes) |
| `storage` | text, required | `json` | `records` once the firm is saved record by record |
| `records_from_version` | integer | | The `version` of the old copy the records were built from |
| `archived`, `archived_at` | boolean, timestamptz | false | An archived firm is kept but never opened or saved to |
| `created_by` | uuid | signed-in user | Creator's user id |
| `created_at` | timestamptz, required | now | When created |
| `updated_by` | uuid | signed-in user | Last saver's user id |
| `updated_by_email` | text | signed-in email | Last saver's email |
| `updated_at` | timestamptz, required | now | When last saved (updated by every record save) |

**`workspace_members`**: who can open the firm's data.
Primary key (`workspace_id`, `user_id`).

| Column | Type | Default | Meaning |
|---|---|---|---|
| `workspace_id` | uuid → `workspaces.id` | | The firm |
| `user_id` | uuid | | Supabase user id |
| `email` | text | | Their email (for display) |
| `role` | text: `owner` / `editor` / `viewer` | `editor` | **Owner**: save, manage access, restore from a backup. **Editor**: save. **Viewer**: read only. |
| `added_at` | timestamptz, required | now | When added |

**`workspace_invites`**: people invited before their first sign-in.
Primary key (`workspace_id`, `email`).

| Column | Type | Default | Meaning |
|---|---|---|---|
| `workspace_id` | uuid → `workspaces.id` | | The firm |
| `email` | text, required | | Invited email (lower case) |
| `role` | text: `owner` / `editor` / `viewer` | `editor` | Role they'll get |
| `invited_by` | uuid | signed-in user | Who invited them |
| `invited_at` | timestamptz, required | now | When invited |

**`workspace_versions`**: earlier versions of the old one-file copy, from
before 11/22. Nothing is added to it now; the history of your firm's data
is `firm_record_versions`. Index on (`workspace_id`, `version` desc).

| Column | Type | Meaning |
|---|---|---|
| `id` | bigserial, primary key | Row id |
| `workspace_id` | uuid → `workspaces.id` | The firm |
| `version` | integer, required | The version number this data had |
| `data` | jsonb, required | The one-file copy as it was |
| `saved_by` | uuid | Who had saved that version |
| `saved_by_email` | text | Their email |
| `saved_at` | timestamptz, required | When that version was saved |

**`audit_log`**: the verified change log. Index on (`workspace_id`, `at`
desc).

| Column | Type | Set by | Meaning |
|---|---|---|---|
| `id` | bigserial, primary key | database | Row id |
| `workspace_id` | uuid → `workspaces.id` | function | The firm |
| `version` | integer | function | Old one-file saves only: the version the change was saved in (empty for record saves) |
| `at` | timestamptz, required | **database** (`now()`) | When it was saved |
| `user_id` | uuid | **database** (`auth.uid()`) | Who saved it |
| `user_email` | text | **database** (sign-in email) | Their email |
| `area` | text | app | Deal, Saved deal, Fund terms, Capital activity, Valuation, Sales comps, Forward curve, Members, Leases, Tenant credit, Documents, Actions Needed and others |
| `item` | text | app | Deal, fund, asset or member |
| `field` | text | app | What changed, e.g. "Underwriter › Exit cap (%)" |
| `path` | jsonb | app | Where the field sits (the path of §11.0) |
| `from_value` / `to_value` | jsonb | app | Old and new value |
| `note` | text | app / function | Events: "Added as editor", "Bulk change", imports, sample loads … |

The trigger `audit_stamp` overwrites `at`, `user_id` and `user_email` on
every insert, so the app can't set them.

**`lease_documents`**: one row per lease (created by `supabase/leases.sql`).
Index on (`workspace_id`, `deal_id`).

| Column | Type | Default / set by | Meaning |
|---|---|---|---|
| `id` | uuid, primary key | app (random) | Lease id; also the lease's storage folder |
| `workspace_id` | uuid → `workspaces.id` (cascade) | app | The firm |
| `deal_id` | text, required | app | The asset (`deals[].id` or `savedDeals[].id`) |
| `unit_ids` | text[] | `{}` | Rent roll units covered (`units[].id`) |
| `tenant`, `title` | text | `''` | Tenant name; optional title |
| `files` | jsonb array | `[]` | Documents in order: `path`, `name`, `size` (bytes), `kind` (lease / amendment / other), `uploaded_at`, `uploaded_by_email` |
| `status` | text | uploaded | uploaded → abstracted → applied |
| `abstract` | jsonb | null | The abstract (§7.24): the CREparser connector's validated lease object (`title`, `summary`, `property_type`, `documents`, `fields`, `rent_schedule`, `critical_dates`, `risks`) plus `app` (`tenant_business`, `sic_code`, `draft_id`, `validated`, `files`, `made_with`, `version`). Saved only through `save_lease_abstract` |
| `abstracted_at`, `abstracted_by_email` | timestamptz, text | null | When and by whom it was abstracted |
| `applied_at`, `applied_by_email` | timestamptz, text | null | When and by whom it was applied to the rent roll |
| `created_by`, `created_by_email` | uuid, text | signed-in user | Who added the lease |
| `created_at`, `updated_at` | timestamptz | now | When added / last changed (trigger) |

Every insert, change and delete writes `audit_log` rows with area
**Leases**: "Lease added", "Documents" (file names before and after),
"Status", "Lease details" (tenant, units, asset), "Abstract", "Lease
deleted".

**`lease_credit_documents`**: one row per tenant credit document (created
by `supabase/tenant_credit.sql`; §7.27). Owners and editors only. Index on
(`workspace_id`, `lease_id`).

| Column | Type | Default / set by | Meaning |
|---|---|---|---|
| `id` | uuid, primary key | random | Document id |
| `workspace_id` | uuid → `workspaces.id` (cascade) | app | The firm |
| `lease_id` | uuid → `lease_documents.id` (cascade) | app | The lease (same firm) |
| `deal_id` | text | app | The asset |
| `kind` | text | credit_report | credit_report, financial_statement, tax_return, bank_reference, other |
| `subject`, `subject_name` | text | tenant, `''` | tenant or guarantor; the guarantor's name |
| `source` | text | `''` | Bureau, CPA, "guarantor-prepared", … |
| `audited` | boolean | null | Statements: audited or not |
| `period_end`, `report_date` | date | null | Statement period end; credit report date |
| `file` | jsonb | null | `path` (…/`credit`/…), `name`, `size` |
| `figures` | jsonb | `{}` | `score`, `rating`, `revenue`, `netIncome`, `ebitda`, `currentAssets`, `currentLiabilities`, `currentRatio`, `totalDebt`, `equity`, `debtToEquity`, optional `quotes` |
| `figures_source` | text | manual | manual or claude |
| `notes` | text | `''` | Notes |
| `uploaded_by_email` | text | signed-in user | Who added it |
| `created_at`, `updated_at` | timestamptz | now | When added / last changed |

Inserts, changes and deletes write `audit_log` rows with area **Tenant
credit** ("Credit document added / changed / deleted"), without figures.

**`deal_documents`**: one row per deal or fund document (created by
`supabase/deal_documents.sql`; §7.28). Index on (`workspace_id`, `deal_id`).

| Column | Type | Default / set by | Meaning |
|---|---|---|---|
| `id` | uuid, primary key | app (random) | Document id; also its storage folder |
| `workspace_id` | uuid → `workspaces.id` (cascade) | app | The firm |
| `deal_id` | text | app | The asset; null for fund documents (LPA, PPM, other) |
| `fund_name` | text | `''` | The fund |
| `doc_type` | text | required | om, rent_roll, t12, loi, psa, ic_memo, closing_acq, closing_disp, lpa, ppm, insurance_cert, loan, rate_cap, appraisal, estoppel, cam, billing, other; plus the sale, acquisition and joint venture / separate account types added by `dispositions_doc_types.sql`, `acquisition_doc_types.sql` and `portfolio_doc_types.sql` (§7.28, §7.51, §7.52) |
| `sale_id`, `offer_id` | text | null | The sale or offer a disposition document belongs to (added by `dispositions_doc_types.sql`) |
| `title` | text | `''` | Optional title |
| `lease_id` | uuid → `lease_documents.id` (set null) | null | Tenant insurance certificate (and later estoppels): the lease |
| `files` | jsonb array | `[]` | `path`, `name`, `size`, `uploaded_at`, `uploaded_by_email`, in order |
| `status` | text | uploaded | uploaded → abstracted → applied |
| `abstract` | jsonb | null | §7.28; saved only through `save_deal_abstract` |
| `applied_fields` | jsonb | `{}` | Field key → `{ at, by }` for each field applied |
| `abstracted_at`, `abstracted_by_email`, `applied_at`, `applied_by_email` | timestamptz, text | null | Who and when |
| `created_by_email`, `created_at`, `updated_at` | text, timestamptz | signed-in user, now | Who added it; when added / changed |

Every insert, change and delete writes `audit_log` rows with area
**Documents** ("Document added", "Files", "Status", "Abstract", "Document
details", "Document deleted").

**How the working change log maps to `audit_log`:**

| Working log (`auditLog`) field | `audit_log` column | Difference |
|---|---|---|
| `id` | `id` | Database row number |
| `at` | `at` | Database: server time at save; can't be set by the app |
| `user` | `user_email` (+ `user_id`) | Database: the signed-in email; working log: your email when signed in, else the typed name |
| `area`, `item`, `field`, `path` | same names | Same values |
| `from`, `to` | `from_value`, `to_value` | Same values (JSON) |
| `note` | `note` | Same, plus database events (e.g. "Added as editor") |
| — | `workspace_id` | Which firm |

The working log merges quick repeat edits (§7.17). The database log records
the net change between saves.

## 12. Database (Supabase)

The app saves the firm's data only to a hosted Postgres database on
[Supabase](https://supabase.com). Without signing in nothing of the app is
shown (1.2.24); nothing is ever saved in the browser.

**What the database adds:**
- **Sharing:** one firm, with owner, editor and viewer access.
- **Record-by-record saving:** each change is saved 2 minutes after the
  first unsaved change (or at once with Save changes), and screens update
  live.
- **Verified change log:** entries record the signed-in user and the
  server's time, and can't be edited or deleted.

**Firm records (phase Q, `supabase/firm_records.sql`, applied 11/22).**
- **Storage:** the firm's data lives in `firm_records`, one row per item:

  | `kind` | `key` | Holds |
  |---|---|---|
  | `deal` | deal id | an open deal (`sort` = tab order) |
  | `saved_deal` | deal id | a saved fund snapshot |
  | `fund` | fund name | fund terms |
  | `valuation` | deal id | quarterly marks |
  | `settings` | `main` | comps, forward curve and other settings |
  | `local_log` | `main` | the working change log, kept for history; not re-saved |

  Each row has a `version`, `updated_by_email` and `updated_at`.
- **Saving:** writes go only through `save_records(ws, items, changes)`:
  - each item names the version it started from;
  - a mismatch refuses the whole call (`conflict: kind/key is at version n`)
    and nothing is saved;
  - an item with no version is a new record. If a record with that name
    already exists (someone else created it first), the call is refused the
    same way (1.1.15; it used to replace the other person's record). The app
    then merges the two and saves again. A deleted record can still be saved
    back without a version;
  - `changes` go to `audit_log`;
  - only owners and editors can save, and an archived firm is refused.
- **Never hard-deleted:** a removed deal is saved with `deleted = true`.
- **Live updates:** `firm_records` is in the `supabase_realtime`
  publication. Open screens apply other people's saves, and row-level
  security limits each person to their firm.
- **The migration (11/22):** the firm's data, then one file called "Moved
  from browser 11/21/2026", became the firm and was renamed **Baywise**:
  - 12 deals, 1 fund and the 247-entry working log moved across, and a
    rebuild was checked to equal the original exactly;
  - its leases, documents, members and change log stay attached (same
    firm id);
  - the two other old files were **archived** (`workspaces.archived`): kept,
    never shown, never deleted;
  - `workspaces.data` was left as a fallback, and `records_from_version`
    notes the version it was copied from.
- **Old-app saves (removed in 1.1.36):** an older copy of the app could once
  save after the move, and owners were offered **Import changes made in the
  old app**. Since 1.1.31 the database refuses such a save, so there is never
  anything to import; the offer and the old save mode are gone from the app.

### 12.1 Project and keys

| Item | Value / location |
|---|---|
| Project | `nydqmigxorahfkfpkjnq` (Supabase dashboard → your project) |
| Project URL | `https://nydqmigxorahfkfpkjnq.supabase.co` (in `lib/cloud.js`) |
| Publishable (anon) key | In `lib/cloud.js`. Designed to be public: sign-in and row-level security decide what anyone can read or write. |
| Secret / `service_role` key | Never in the app, the repository or chat. It bypasses all security. Use it only in the Supabase dashboard. |
| Setup scripts | The files in [`supabase/`](../supabase), listed in §12.2 |
| Client library | `@supabase/supabase-js` 2.x |
| Sign-in method | Email + password (Authentication → Sign In / Providers → Email), and Google and Apple (the same page; you set both up on 12/1; §7.81). Email is used to confirm new accounts and for password resets. Google's and Apple's own keys are kept in Supabase, never in the app or the repository. |
| Site / Redirect URL | Site URL `https://baywise.baysidecre.com/` since 11/26 (Authentication → URL Configuration); it was the retired GitHub Pages address, now removed. Redirect URLs: `https://baywise.baysidecre.com/**`, `https://underwriting-calculator-nine.vercel.app/**` and the preview pattern `https://*-williamggalipeau-clouds-projects.vercel.app/**` (§10, Hosting). |

### 12.2 One-time setup

1. **Run the database scripts.** Every script is in the `supabase/` folder.
   For each one, go to **SQL Editor → + New query**, paste the whole file
   and click **Run**. You should see "Success. No rows returned" (the last
   script shows rows). Run them in this order. Every one is safe to run
   again. Scripts 1 to 14 have been run on the firm's project (you ran 14
   on 11/29); you ran script 15, for 1.1.34, the same day, and script 16,
   for 1.2.7, on 12/1. Script 17, for Chat (1.2.10), is to be run when you
   set Chat up (step 3).
   - "Syntax error at end of input, LINE 0" means the editor was empty or
     only highlighted text was run. Paste again with nothing selected.

   | # | File | What it does | When |
   |---|---|---|---|
   | 1 | `setup.sql` | Firms (`workspaces`), members, invites, the change log (`audit_log`), the access rules and the functions for members and invites | Setup, once |
   | 2 | `leases.sql` | The lease documents table and the private **leases** file store, with `save_lease_abstract` | Setup, once (after 1) |
   | 3 | `tenant_credit.sql` | Tenant credit documents: owners and editors only, for the rows and the files | Setup, once (after 2) |
   | 4 | `deal_documents.sql` | The deal and portfolio documents table and the private **deal-docs** file store, with `save_deal_abstract` | Setup, once (after 1 and 2) |
   | 5 | `deal_documents_fund_audit.sql` | Logs moving an LPA or PPM to another portfolio. The same function is now inside `deal_documents.sql`, so a new setup doesn't need it | One-off patch (phase H) |
   | 6 | `asset_photos.sql` | The private **asset-photos** file store (images and floor-plan PDFs, 25 MB per file) | Setup, once |
   | 7 | `firm_records.sql` | The `firm_records` table, `save_records`, live updates, and the archive columns on `workspaces`. Its last block is the one-time move of this firm's data into records (11/22); it names this firm's id, changes nothing when run again here, and would stop with "workspace … not found" on a different project | Setup, once; the last block was a one-off |
   | 8 | `firm_record_versions.sql` | The history table `firm_record_versions` and the trigger that fills it | Setup, once (1.1.12) |
   | 9 | `dispositions_doc_types.sql` | Document types for sales, offers and closed sales; the `sale_id` and `offer_id` columns | Setup, once (after 4) |
   | 10 | `acquisition_doc_types.sql` | Document types for buying an asset | Setup, once (after 9) |
   | 11 | `portfolio_doc_types.sql` | Joint venture and separate account agreements as document types | Setup, once (after 10) |
   | 12 | `release_1_1_15.sql` | Every member reads every deal document; a save with no version can't replace a record that exists. `firm_records.sql` now holds the same save rule | One-off for 1.1.15 |
   | 13 | `release_1_1_31.sql` | An invite needs a confirmed email; the rule that let an owner delete the whole firm is removed; the old one-file save refuses a firm that is archived or saved record by record. `setup.sql` and `leases.sql` now hold the same final state | One-off for 1.1.31 (run 11/28) |
   | 14 | `model_fund_capital_activity.sql` | Clears the capital activity typed by hand on the sample portfolio Model Fund I, so the sample's own rows take their place. It touches nothing else. Close Baywise in every tab before running it | One-off for 1.1.33 (11/29) |
   | 15 | `release_1_1_34.sql` | The database writes its own change-log line for every saved record (§7.17); changing a tenant credit file's row re-checks that its lease belongs to the same firm. `tenant_credit.sql` now holds the same credit rule. No data is read, changed or removed | One-off for 1.1.34 (run 11/29) |
   | 16 | `release_1_2_7.sql` | A sold asset is locked in the database too (§7.78): a change to an asset whose whole sale has closed is turned away, with a line in the change log, unless an administrator has unlocked it. It reads out and changes no data when run | One-off for 1.2.7 (after 7 and 15) |
   | 17 | `release_1_2_10.sql` | Chat (§7.83): its settings (model, monthly limit), the list of people who may use it, the month's usage (which nobody can write directly) and each person's past chats (private to them), with the two functions the Chat function calls, `chat_gate` and `chat_add_usage`. It reads and changes no firm data | One-off for 1.2.10 (after 1) |

   Also check, under **Authentication → Sign In / Providers**, that
   **Confirm email** is on and **Allow new users to sign up** is off.
2. **Set the sign-in address.** Under **Authentication → URL
   Configuration**, set **Site URL** to the address above and add it under
   **Redirect URLs**. Google and Apple sign-in (1.2.8) come back to the
   same addresses, so nothing new is needed there. Google and Apple
   themselves are turned on under **Authentication → Sign In / Providers**,
   each with its own keys from Google's and Apple's developer pages.
3. **Chat (1.2.10), once.** Everything else in Baywise works without it;
   until it is done the Chat box does not show. Claude walks you through
   each step, and never asks for the key in chat.
   1. **Run script 17** (`release_1_2_10.sql`), as in step 1.
   2. **Make an Anthropic key** in your Anthropic account (the Claude
      Console, `platform.claude.com`). As Anthropic's pages gave the steps
      on 12/1: under **Settings → Spend limits**, next to **Monthly spend
      limit**, choose **Set limit** and enter 20 (as you chose on 12/1);
      then under **Settings → API keys**, **Create key**. The Console
      shows the key once: copy it then, and do not paste it into chat,
      email or the repository.
   3. **Give the key to Supabase:** in the Supabase project, **Edge
      Functions → Secrets**, add a secret named `ANTHROPIC_API_KEY` with
      the key as its value, and save. Nothing else holds the key.
   4. **Add the Chat function**, named `chat`, from the repository's
      `supabase/functions/chat` folder (two files, `index.ts` and
      `core.ts`). Either Claude deploys it with the Supabase connector on
      your go-ahead, or you add it under **Edge Functions → Deploy a new
      function**. Leave **Verify JWT** on: only a signed-in person's
      request reaches the function. (Done on 12/1: steps 1 to 3 by you,
      and this step by Claude at your request; §3.) When the function's
      files change in a later release, it is added again the same way.
   5. **In Baywise:** **Setup → Chat → Turn Chat on for me**. The box
      appears at the top of every tab.
   - Optional: a secret named `CHAT_ORIGINS` adds web addresses the app
     may call the function from, separated by commas. The live site, this
     project's preview sites and a local copy are allowed without it.
   - To change the model or the limit later: **Setup → Chat**. To stop
     Chat for everyone at once: remove the secret, or delete the key at
     Anthropic.
4. **Optional hardening** (Authentication settings):
   - turn off new sign-ups and invite people only;
   - require multi-factor authentication;
   - use a custom SMTP sender so confirmation and reset emails come from
     your domain;
   - turn on **leaked password protection** (Authentication → Passwords),
     which rejects passwords known from data breaches.

### 12.3 How the app uses it

**Sign-in is required to see or change anything.** `REQUIRE_SIGN_IN` is set in
`lib/cloud.js`.
- **Signed out (since 1.2.24):** the sign-in screen, and nothing of the
  app. Until 1.2.23 the app showed view-only on the sample portfolio.
- **Signed in, in no firm:** a No access yet page that says who to ask.
- **Signed in:** the app opens once your firm's data has opened; editing
  starts then.
- **Blocked while view-only:** restoring from a backup and every Sample
  data (test) action.
- **Viewers** stay view-only after signing in.
- **This is a screen rule.** The database itself only accepts saves from
  signed-in owners and editors. Someone determined could still change the
  copy held in their own browser, but those changes can't reach the
  database.
- **`REQUIRE_SIGN_IN = false`** would allow typing while signed out, but
  those changes are never saved, because the app keeps nothing in the
  browser.

| Action in the app | What happens in the database |
|---|---|
| **☁ Sign in** (View only banner) | Sign-in through Supabase Auth: Google, Apple (1.2.8), or email and password. New accounts are made by an administrator (the "Create an account" link was removed in 1.2.9; new sign-ups are off). The session is kept in this browser. After sign-in the app calls `claim_invites()`. |
| Opening the firm (right after sign-in) | Reads your membership (`workspace_members`), finds the firm (the `workspaces` row that isn't archived) and reads every row of `firm_records` for it. There is nothing to choose and nothing is created. With no membership the app says "You don't have access to the firm's data yet". If opening applies updates (new default fields, new sample material for an owner), they are saved as usual, with the changes in the change log. |
| Editing, then a save (automatically 2 minutes after the first unsaved change, on **Save changes** or **Save now**, or when you hide or close the tab) | `save_records(firm, items, changes)`. Only the records that changed are sent, each with the version it started from. In one transaction the database: (1) checks your role and that the firm isn't archived; (2) checks each record is still at that version; (3) stores each record with version + 1 (the trigger copies the version it replaces into `firm_record_versions`); (4) writes one `audit_log` row per changed field. |
| Someone else saved the same record first | The whole save is refused (`conflict: kind/key is at version n`). The app reads their version of that record, merges it with yours field by field (yours is kept where you both changed the same field), saves again and shows a notice. Nothing is overwritten. |
| Someone else saves while you have Baywise open | The database sends the changed record to every open screen (`firm_records` is published for live updates), and the app applies it. |
| Removing a deal or portfolio | The record is saved with `deleted = true`. It is listed under **Change log → Recently deleted** and can be restored there. |
| **⋯ → Database and people… → People with access** | `add_member` / `remove_member`. If the person hasn't signed in yet, a `workspace_invites` row waits until they do (and until their email is confirmed). |
| **Change log** | Reads `audit_log` for the firm (latest 1,000 rows) and shows it as **Database: Baywise (verified)**. |
| **Download backup** | Nothing in the database: the app writes what it holds to a file. |
| **⚠ Restore from backup** (owners) | The file replaces what is on screen; the records that differ are then saved with `save_records` like any other change, and records not in the file are marked deleted. |

**Saved data.** The records together are the object described in §11.1:
deals, saved deals, portfolios (with capital activity), comps, the pipeline,
GP partners, valuations and curve settings.

**Audit rows.** The changes sent with each save are the field-level
differences since the previous save, using the same comparison as the
working log (§7.17). More than 60 changes in one save are sent as a single
"Bulk change" row.

**The old one-file save.** `create_workspace` and `save_workspace` (one row
of `workspaces` holding everything, with each earlier copy in
`workspace_versions`) are how the app saved before 11/22. The functions
still exist in the database; since 1.1.31 `save_workspace` refuses a firm
that is archived or saved record by record, so your firm's data can't be
written that way. **Since 1.1.36 the app no longer calls either of them.**
A firm still in the one-file format is not opened: the app says so and
points to `supabase/firm_records.sql`, which moves a firm to records.

### 12.4 Table layout

The tables, and how they relate (each row carries the firm's id,
`workspace_id`):

```
workspaces (1) ──┬── (many) workspace_members       who can open the firm's data, and their role
  = the firm     ├── (many) workspace_invites       emails invited before first sign-in
                 ├── (many) firm_records            the firm's data, one row per record
                 ├── (many) firm_record_versions    every replaced version of a record
                 ├── (many) audit_log               one row per changed field
                 ├── (many) lease_documents         one row per lease; its PDFs in the "leases" store
                 │            └── (many) lease_credit_documents   tenant credit documents on a lease
                 ├── (many) deal_documents          one row per deal or portfolio document
                 └── (many) workspace_versions      copies of the old one-file format (before 11/22)
auth.users (Supabase) ── user_id in workspace_members / audit_log

File stores (all private):
  "leases"        PDFs, 50 MB per file    <firm id>/<deal id>/<lease id>/<file>   (tenant credit under …/credit/)
  "deal-docs"     PDFs, 50 MB per file    <firm id>/<deal id or "fund">/<document id>/<file>
  "asset-photos"  images and PDFs, 25 MB  <firm id>/<deal id>/<file>
```

Deleting a lease or a document in the app removes its files from the store
first. A firm can't be deleted from the app.

Column-by-column definitions of every table are in the data dictionary,
[§11.13](#1113-database-tables-supabase).

### 12.5 Access rules (row-level security)

**Leases** (`lease_documents` and the `leases` storage bucket): every member
(owner, editor, viewer) can read rows and open files, except files in a
lease's `credit/` folder (`lease_path_is_credit`), which only owners and
editors can open; owners and editors can add, change and delete them,
directly under these rules. **Tenant credit** (`lease_credit_documents`):
owners and editors only, for reading as well as changes. **Documents**
(`deal_documents` and the `deal-docs` bucket): every member reads and
opens, viewers included (user, 11/27: Baywise is used only by employees of
the firm who need access; finer access controls come in a later release).
Owners and editors add, change and delete; abstracts are saved with
`save_deal_abstract` (owners and editors). Storage paths must
start with the firm's id (`lease_path_ws`). Abstracts are saved with `save_lease_abstract`
(owners and editors; checked in the function as well).

Row-level security is on for every table. Signed-in users can **read**,
for the firm they're a member of:
- the firm's row, its members, its records (`firm_records`) and its audit
  rows: every member;
- record history (`firm_record_versions`): owners and editors;
- invites: owners only.

There are **no direct insert, update or delete rules** on these tables. All
writes go through the functions below, which check the caller's role first.
Nobody can delete a firm (the rule that let an owner do it was removed in
1.1.31), and nobody can update or delete `audit_log` rows.

**Functions:**

| Function | Who | Returns | What it does |
|---|---|---|---|
| `save_records(ws, items, changes)` | owner, editor | each record's new version | Saves the changed records and their audit rows in one transaction. A record at a different version than the save expected raises `conflict: kind/key is at version n` and nothing is saved. An archived firm is refused. |
| `save_deal_abstract(doc, abstract)` | owner, editor | new status | Saves a document's abstract, as `save_lease_abstract` does for a lease |
| `create_workspace(ws_name, ws_data)` | any signed-in user | new id | Old one-file format: creates a firm; the creator becomes owner (trigger `ws_after_insert`). The app no longer calls it |
| `save_workspace(ws, expected_version, new_data, changes, new_name)` | owner, editor | new version | Old one-file format. Since 1.1.31 it refuses a firm that is archived or saved record by record |
| `save_lease_abstract(lease, abstract)` | owner, editor | new status | Saves a lease's abstract (must be a JSON object) and sets status `abstracted`, `abstracted_at` and `abstracted_by_email`; `null` removes it (status back to `uploaded`). A new abstract always needs review again, even after an earlier one was applied. Logged as "Abstract" in `audit_log`. |
| `log_note(ws, note_text)` | owner, editor | — | Adds a note row to the audit log |
| `add_member(ws, member_email, member_role)` | owner | `added` / `invited` | Adds or updates a member, or records an invite; logs it |
| `remove_member(ws, member_email)` | owner | — | Removes a member or invite (never the last owner); logs it |
| `claim_invites()` | the signed-in user | count | Turns invites for your email into memberships |
| `ws_role(ws)`, `ws_can(ws, roles)` | internal | role / yes-no | Used by the rules above |

Only signed-in users (the `authenticated` role) can run these functions;
signed-out visitors (`anon`) can't. The trigger functions `ws_after_insert`,
`audit_stamp` and `firm_records_keep_version` can't be called directly by
anyone; the database runs
them on its own.

**Security advisor.** Supabase's advisor (Database → Advisors) reports:
- *"Signed-in users can execute SECURITY DEFINER function"* (8 functions).
  Expected, by design. The functions above are the only way to write, and
  each checks the caller's role before doing anything. `ws_role` and
  `ws_can` only tell a caller their own role.
- *"Leaked password protection disabled."* Turn it on (Authentication →
  Passwords) now that the app signs in with passwords (§12.2 step 4).

Re-run the advisor after any change to the scripts in `supabase/`. A new warning about a
table without row-level security, or a missing policy, does need fixing.

### 12.6 Looking at the data

- **Table Editor:** browse the tables.
- **SQL Editor:** run queries. It runs as the database owner, so it sees
  everything and is not held back by the access rules. Read first; change
  only with care.

Each query below finds your firm with the same line: the one row of
`workspaces` that is saved record by record and not archived.

```sql
-- The firm and who has access
select w.id, w.name, w.updated_at, w.updated_by_email, m.email, m.role
from workspaces w join workspace_members m on m.workspace_id = w.id
where w.storage = 'records' and not w.archived
order by m.role, m.email;

-- What the firm holds: records by kind, live and deleted
select kind,
       count(*) filter (where not deleted) as live,
       count(*) filter (where deleted)     as deleted
from firm_records
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
group by kind order by kind;

-- Every asset: its id, name, portfolio, version and who last saved it
select key as deal_id,
       data -> 'inputs' ->> 'propertyName' as asset,
       data -> 'inputs' ->> 'fundName'     as portfolio,
       version, updated_at, updated_by_email
from firm_records
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
  and kind = 'deal' and not deleted
order by sort;

-- Latest changes
select at, user_email, area, item, field, from_value, to_value, note
from audit_log
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
order by at desc limit 200;

-- Who changed a given field, ever
select at, user_email, item, from_value, to_value
from audit_log
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
  and field ilike '%Exit cap%'
order by at desc;

-- Earlier versions of one record (here an asset; use its deal_id from above)
select version, saved_at, saved_by_email, replaced_at, replaced_by_email
from firm_record_versions
where workspace_id = (select id from workspaces where storage = 'records' and not archived)
  and kind = 'deal' and key = '<deal id>'
order by version desc;
```

For a portfolio use `kind = 'fund'` and its name as `key`; for an asset's
marks `kind = 'valuation'` and the deal id; for comps, the pipeline, market
data and the other settings `kind = 'settings'` and `key = 'main'`.

**Restoring an earlier version.** Start in the app; it changes only what you
pick, and every step is saved and logged under your name:

1. **One field:** **Change log** → find the change → **Revert** (§7.41).
2. **One asset, portfolio or pipeline deal as it was on a date:** **Change
   log → Restore a deal or fund as of a date…** → pick the record and the
   date → **Preview** → **Apply restore**.
3. **A deal or portfolio that was deleted:** **Change log → Recently
   deleted → Restore**.
4. **Everything, from a backup file you downloaded:** **⋯ → ⚠ Restore from
   backup** (owners only). This replaces all of the firm's data for
   everyone; a backup of the current data downloads first.

**When the app can't do it** (for example a whole record was overwritten
and the change log can't undo it field by field), an earlier version of one
record can be put back from `firm_record_versions` in the SQL Editor. This
restores that one record only. It does not use `workspace_versions` or
`workspaces.data`: those hold the old one-file copy from before 11/22, and
putting that back would lose everything since.

1. **Ask everyone to close Baywise** (every tab), so an open window doesn't
   save its copy over the restored one. Download a backup first.
2. **Find the record and the version.** Use the "Every asset" query for the
   deal id and the "Earlier versions" query for the version number. To look
   inside a version before choosing:

   ```sql
   select version, saved_at, saved_by_email, jsonb_pretty(data)
   from firm_record_versions
   where workspace_id = (select id from workspaces where storage = 'records' and not archived)
     and kind = 'deal' and key = '<deal id>' and version = <version>;
   ```
3. **Put it back.** This copies that version over the current record and
   raises the version number, so the app treats it as a new save. The
   database trigger keeps the version being replaced, so the restore can
   itself be undone the same way.

   ```sql
   update firm_records r
   set data = v.data,
       sort = v.sort,
       deleted = v.deleted,
       version = r.version + 1,
       updated_by = null,
       updated_by_email = 'restored in the SQL Editor',
       updated_at = now()
   from firm_record_versions v
   where v.workspace_id = r.workspace_id and v.kind = r.kind and v.key = r.key
     and r.workspace_id = (select id from workspaces where storage = 'records' and not archived)
     and r.kind = 'deal' and r.key = '<deal id>'
     and v.version = <version>;
   ```

   It should report one row updated. Zero rows means the deal id or the
   version number didn't match; nothing was changed.
4. **Note it in the change log.** Once `release_1_1_34.sql` has been run the
   database writes its own line for the change (area Saved record), but that
   line says only that the record changed. Add the reason (the row will show
   no user, since the SQL Editor is not a signed-in person):

   ```sql
   insert into audit_log (workspace_id, area, item, field, note)
   values ((select id from workspaces where storage = 'records' and not archived),
           'Deal', '<asset name>', 'Restore',
           'Restored version <version> from firm_record_versions in the SQL Editor');
   ```
5. **Open Baywise and check** the asset. Steps 2 to 4 work the same for a
   portfolio (`kind = 'fund'`, key = its name) or an asset's marks
   (`kind = 'valuation'`).

These statements were written against the table definitions in
`supabase/firm_records.sql` and `supabase/firm_record_versions.sql`. Claude
can run them for you through the Supabase connector, at your request only.

### 12.7 Backups, limits and costs

- **Backups of your firm's data (checked 12/3):** your project is on
  Supabase's Pro plan, in US East (N. Virginia). Supabase → Database →
  Backups showed a backup every day at about 11:11 UTC (3:11 am Pacific),
  each with a **Restore** button. Restore replaces the whole live database
  with that day's copy: do not press it without a plan. "Point in time"
  recovery has not been looked at. **Download backup** in Setup → Firm is
  your own copy besides.
- **Backups of uploaded files:** Supabase's database backups do not
  include the files in Storage ("Storage objects are not included", on
  that same page), and versioning is off on the three folders. Since
  1.3.1.2 each file is copied to a backup folder every night, and an Admin
  can download them all: §12.10.
- **Still to do with you:** one restore tried on a throwaway copy, never
  on the live data, so the steps are known to work.
- **Free plan pause:** free projects pause after about a week without
  activity. Open the dashboard and click **Restore** to wake one up.
- **Size:** each save writes only the records that changed, and keeps the
  version of each that it replaces in `firm_record_versions`.
- **Record history (1.1.12, `supabase/firm_record_versions.sql`, run once):**
  every time a record changes, the version it replaces is kept in
  `firm_record_versions` with who saved it and when. Owners and editors can
  read it; nobody can write to it. Settings and the working log keep their
  last 200 versions; everything else keeps all of them. Restoring an older
  version: §12.6.
- **Data location:** data lives in the Supabase region chosen when the
  project was created, encrypted at rest.

### 12.8 Troubleshooting

| Message | Cause / fix |
|---|---|
| "The database isn't set up yet" | Run the scripts in `supabase/` (§12.2) |
| A confirmation or reset link opens a page that isn't the app, or says "redirect URL not allowed" | Set the Site URL and Redirect URL (§12.2 step 2) |
| No confirmation or reset email | Check spam. Supabase's built-in sender is rate-limited (a few emails per hour); for regular use set up custom SMTP. |
| "*Name* was also changed by *email*. Both sets of changes were merged…" | Another person saved the same record first. Nothing was lost: check the fields the notice names, where yours was kept. |
| "You don't have access to the firm's data yet" | Ask an owner to add your email under **People with access**, then reload the page. |
| "You don't have permission…" | Your role doesn't allow it (viewers can't save; only owners manage access) |
| The project is paused | Supabase dashboard → **Restore project** |

### 12.9 Saved workspaces

Your firm's data is the one firm named **Baywise** (§12, Firm records).
There is nothing to choose, open or switch between, and the app has no list
of workspaces. The two older saved copies that existed on 11/22 were
archived that day: they are kept in the database, never shown, and since
1.1.31 can't be saved to.

**History.** Before the move there was also a saved copy called "Model
Fund I":

| Old copy | Created | Contents |
|---|---|---|
| **Model Fund I** | 11/22/2026, version 1, by the project owner (who is its owner) | The sample fund with the test scenario loaded: created with 14 assets ($100M commitments). |

It was created by Claude through the Supabase connector, using the
`create_workspace` function and signed as the owner, so
its audit row ("Created workspace") shows the owner's email. Today the
sample portfolios live inside the firm's own data and load by themselves
(§7.13).

### 12.10 Backup of uploaded files (1.3.1.2)

What it is and why: §7.114. Setting it up, once, all in Supabase:

1. SQL Editor: run `supabase/release_1_3_1_2.sql`. It makes the private folder `file-backups`, the records and the nightly job.
2. Edge Functions: add the function `backup-files` from `supabase/functions/backup-files`, with **Verify JWT off** (the function checks who is calling itself). It needs no secret of its own.
3. In Baywise, Setup → Firm → **Back up now**. The line should read "N of N uploaded files are copied to the backup folder".
4. Setup → Firm → **Download all files**, and keep the zip somewhere outside Supabase. Do it again about once a month; Home reminds an Admin.

**Restoring a file from the backup folder.** In Supabase → Storage, open `file-backups`, then the folder (`deal-docs`, `leases` or `asset-photos`), your firm's id and the asset's folder; download the file. In Baywise, upload it again on the page it belongs to. The app does not put a file back by itself: nobody signed in to the app can reach the backup folder, on purpose.

**Restoring a file from a downloaded zip.** Open the zip, find the file under its folder and asset, and upload it again on the page it belongs to.

**If the Supabase project itself were lost.** Supabase's database backups restore your firm's data (§12.7); the uploaded files come from your last downloaded zip. That is why the download matters.

**What the copy does not cover.** Your firm's data (the database): that is Supabase's daily backup, §12.7, and **Download backup** in Setup → Firm.

## 13. Roadmap

The detailed plan behind this roadmap, with every decision and what each
release built, is [`docs/DEAL_DOCUMENTS_PLAN.md`](DEAL_DOCUMENTS_PLAN.md).

### Design principles (user, 11/25)

Every future release is checked against these:

1. **A workbench, not a book of record.** Baywise sits on top of the
   systems of record (property accounting, the fund administrator, general
   ledgers, banks and treasury systems), reads from them, and analyzes,
   plans, decides and reports. It doesn't process transactions or keep a
   second set of books.
2. **Not a CRM or an investor portal.** It reads what it needs from them.
3. **For use inside the firm.** Only the firm's employees have access. No
   official client documents; custom, unofficial reports for investor
   inquiries.
4. **The database is the middle layer.** It consolidates the firm's many
   sources into one clean set. Imported data carries its source and date
   and can be refreshed; Baywise's own work is kept apart and never
   overwritten.
5. **Sources plug in through adapters.** One standard format per kind of
   data, one adapter per source (file, API, later a firm's own data
   warehouse), so new sources never change the screens.

### Releases (user, 11/25)

| Version | What it covers | Status |
|---|---|---|
| **1.0** | Everything built through 11/24 (PR #101): the phases and items below marked built | ✅ Released 2026-11-25 (tag `v1.0.0`) |
| **1.1** | Claude reads BOVs, LOIs, PSAs and closing statements into Dispositions and applies their terms; market check on the Valuation tab and the Asset Business Plan; Add sample documents; sample pipeline deals load with Model Fund I | ✅ Released 2026-11-25 (tag `v1.1.0`); patch **1.1.1**: Setup & Maintenance moves into Functions as its last area (tag `v1.1.1`); patch **1.1.2**: Vacant Units on the Dashboard; leasing manager; Add sample business plans and Add sample prospects (tag `v1.1.2`); patch **1.1.3**: Vacant Units moves to Active Leasing (tag `v1.1.3`); patch **1.1.4**: Prospects column; Load Model Fund I adds sample plans and prospects (tag `v1.1.4`); patch **1.1.5**: Disposition Candidates; sample marks and market data; risk report KRI Trending, issued reports at the bottom, environmental removed (tag `v1.1.5`); patch **1.1.6**: the Acquisitions flow (the Deal Screener reads the Pipeline), Load Model Fund I builds the complete test fund, Fund terms at the top of Portfolio Return, autosave every 2 minutes (tag `v1.1.6`); patch **1.1.7**: hosting moves to Vercel (preview link per pull request), Load Model Fund I saves its sample sales at once (tag `v1.1.7`); patch **1.1.8**: risk report risks first, Tenant Credit (tab, screening before Signed, credit-change flags), Aged Rent, Internal-only reports (tag `v1.1.8`); patch **1.1.9**: Finance → Total Economics, sample credit report PDFs linked from Tenant Credit (tag `v1.1.9`); patch **1.1.10**: Finance → **GP Partners** (outside GP capital partners, their agreements read by Claude, deal-level and dated terms, committed capital by partner); the firm is always the sponsor, no sponsor co-invest, no fees to the GP (tag `v1.1.10`); patch **1.1.11**: UI polish from the ease-of-use review (Rent Roll, Portfolio Return index, less red and ⓘ rule text, readable grey, one highlighted area and Home, Sample data in Setup & Maintenance, Deal Screener pick list, clickable header figures, title-case headers, Find in the asset picker, phone layout) (tag `v1.1.11`); patch **1.1.12**: correctness and safety from the code review (waterfall: GP capital pro rata, catch-up fixed, marginal promote tiers read from the LPA; Discard changes when leaving a tab; merged saves; record history; risk report and other calculation fixes; sample material loads by itself) (tag `v1.1.12`); patch **1.1.13**: sample documents rewritten from Model Fund I with a tie-out test; sales in progress; Model Fund I legal entities; property manager in asset setup; lender reporting and entity dates on the Home calendar; patch **1.1.14**: fix to the automatic sample load (asset changes saved before the uploads); patch **1.1.15**: correctness (a save can't replace someone else's new record; rate cap replacement cost; GP partner shares capped at 100%); patch **1.1.16**: Dispositions comps (separate acquisition and disposition sets), price per SF, break-even occupancy; patch **1.1.17**: twelve industrial asset characteristics in asset setup, SNDAs, their sample documents; patch **1.1.18**: fix to the automatic sample load (the SNDA status of each lease was not saved); patch **1.1.19**: property management fee paid asset by asset; patch **1.1.20**: the Deal Screener's fund summary line; housekeeping; patch **1.1.21**: sample Property Management data and documents, third-party research, the sample leases' rent steps; planned patches **1.1.22** and **1.1.23** (row below) |
| **1.1.22** | Sample data for the portfolio-level tabs on Model Fund I (sell / hold decisions, the original plan and targets, an issued report, a Portfolio Impact scenario, benchmark series), and the coverage test that keeps every tab and document type covered; sample data version 9 | ✅ Released 2026-11-27 (GitHub Release `v1.1.22`) |
| **1.1.23** | A sample document for every document type that had none; a fixed sample leasing prospect and more third-party research items; sample data version 10 | ✅ Released 2026-11-27 (GitHub Release `v1.1.23`) |
| **1.1.24** | Leases signed after purchase: a unit's lease history on the Rent Roll, and the model uses the lease in effect; no sample data | ✅ Released 2026-11-27 (GitHub Release `v1.1.24`) |
| **1.1.25** | The lease in effect today on the remaining screens that list leases (risk report, Tenant Credit, SNDA list, Leases tab, asset report); Deal Screener renamed **Underwriter**; Vercel Web Analytics; no sample data | ✅ Released 2026-11-27 (GitHub Release `v1.1.25`) |
| **1.1.26** | The sample joint venture and separate account: their terms, four assets, marks, GP partners and two pipeline deals; a sold asset drops off the operating screens; sample data version 11 | ✅ Released 2026-11-27 (GitHub Release `v1.1.26`) |
| **1.1.27** | The sample joint venture's and separate account's documents; a tenant that moved out with no replacement; Model Fund I's construction management fee on construction spending; sample data version 12 | ✅ Released 2026-11-28 (GitHub Release `v1.1.27`) |
| **1.1.28** | The sample joint venture's and separate account's remaining tab data (business plans, leasing, tenant credit, aged rent, Property Management rows, distribution proposals); a sale's proceeds distributed per the waterfall; sample data version 13 | ✅ Released 2026-11-28 (GitHub Release `v1.1.28`) |
| **1.1.29** | New Portfolio Setup and Edit Portfolio for the three portfolio types; the Insurance tab in two sections, property and tenant (your requests, 11/28) | ✅ Released 2026-11-28 (tag `v1.1.29`) |
| **1.1.30** | Capital projects listed at underwriting and carried into the Asset Business Plan project by project, tied to the underwritten budget; the office / industrial mix by unit (use and office SF), at purchase, target and today (agreed 11/28) | Live |
| **1.1.31** | Safety patch from the end-to-end review of 1.1.30 (`docs/review-1.1.30/FINDINGS.md`): data safety, security, and wrong figures that needed no decision. Nothing new. One database script, run 11/28 | ✅ Released 2026-11-28 (tag `v1.1.31`) |
| **1.1.32** | The loan holdback (your rule, 11/28): the loan is the smallest of the sizing tests; lender-funded capex and TI dollars are held back inside it and drawn as the projects are built; a loan term sheet or agreement replaces the base case; sample data version 16 | ✅ Released 2026-11-29 (tag `v1.1.32`) |
| **1.1.33** | One definition for each figure that two screens showed differently (occupancy, WALT, LTV, gross multiple, covenants, cost), with a screen-to-screen tie-out test; one set of number and date formats (your decisions, 11/28); the sample income statement and cash files written from the app; sample data version 17 | Released 11/29 |
| **1.1.34** | The manual corrected against the app (twelve items); one name for each screen and plainer words; Home's Upcoming Events shows the first month open; the screening-copy bug; dead code removed; the remaining security items (the database's own change-log line, with a script to run); the business plan PDF prints the screen's capital plan; one date format, one number reader and one month count; the plan document's shipped detail moved to an archive. **Not in it:** removing the old save mode and the capital projects in the sample IC memo: both in 1.1.36 (your word, 11/29) | Released 11/29 |
| **1.1.35** | Pipeline deals belong to no portfolio (your request, 11/29): every deal shows whichever portfolio is selected; you choose the portfolio to model a deal in on the Underwriter (**Model in**); one saved underwriting per deal and portfolio, a new one starting as a copy of the most recent; a side-by-side comparison; on conversion you choose which underwriting becomes the asset. Sample data version 18 | Released 11/30 |
| **1.1.36** | The old one-file save mode removed from the app (no firm can reach it); the 49 browser test suites that ran on it moved to record-by-record saving, the way your firm saves; the asset on screen is remembered through a reload (it was not); the sample IC memo lists the capital projects (sample data version 19) | Released 11/30 |
| **1.1.37** | **Rent Delinquency**, a new first tab of Property Management (your request, 11/30): every tenant past due, by age, by charge and by property manager, with a collection status, a next-step date and dated notes; the upload takes Yardi, MRI, AppFolio or any layout matched by hand, from the tab and from the Rent Roll; sample data version 20 | Live (11/30, PR #143) |
| **1.1.x** | 1.1.28 was to be the last 1.1 patch (your decision, 11/27); 1.1.29 was added at your request on 11/28. 1.1.26 the sample joint venture and separate account, their terms, four assets and figures; 1.1.27 their documents, a tenant that moved out and Model Fund I's construction management fee on construction spending; 1.1.28 their business plans, leasing, tenant credit, property management data and distribution proposals . **1.1.37 is the last 1.1 release (your decision, 11/30)** | Done with 1.1.37 |
| **1.2.0** | **The design release, part 1: the frame** (from the mockup you marked up on 11/30). One dark bar at the top; the areas in the order of an asset's life, with Asset Management in three groups and Market Data in Acquisitions; Home as the Executive Dashboard, with the firm figures and a Chat placeholder; "Choose a portfolio" on one-portfolio screens; commas in dollar amounts; an empty new asset; the manual inside the app; one type scale and palette. No calculation, database or sample data change. Part 2 (1.2.1) is the phone pass: sub-tabs, cards and tables | Live (11/30, PR #144) |
| **1.2.1** | **The design release, part 2: the phone pass** (mockup pictures E and F, which you approved on 11/30). Portfolio Return and the Asset Business Plan in four sub-tabs each; every screen fits a phone; a wide table says how many columns are off the screen; Asset Summary, Pipeline, Offers and the Document Library as cards on a phone. Your requests of the night of 11/30: a bigger **⚙ Setup** button; Annual Distributions and Projected fee revenue removed from Asset Return. | Live (11/30, PR #145) |
| **1.2.2** | **The closing calendar, Home's deals in process and the Finance tabs** (from the mockup you approved on 11/30: "yes to all"). A **Closing Calendar** tab in Acquisitions for purchases and sales, with eleven new milestone dates on a purchase and three on a sale; **Deals in process** on Home; the **Chat** box at the top of every tab; Finance as GP Economics · GP Partners · **Operator Economics** (fee revenue only, each fee then the total, by portfolio and across all portfolios) · **Total Economics**; "operator" wherever the app said sponsor; and, asked for that night, each offer's **IRR and multiple if it closes** with a summary against the underwriting, the offer document in its own column, and Sell/Hold's charts no longer cut off. Sample data version 21. No database change. | Live (11/30, PR #146) |
| **1.2.3** | **The detailed Underwriter, part 1: the NOI** (from the mockup you approved on 11/30: "mock up looks good"). The Underwriter has Quick and Detailed. Detailed builds the NOI from the property: a rent roll, market leasing assumptions (renewal against new tenant), expenses line by line, recoveries (NNN, modified gross, gross, with an optional cap) and property taxes reassessed on your price, in five sub-tabs with a Summary against the seller's NOI. Pipeline has a Details link on each deal for the property's description, which the Underwriter reads. Sample data version 22. No database change. | Live |
| **1.2.4** | **The detailed Underwriter, part 2 (capital, debt, exit), and Setup as its own page.** Detailed gets Capital (projects by year, paid by the loan or by equity, and a reserve), Debt (floating or fixed, interest-only then amortization, an origination fee, the loan sized to the smallest of three tests) and Exit (the sale on next year's NOI or the final year's, and two break-evens). One table of **Returns by exit cap rate** (4.0% to 7.0%, the base case highlighted) replaces the grid of growth against exit cap. At closing a detailed deal's rent roll becomes the asset's Rent Roll. **Setup** is a page with three sections; **Firm data and people** (Database and people, Download backup, Restore from backup, Sample data) is for administrators only; the ⋯ button is gone; Sign out has its own button; "owner" reads Administrator. Sample data version 23. No database change. | Live |
| **1.2.5** | **Loans, and the Closing Calendar's own events** (from your six answers and the mockup you approved on 11/30: "yes to all"). On each loan: recourse (non-recourse, partial, full), who gives the bad boy guarantee (GP entity, GP Principal or both, by name), the completion, payment and environmental guarantees, the guarantor's net worth and liquidity covenants, and crossed loans. Read from the term sheet or loan agreement with the document's words, or typed by hand. Shown on the Debt tab, Portfolio Debt (with the tightest covenant), a sale (a Crossed flag) and the risk report. The Closing Calendar is the last tab of Acquisitions, has Add event (an event must belong to a purchase or a sale) and a Done tick shared with Home. Sample data version 24. No database change. | Live |
| **1.2.6** | **IC memos made by the app.** Four memos, each with its name as the heading: Preliminary and Final, for an acquisition and for a disposition, with the same sections and every section that is not finalized called out. Built from the Underwriter, the Pipeline deal and the Offers tab; the wording is drafted by the app and edited by you; PDF and Word; issuing freezes a memo and the committee's decision is recorded. **Loan quotes** on a purchase, each run through the Underwriter, with a suggestion. **Key terms to call out** of each offer letter, on the Offers tab and in the sale memo; the sample offer letters state them. A **SIC code** beside each tenant in the Underwriter. **Closing Calendar** in Dispositions as well as Acquisitions. **How this works** on nine more tabs. The sample underwritings' exit cap is 5.00%. Sample data version 25. No database change. | Live |
| **1.2.7** | **A sold asset is locked; Active Leasing across the portfolios; IC memos with the documents.** A sold asset is locked from its closing date: read everything, change nothing; an administrator unlocks for 24 hours with a reason, kept in the asset's lock history; a partial sale locks the units sold; the same rule in the database (one script for you to run). Active Leasing opens on every unit able to lease now, longest vacant first, with All in the asset list; sold assets are last in the list, under Sold. IC memos have their own tab in Acquisitions and in Dispositions and are listed in the Library and both document tabs (§7.78 to §7.80) | Live |
| **1.2.8** | **Sign in with Google or Apple** (you, 12/1; mockup `signin_128_*`, "yes to all four"). Two buttons on the sign-in form, above email and password, which stay. The same email opens the same account. An email no administrator has added opens no firm's data and is told who to ask. A note for Apple's Hide My Email. The Database panel lists the ways you sign in (§7.81). No database change; no change to the sample data | Live |
| **1.2.9** | **Reports.** One Reports screen with no inner tabs: choose Performance Report (the quarterly report, renamed), Risk Report or Custom Report, then the portfolio or one asset, and the quarter. A Performance Report has four parts, any of the added three of which can be left out: Performance, Operations, Debt and risk, Activity. The new Custom Report: a row per asset, a total and one chart; PDF and Excel; saved to run again; each run filed. Issued reports and filed runs are listed in the Document Library. No "Create an account" link on the sign-in form (§7.82). No database change. Sample data version 27 | Live |
| **1.2.10** | **Chat, and all reports internal only.** The box at the top of every tab opens Chat: questions about your portfolios answered from your firm's data and its uploaded documents, limited to what the asker can see; each figure names its screen, a document answer gives its page and a quote; no web search, no connectors, nothing changed; drafts with Copy; past chats private to each person; a monthly limit; who may use it, the model and the month's cost on Setup (§7.83). Needs a one-time setup: script 17, the Chat function and an Anthropic key in Supabase (§12.2). Also: no letter in the Performance Report, no internal warning box on the Risk Report (you, 12/1). The last planned release of v1.2 | Live |
| **1.2.11** | **Value by method (your yes, and "yes to all 8" on the mockup, 12/1).** On the Valuation screen, a value worked out by the app by a method you choose for each asset, beside the value the asset carries: discounted cash flow (the Cash Flow tab's own cash flows), initial yield (on the plan's NOI and on actual NOI), term and reversion, hardcore. Your rates, starting from the last appraisal and the business plan; all four side by side with the working, a range if the rates move, a Worked value column, Excel, a PDF page and Chat. An addition: the rent roll, the appraisals and the valuation rules are untouched, and nothing moves unless you press Use for Q1 or Q3. Also: the internal notes off GP Economics, Operator Economics and Total Economics. No database change. The last feature release of v1.2; the end-to-end review of v1.2 follows, with its fixes as 1.2.12 onward | Live |
| **1.2.12** | **Odds on the Return Stress Testing tab (your "yes to all" on the mockup, 12/1).** Each factor shows the odds of a move that large or larger in a year, with your word for it (Plausible up to 1 standard deviation, Unlikely up to 2, Highly unlikely beyond). The whole stress gets two answers: a return this bad or worse by any mix of moves (the simulation, which now runs by itself), and these moves all together. Also: the vacancy stress now reaches the return of an asset with a rent roll (it did nothing before), and the section has a How this works link. No database change | Live |
| **1.2.13** | **History for stress testing (your "yes to 1-6" on the mockup, 12/1).** Public history ships with the app: overnight interest rates from the New York Fed, measured at 150 bp for a typical year (the default was 120). Rates refresh by themselves each quarter. Construction cost (6.5%, was 8), operating costs (1.9%, was 5) and rent growth (4.0 points, was 2) are measured from the Bureau of Labor Statistics' indexes. Every standard deviation comes from a ladder (your submarket, its metro, a national public series, a default) blended by years of data. A card on Market Data shows what is loaded, and one Excel file gives every figure as received with the working as live formulas. | Live (12/1, PR #157) |
| **1.2.14** | **Market data from a data service, and Market Data in the Library (your "yes to 1-5, and yes to 6" on the mockup, 12/1).** Market Data moves from Acquisitions to the Library. Green Street's files are uploaded there as they come: the app says what each holds, pairs your submarkets with its markets, and keeps the matched markets' figures with your firm only. Its cap rate and rent growth history becomes a rung of the Return Stress Testing ladder; vacancy is worked out from supply and demand; forecasts are kept apart. Sales comps, rent comps and grades are held. Another service gets a reader when a firm supplies a real export. | In review |
| **1.2.15** | **Two discounted cash flows on Value by method (you, 12/1: "Clearly label that DCF (10yr) and the existing one DCF (Remaining Hold)").** The existing method is relabelled DCF (Remaining Hold). A second, DCF (10yr), discounts ten years from the valuation date whatever the business plan's sale date, as an appraiser's would, with the projection carried past the plan's sale. A choice per asset beside the others, never a replacement. | Built, waiting behind 1.2.14 |
| **1.2.16** | **A new logo, the subtitle and one header on every report (you, 12/1).** Logo B of the 12/1 sketches (the letter B, its two openings drawn as roll-up doors) in the top bar, on the browser tab and on the sign-in screen, with "CRE Intelligence and Analysis" under the Baywise name. The same logo in the header of every IC memo and report Baywise makes, with the date the document was created and its version. A picture of the header first, which also settles what "version" means on each kind of document | Built, waiting behind 1.2.15 |
| **1.2.17** | **Comps, grades and local cap rates from the data service (bundled 12/1 when you asked whether these could go together).** The sales comps you uploaded appear in Comps for pricing a deal, and the rent comps (effective rent, term, tenant improvements, free rent) beside Active Leasing and the rent roll (you, 12/1: "should also help with leasing comps"). Market and submarket grades, and cap rates by submarket and zip code, shown beside each asset; the service's forecasts beside your own rent growth and exit cap assumptions. | Built, waiting behind 1.2.16 |
| **1.2.18** | **Back-test, replays and value at sale.** Beside the bell-curve odds, the odds counted from history; how the bell curve has held up; one tap sets the factors to a real year (the named years and the last five, rolling). The sale share in bold, a Value at sale section in the Risk Report by portfolio with two lines you can change, where the profit comes from, the "internal" notes removed, and the new titles and §1. | Built, in review |
| **1.2.19** | **Risk-adjusted return for each asset (you, 12/1).** A card on Return Stress Testing: expected IRR, spread, Sharpe and Sortino ratios, the chance of missing the target or losing money, and the worst 5% of outcomes. Asset level only. | Built, in review |
| **1.2.20** | **The data service, finished.** Every market kept (one database script, once), matching a market at any time, removing a service's data; a pipeline deal's submarket and zip code with the market view on the Underwriter; the exit cap rate flag; the sold-asset lock for valuations, files and lease documents; the source on every borrowed figure. Also Reset all on Return Stress Testing, a Loan setup card on the Debt tab, and the Asset Watch List ahead of Upcoming Events on Home. The last release before the end-to-end review. | Live 12/1 |
| **1.2.21** | **Loan setup (you, 12/1: "There needs to be easier way to setup a loan"; "I like your suggestion. go with it").** On the Debt tab and the Underwriter: read the terms from a term sheet or loan agreement there, or enter them in one form; and a refinance recorded as a new loan from a date, the old loan kept in the history with its payoff and net proceeds. Documents are read in the app (your "a"). | Live 12/1 |
| **1.2.22** | **Screens that flow, and Reset view (you, 12/1).** Portfolio Return's Returns tab as returns only, with setup on Capital and the warnings as one line that opens; the Refinance planner under the Portfolio Debt summary, with planned refinances listed; the live rates first on an asset's Debt tab; **Reset view** on every page; a clear upload button in Loan setup; the headline "CRE Intelligence and Analytics"; and a fix so the sample data service steps aside for a real one. | Live 12/1 |
| **1.2.23** | **Start it where you work (you, 12/1).** A new offer starts on the Offers tab, on an active listing only: typed in, or read from the buyer's letter and saved only when you confirm. Assets for Sale shows the count and a link. Chat first on every tab. Finance in two groups, Profitability and Treasury (a placeholder). Upcoming Events at executive level. The library's Filed from column. One page template for new screens. The IC memo page with its to-do list on top. GitHub's tests in four parts. | Live 12/1 |
| **1.2.24** | **A sign-in screen in front of the app (you, 12/1: "if anyone on the internet pulls up the site what will they see? The entire app? Should we layer a login screen in front of it?").** A visitor who is not signed in sees the sign-in screen and nothing of the app; an account in no firm sees No access yet. No public demo for now ("choice - not yet"). The stronger lock at the host, which also keeps the site's files from being downloaded, is decided in the plan recast of 12/2. | Live 12/1 |
| **1.2.25** | **Design step 1, first half: easier to read, a menu you can follow (you, 12/1).** Darker and larger small text; one heading scale; the menu in three levels; titles that match their tabs; a grey look for buttons that cannot be pressed; blue for buttons that were green; plain words. With the end-to-end review of v1.2 (`docs/review-1.2`) and one database script from it. | Live 12/1 |
| **1.2.26** | **Design step 1, second half (you, 12/1).** One upload button everywhere ("Upload" and what it takes), one toggle, and the colour clean-up (blue only for what you can press and where you are; red and green only for losses, gains and status; no purple or indigo decoration). | Live 12/1 |
| **1.2.27** | **Design step 2, first part: the Rent Roll as cards on a phone (you, 12/2: "I confirm all of your suggestions.").** A card per unit with the unit, tenant, status, SF, rent / SF, lease end and annual rent; Cards / Table for the full grid; summary tiles two across. A computer keeps the grid. | Live 12/2 |
| **1.2.28** | **Design step 2, second part: the Leasing pages as cards on a phone (you, 12/2: "Published. Proceed").** Tenant Credit, Available Units and the Leasing Pipeline as a card per row with Cards / Table; a lease abstract's rent schedule and critical dates as cards. A computer keeps the tables. | Live 12/2 |
| **1.2.29** | **Design step 2, third part: the money pages as cards on a phone (you, 12/2: "Merge and continue").** Portfolio Debt's loans, recourse and SNDAs; Distribution Analysis's assets; the capital activity. One Cards / Table switch a page; Portfolio Debt's tiles two across. A computer keeps the tables. | Live 12/2 |
| **1.2.30** | **Design step 2, fourth part: Valuation, Disposition Candidates, Track Record and GP Partners as cards on a phone (you, 12/2: "Proceed").** Each with Cards / Table; a computer keeps the tables. | Live 12/2 |
| **1.2.31** | **Design step 2, last part: the remaining lists as cards on a phone (you, 12/3: "Published. Proceed").** Thirteen more lists, every column on the card; a test that opens every tab on a phone. Step 2 is finished. | Live 12/3 |
| **1.2.32** | **Design step 3, first part: Debt opens on the answer (you, 12/3: "Ok to build as recommended").** The loan and whether it passes, four figures, Loan setup, then the rest folded with a one-line summary on each fold. | Live 12/3 |
| **1.2.33** | **Design step 3, second part: Valuation opens on the answer (you, 12/3: "Ok to merge then proceed as planned").** The portfolio's value, its change against cost and the appraisals' status; four figures; the appraisal schedule as a fold that opens when there is something to do. | Live 12/3 |
| **1.2.34** | **Design step 3, third part: Distribution Analysis opens on the answer (you, 12/3: "Ok to merge then proceed").** The distributable cash and its split; four figures; the proposal box; then the cash boxes in two folds, the asset one open while a balance is projected. | Live 12/3 |
| **1.2.35** | **Design step 3, fourth part: Return Stress Testing opens on the answer (you, 12/3: "published", after "ok to merge then proceed").** The IRR under the stress with its change and odds; four figures; the replay and the factors; then three folds for the odds, the risk-adjusted return and the portfolio. | Live 12/3 |
| **1.2.36** | **Design step 3, fifth part: the Underwriter opens on the answer (you, 12/3: "published").** The IRR with the multiple, the profit and what needs a look; four figures; the inputs in four folds; returns by exit cap in view; three detail folds. | Live 12/3, PR #180 |
| **1.2.37** | **Design step 3, sixth part: Leases and the Document Library open on the answer (you, 12/3: "do it!").** Leases: the count, the abstracts and the dates coming up, four figures, Add a lease in a fold. Document Library: the count and where, what awaits review, the counts to press, upload and filters in folds. | Live 12/3, PR #181 |
| **1.2.38** | **Design step 3, seventh part: Market Data and Operator Economics open on the answer (you, 12/3: "Ok to build as recommended").** Market Data: the submarkets held, the latest quarter and the assets tagged; the quarterly table in a fold. Operator Economics: the fee revenue, its yield and what is outsourced; the four fees that make it up. | Live 12/3, PR #182 |
| **1.3.1** | **Setup: people, roles and workflows (your "yes to all your 7 questions", 12/3).** Setup in tabs; four roles (Developer, Admin, User, Read Only) with one table of what each can do; People; only an Admin sets up a new portfolio; workflows you can edit (Acquisitions, Dispositions, Leasing), with approvals by named people, on a purchase and on a sale, and on Home. | Built 12/3, PR #188 |
| **1.3.1.1** | **Layout fixes from a phone-width walk through (your "you can also merge the small findings patch 1.3.1.1 when ready", 12/3).** Acquisition Documents' filters fit a phone; Disposition Documents as cards; headings that wrap on five pages; Asset Return's second asset list removed; a GP partner agreement named in Documents; an Upload button at the top of Documents; Active Leasing's Total row labelled; one button style on cards. No database change. | Built 12/3 |
| **1.3.1.2** | **Uploaded files backed up (your "Go with option 2", then "do it in supabase", 12/3).** A function in your Supabase project copies each uploaded file to a private backup folder every night; add-only. **Download all files** in Setup → Firm gives an Admin a zip to keep outside Supabase. Setup → Firm shows the count and Back up now; Home warns an Admin when the copy is late or failed, or the download is over a month old. One script and one function to set up (§12.10). | Built 12/3 |
| **1.3.2** | **Navigation (your "yes to all your recomendations" and "yes to all of your questios", 12/3).** One menu on the left, behind ☰ on a phone; a view-only home page for each of the seven functions, with What do you want to work on, Actions needed and the function's summaries; a blue way back on every page; Home's Actions needed grouped by asset; Upcoming events opens on Next month; your firm's name, the saved time and Sign out in the top bar, the version in Home's footer; Choose a portfolio, then an asset, by one rule; How this works on every page; Current Leases; New Loan Setup; a consistency walk of every page in the tests. No database change. | Built 12/3 |
| **1.2.41** | **Leases and rent rolls read in the app (your "yes to all your recomendations", 12/3).** Read this lease on a lease card; a PDF rent roll with its changes ticked; viewers see the AI functions greyed and cannot use them; Upcoming Events' choices under its header; Return Stress Testing next to Portfolio Return. | Live 12/3, PR #185 |
| **1.2.40** | **Comparable sales in the disposition IC memo (you, 12/3: "please add them").** A Market and comps section in a sale's memo: this sale against your firm's comparable sales, per SF and cap rate. | Live 12/3, PR #184 |
| **1.2.39** | **Design step 3, the last part, and your notes of 12/3.** One asset picker (All assets in the list at the top; no second switch); start buttons on seven empty pages; the SNDA list as cards on a phone; the labels Ask Baywise and Portfolio Picker; Home names All portfolios; valuation starts on DCF (10yr); the market check's source; the mix at the bottom of Portfolio Summary; Portfolio Return leaves out pipeline deals. | Live 12/3, PR #183 |
| **Design step 3, the rest** | **The answer first,** in the order you confirmed: Return Stress Testing; the Underwriter; Leases and the Document Library; Market Data and Operator Economics. With one asset picker and a start button on every empty page. | Planned |
| **After the design steps** | **Upload where you work, the other documents (you, 12/1: "The documents should be uploaded in functional tab they are related to. It should be upload doc - read doc and nourish baywise - store the doc in the library.").** Loan documents (1.2.21) and offer letters (1.2.23) are read on their own pages. The rest follow: a lease on Leases, a rent roll on Rent Roll, an appraisal on Valuation, a closing statement, a rate cap confirmation, an insurance certificate, a portfolio agreement, an offering memo and a letter of intent to buy, each read where it is uploaded, used after you confirm, and filed in the library by itself. | Planned |
| **Outside services and subscriptions** (number to be set) | **You, 12/1: "Let's note all the connectors, services, and other plugins we're using that will need a subscription to handle volume ... we'll deal with third party subscriptions in a later release."** The list is in the plan. | Planned |
| **1.2** | **Features, no workflow (rescoped by you, 11/30).** Built in this order, each part releasable on its own. (1) The design release, with a mockup first. (2) IC Memos tabs in Acquisitions and Dispositions (showing and filing memos; approving a memo waits for 1.3), a closing calendar for each deal in process (milestones to review with you first), a home page section of acquisitions and dispositions in process, and locking a sold asset from further editing. (3) Two quarterly reports (Quarterly Asset Performance, Quarterly Portfolio Performance) and the custom investor reports. (4) Chat, last: it needs a server piece to hold the Claude key, since no key can sit in the browser or the repository. What moved here from the old 1.3: Chat and custom reports (rescoped 11/27: a read-only Chat section for plain-English answers, analytics and reports, using Claude; uploaded Excel / PowerPoint / PDF report templates, standard recurring and bespoke, filed by function; work done for a bespoke report applies to that report only, lasting rules only for standard reports; five actions: new bespoke report, new standard report, edit a standard template, run a standard report, save a bespoke report as standard; where the chat box lives is decided at scoping). Custom investor reports: a report builder for bespoke and ad hoc investor performance inquiries (choose the fund, assets, period and measures; PDF and Excel), marked unofficial, with internal reports alongside. The quarterly reports' "Shareable" versions were removed in patch 1.1.8. Not official client documents: LP capital account statements, ILPA reports, quarterly statements, notices and annual financial reports come from the fund administrator (user, 11/25) | Next |
| **1.3** | **All workflow (rescoped by you, 11/30).** Approvals, reminders and gating (phase V); the Acquisitions and Dispositions workflows you set out; your Leasing workflow of 11/28 (Unit Lease Up, your 15 steps and the added steps you accepted); five Property Management workflows (Tenant Onboarding, Tenant Offboarding, Rent collection and delinquency, Tenant requests needing consent, Repairs and maintenance; steps to be defined at scoping); approval of an unbudgeted capital project; approving an IC memo; and the user access rule (who may do what, including who may change a tenant's delinquency status and notes). **Open decision, to settle at scoping before anything is designed (yours, 11/30): will all workflow be done within Baywise, or through workflow software such as Asana?** Within Baywise: approvals, reminders and gating are screens and rules in the app. Through workflow software: Baywise hands tasks and approvals to that tool and reads their status back, which needs a connection to it (a server piece and the tool's access key), and the workflows are set up there. A mix is possible: gating inside Baywise, task assignment and reminders outside | Planned |
| **1.4** | *Moved to 2.0 (you, 12/1: "Let's move v1.4 to a future release in v2.0 as I won't have Yardi access setup this week"; the demo firm too: "Move it to v2.0").* Demo firm (sample data kept apart from the real firm); Yardi API connection (automatic pull) | Moved to 2.0 |
| **1.5** | Construction Management: capital project budgets, costs to date and changes; schedules and milestones; contractor bids and contracts; draw requests and lien waivers; the status of each project underway. Imported from Yardi Construction Manager or entered and updated by hand. A new **Construction Management** button in Functions opens on a list of every project underway, tied to its asset and unit (building on the construction jobs and invoices the app tracks today) | Planned (added 11/25) |
| **1.6** | Treasury Management (fund and asset bank accounts): cash position, unrestricted vs. restricted; bank concentration (flag above 25% at one bank); cash above FDIC limits (per entity, per bank); the interest rate cash earns and its cash drag against the fund's target and actual IRR; accounts a loan requires at the lender; **Lender Cash Sweep** (accounts swept after a covenant failure, and how much); a quarterly forecast for a rolling year against minimum cash of one quarter of planned expenses. Imports from manual entry, CSV, BAI2, CAMT.053 / MT940 and Yardi, built so treasury systems such as Kyriba can connect later. New **Treasury**, **Bank Accounts** and **Cash Forecast** tabs at the front of **Finance**; Distribution Analysis reads its balances from Treasury; the Dashboard alerts on Lender Cash Sweeps | Planned (added 11/25) |
| **1.x** | **Side letters and REIT tests, the last release of v1** (you, 12/1: "We then can add 1.x as the last release of v1.0"; first listed 11/27; release number set at scoping): side letter terms and obligations by investor; REIT income and asset tests where a fund uses that structure. **Placeholder for a later patch:** how side letters change the waterfall and fees, including most-favoured-nation (MFN) clauses that pass one investor's terms to others | Planned, to scope |
| **2.0** | **Access control and client onboarding** (ideas for scoping, user 11/27; nothing coded; you, 12/1: "We will need to scope and define new client setup and onboarding in a future release, at which time we can decide how to make the app multi company capable." Also here since 12/1, from 1.4: the demo firm and the Yardi API connection): once Baywise serves more than one firm, tools to set up a new client firm and load its existing data (guided imports, name and account matching, a tie-out report before go-live); sign-in through SSO (Microsoft, Google, Okta or another method the firm chooses) and roles for what each person may see and do (by fund, function or asset). First, because every later step depends on who may see what | Idea, to scope |
| **2.1** | **Data sources**: fund administrator integration (import the quarterly NAV package, capital accounts and capital activity and tie them out against Baywise: NAV, called capital, distributions, fees, accrued promote; each fund marked self-administered or administered) and further back-end sources, one adapter each. Candidates by kind (user, 11/27; which come first is decided at scoping): **property accounting and management** Yardi (1.4), MRI, RealPage, Entrata, AppFolio, Sage 300 Construction and Real Estate; **valuation and cash flow** Argus Enterprise; **general ledger and finance** PeopleSoft, Microsoft Dynamics 365, NetSuite, SAP, Oracle, Workday; **treasury and banking** Kyriba (first source for 1.6 Treasury, user 11/27); **direct bank connections** for a sponsor with no treasury platform (user, 11/27): balances and transactions straight from the banks, through a bank data aggregator (for example Plaid or Finicity), the banks' own corporate APIs, or scheduled bank files (BAI2, CAMT.053); read-only, never payments; **investment management and investor relations (read-only; scoped at version 2, user 11/27)** Juniper Square, DealCloud, Dynamo, Salesforce, Allvue, Investran; **lease administration** VTS, Visual Lease, CoStar Real Estate Manager; **debt** Chatham (hedging and debt valuation), loan servicer reports; **construction** Procore; **market data** CoStar, MSCI Real Capital Analytics, Green Street, Moody's CRE; **budgeting** Anaplan, Adaptive; **document repositories** (link to and import documents: SharePoint / OneDrive, Box, Dropbox, Google Drive, Egnyte, deal data rooms; user 11/27: uploads are by hand until then) | Idea, to scope |
| **2.2** | **Saved results and outside analytics**: Baywise saves its calculated results (IRR, NAV, waterfalls) to the database so Power BI, Tableau and similar tools read the same figures the screens show, never their own math | Idea, to scope |
| **2.3** | **Baywise on the firm's own data warehouse** (was 3.0): where a firm has one, Baywise reads from it instead of keeping its own copies; firms without one keep using the Baywise database | Idea, to scope |
| **3.0** | **More asset types** (user, 11/27; future scoping): industrial, single family, multi-family, retail and office. The type is chosen at asset setup and the asset's characteristics, rent roll, underwriting inputs, comps and reports differ by type | Idea, to scope |

**How releases work:**
- **One live version.** The site runs one release at a time.
- **Releases are frozen and kept.** Each release is tagged in GitHub (`v1.0.0`, …) with a GitHub Release and its notes. To revert, that release is redeployed from its tag; nothing is lost.
- **New versions are built separately.** Each is built and tested on its own branch while the live site stays on the current release. When you approve it, it goes live in one step, and the version number in the app changes.
- **Bug fixes ship as patch releases.** Fixes to the live release ship as 1.0.1, 1.0.2, … without waiting for the next version, and are carried into the version in progress.
- **Database changes stay compatible.** A change a new version needs is made so the previous release still works with it, so a revert never breaks the data. As always, you run any database script yourself.

### What's in 1.3.2

Navigation. Nothing to run in Supabase.

- **One menu:** Home and the seven functions in one list on the left; behind ☰ on a phone, with the saved time and Sign out at its top. « hides it on a computer.
- **A home page for each function:** view only, all portfolios. What do you want to work on, Actions needed, and the function's summaries.
- **A way back:** a blue button on every page, to the function's home page.
- **Home:** Actions needed grouped by asset, past due first; Upcoming events opens on Next month.
- **Top bar:** your firm's name; the saved time and Sign out beside Setup; the version number at the foot of Home.
- **Choose a portfolio, then an asset:** one rule on every Asset Management, Property Management and Portfolio Management page. The app never picks an asset for you.
- **How this works:** under the heading of every page.
- **Names:** Leases is Current Leases; the loan form on Debt is New Loan Setup.
- **Sign-in note:** Google sign-in was fixed on the night of 12/3 in your Google and Supabase settings (not by this release). Sign in with Apple is not set up yet; its button returns an error until it is (§7.81).

### What's in 1.3.1.2

Your uploaded files are backed up. Setup steps: §12.10 (one script, `supabase/release_1_3_1_2.sql`; one function, `backup-files`).

- **Why:** Supabase backs up your firm's data daily, but not the uploaded files themselves.
- **Nightly copy:** every document, lease, photo and floor plan is copied to a private backup folder in your Supabase project, every night at about 2:30 am Pacific.
- **Add-only:** a file deleted in Baywise stays in the copy. Nobody signed in to the app can change or delete the copy.
- **Download all files:** a zip of every uploaded file, for an Admin, to keep outside Supabase. Once a month is enough.
- **Setup → Firm:** how many files are copied and when, **Back up now**, and when the files were last downloaded.
- **Home:** an Admin is warned when the nightly copy is late or failed, or when the download is over a month old.

### What's in 1.3.1.1

Small layout fixes from a phone-width walk through the app. Nothing to run in Supabase.

- **Acquisition Documents:** the filter boxes fit a phone.
- **Disposition Documents:** the list is cards on a phone.
- **Track Record, Offers, Assets for Sale, Portfolio Summary, Distribution Analysis:** headings and their buttons wrap.
- **Asset Return:** one asset picker, the one at the top of the page.
- **Documents:** a GP partner agreement is named as one and opens GP Partners; the status badge has its own line on a card; an Upload button at the top.
- **Active Leasing:** the Total row is labelled on a phone.
- **Cards:** one button style on every card.

### What's in 1.3.1

Setup: people, roles and workflows. One script to run in Supabase: `supabase/release_1_3_1.sql`.

- **Setup has tabs:** Setup, People, Roles, Workflows, Chat and Firm.
- **Four roles:** Developer, Admin (was Administrator), User (was Editor) and Read Only (was Viewer). Nobody's access changes. Roles shows one table of what each can do.
- **People:** an Admin adds a person, changes a role or removes someone. The last Admin cannot be removed.
- **A new portfolio** can be set up only by an Admin. For others the button is grey and names your Admins.
- **Workflows:** the step lists your firm follows, for Acquisitions, Dispositions and Leasing, each editable, plus your own. Approvals name the people who approve, all or any one.
- **On the deal:** a purchase in the Pipeline and a sale in Assets for Sale show the step you are on. Approvals show on the IC memo. What waits on you shows on Home.
- **Sample data** is for Developers only. After you run the script, that is you.
- The sample purchases and sales each carry a workflow, loaded by itself.

### What's in 1.2.41

Leases and rent rolls read inside Baywise. One script to run in Supabase: `supabase/release_1_2_41.sql`. The Chat function is already updated.

- **Read this lease.** On a lease card, Baywise reads the lease and its amendments together and shows what it found, with the words and page behind the main terms. Nothing is saved until you press Save abstract. The copy-and-paste way is still there, folded away.
- **A PDF rent roll.** Upload rent roll takes a PDF: it is filed, read and compared with the rent roll you hold, and you tick the units to change. Excel and CSV work as before.
- **Viewers can see the AI functions but not use them.** Ask Baywise and the Read buttons are greyed for read only access, with the reason. The database script makes it a hard rule.
- **Home:** Upcoming Events has its choices under the header (Next 3 months, A year out, Past 12 months), like Actions Needed.
- **Return Stress Testing** is the new name of Stress Testing, now right after Portfolio Return.
- Readings count under your firm's Chat spending limit.

### What's in 1.2.40

Comparable sales in the disposition IC memo. Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.39.

- **Market and comps in a sale's IC memo** (Preliminary and Final), after "Returns: sell now or hold".
- **This sale is the first row,** then your firm's comparable sales near the asset (the newest six), each with its date, price, price per SF and cap rate.
- **The wording compares them:** this sale's price per SF and cap rate against the comps' average and range.
- **No comps on file?** The section says so, points to the Comps tab, and shows as not finalized.

### What's in 1.2.39

The last part of design step 3, with your notes of 12/3. Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.38.

- **One asset picker.** On Leases, Tenant Credit, the Property Management pages, third-party research and Sell/Hold Analysis, **All assets** is the first choice of the asset list at the top. The second switch under each title is gone, and a line says what the page is showing.
- **Empty pages say how to start:** a plain line and start buttons on Pipeline, Comps, third-party research, Active Leasing, the Document Library, Leases and Market Data.
- **The SNDA list is a card per lease on a phone.**
- **Ask Baywise** labels the chat box; **Portfolio Picker** labels the portfolio list, on a phone too. Home says "All portfolios" when that is chosen.
- **Valuation starts on DCF (10yr)** where no method was chosen. A method you chose stays.
- **The Valuation market check names its source** and date.
- **Portfolio Summary:** the office and industrial mix is at the bottom.
- **Portfolio Return** no longer lists pipeline deals as "not in any portfolio".
- **Distribution Analysis:** the quarterly table has a title, "Distributions by quarter".

### What's in 1.2.38

The seventh part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.37.

- **Market Data opens on the answer:** how many submarkets your firm holds, the latest quarter of statistics, and how many assets are tagged to a submarket.
- **The quarter-by-quarter table is a fold.** Its line gives the number of quarters and their span. The five figures and their trend lines stay in view.
- **Operator Economics opens on the answer:** the fee revenue over the life of the portfolios, its Revenue Yield, and what is outsourced.
- **Four figures under it:** asset management, property management, construction management, and acquisition and disposition fees. They are the fee table's totals.
- **GP Economics is unchanged:** it already opens on its totals.

### What's in 1.2.37

The sixth part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.36.

- **Leases opens on the answer:** how many leases, how many are abstracted, and whether a critical date is past or within 90 days.
- **Four figures under it:** abstracted, dates within 90 days, dates past, risk flags.
- **Add a lease is a fold,** open when the asset has no lease yet.
- **The Document Library opens on the answer:** how many documents, where they are filed, and what awaits review.
- **The counts you can press** sit right under it; **Upload document** and **Filter and group** are folds. The filter fold's line says how many are shown and how many filters are on.

### What's in 1.2.36

The fifth part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.35.

- **The Underwriter opens on the answer:** the deal's IRR over its hold, the multiple and the profit on the equity, and whether anything needs a look.
- **Four figures under it:** equity multiple, profit, going-in cap and year 1 DSCR.
- **The inputs are in four folds** (Acquisition, Operations & exit, Loan, Rate cap), each with its main figures on one line. They start open on a deal with no price yet.
- **Returns by exit cap rate** stays in view; its Base case row is the answer.
- **Three folds at the bottom:** Loan and equity figures, Equity cash flows and SOFR forward curve.
- **The term sheet upload and the market** moved under the answer.

### What's in 1.2.35

The fourth part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.34.

- **Return Stress Testing opens on the answer:** the asset's IRR under the stress, the plan's IRR and the change, and the odds of a return that bad.
- **Four figures under it:** equity multiple, cash on cash in year 1, DSCR and the portfolio IRR.
- **Replay a real year and the risk factors** come next, as before.
- **Three folds at the bottom:** How unusual is this stress?, Risk-adjusted return and Portfolio impact, each with its main figures on one line.

### What's in 1.2.34

The third part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.33.

- **Distribution Analysis opens on the answer:** the distributable cash for the quarter, how the proposed amount splits, and whether the cash balances are entered or projected.
- **Four figures under it:** from the assets, fund cash available, sub line repayment, yield to LPs.
- **Propose a distribution** comes next, then the history and proposals.
- **The cash boxes are in two folds:** Asset cash and reserves (open while a balance is projected) and Fund cash and sub line.
- **On a phone** the distribution history is cards.

### What's in 1.2.33

The second part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.32.

- **Valuation opens on the answer:** the portfolio's value at the quarter shown, its change against cost, the number of assets, and whether the appraisals are up to date.
- **Four figures under it:** cost, loans, equity NAV and appraisals done.
- **The appraisal schedule is a fold** with its counts on one line; it opens by itself when an appraisal is overdue or due.
- **The assets** follow, as before. The figures at the top are the sums of those rows.

### What's in 1.2.32

The first part of design step 3 (the answer first). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.31.

- **Debt opens on the answer:** the loan, its share of the price, the test that sized it, and whether the tests pass.
- **Four figures under it:** DSCR, LTV, debt yield and rate.
- **Loan setup** comes next, as before.
- **The rest is folded:** Loan figures, Sizing tests, Rate protection and TI reserve, each with a one-line summary. Nothing was removed.
- **On a phone** the loan under Loan setup is a card.

### What's in 1.2.31

The last part of design step 2 (phone tables). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.30.

- **Thirteen more lists are cards on a phone:** Acquisition Documents, legal entities, investment limits, third-party reports, Sell/Hold options, TI spend and jobs, capital projects, tenant insurance, Rent Delinquency by portfolio, underwriting against actual, critical dates and the Change log.
- **Every column is on the card** for these, so there is no Cards / Table switch.
- **A test opens every tab on a phone** and fails on an empty card, a figure past its card or a page wider than the screen. It found and fixed four tight cards from earlier parts.
- **Tables by year or quarter stay tables.**
- **A computer** is unchanged.

### What's in 1.2.30

The fourth part of design step 2 (phone tables). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.29.

- **Valuation on a phone:** a card per asset; its button opens the asset's valuations under the card.
- **Disposition Candidates:** a card per asset, every column on it.
- **Track Record:** a card per closed sale.
- **GP Partners:** a card per partner, and the total as its own card.
- **Cards / Table** above each list brings back the full table; a computer is unchanged.

### What's in 1.2.29

The third part of design step 2 (phone tables). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.28.

- **Portfolio Debt on a phone:** a card per loan, and the recourse and SNDA lists as cards, with one Cards / Table switch for the page; summary tiles two across.
- **Distribution Analysis:** a card per asset, with cash, reserves and committed amounts still typed in on the card.
- **Portfolio Return, Capital:** a card per capital entry.
- **A computer** shows the tables as before.

### What's in 1.2.28

The second part of design step 2 (phone tables). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.27.

- **Tenant Credit on a phone is a card per tenant:** status, credit record, score, annual rent, lease end, review due.
- **Active Leasing:** Available Units is a card per vacant unit; the Leasing Pipeline is a card per prospect, still typed in on the card.
- **Leases:** an abstract's rent schedule and critical dates are cards.
- **Cards / Table** above each list brings back the full table.
- **A computer** shows the tables as before.

### What's in 1.2.27

The first part of design step 2 (phone tables). Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.26.

- **The Rent Roll on a phone is a card per unit:** the unit, the tenant, Occupied or Vacant, SF, rent / SF, lease end, annual rent, and Lease details at the foot.
- **Cards / Table** above the list brings back the full grid with every column.
- **Every box on a card can still be typed in;** the cards and the grid are one table.
- **Summary tiles two across** on a phone.
- **A computer** shows the grid as before.

### What's in 1.2.26

The second half of design step 1. Nothing to run in Supabase and nothing to update in its functions. Built on top of 1.2.25.

- **One upload button:** the same look everywhere, saying "Upload" and what it takes (29 controls).
- **One toggle:** every row of choices looks the same; the one that is on is outlined in blue (21 toggles).
- **Colour with one meaning:** blue only for what you can press and where you are; notes and totals in dark text; no purple, indigo or sky decoration.
- **One number format** for large percentages on Operator Economics and Total Economics.

### What's in 1.2.25

From the end-to-end review of v1.2 and your "Yes on the 3 step process." **One database script to run, once: `supabase/release_1_2_25.sql`.** Nothing to update in Supabase's functions. Built on top of 1.2.24.

- **Text you can read:** the palest greys are darker on every page, and small text is 13 point, not 12.
- **One heading scale** on every page: title, card heading, smaller heading.
- **The menu in three levels:** areas bold, groups in small capitals on a grey band, tabs indented, the current tab with a blue bar.
- **Titles match their tabs:** Asset Return, Return Sensitivity, Cash Flow; on Debt the page's name is the title.
- **Buttons:** one that cannot be pressed is grey; buttons that were green are blue.
- **Plain words** on empty pages, and Market Data named where it is (Library).
- **The end-to-end review of v1.2** is in `docs/review-1.2`.
- **Database:** the script stops an account that is in no firm from making a firm of its own. Your firm's data was never reachable that way.
- **A setting for you to switch on in Supabase:** leaked password protection (Authentication).

### What's in 1.2.24

**No database script to run and nothing to update in Supabase.** Built on top of 1.2.23.

- **A sign-in screen in front of the app.** Not signed in: the logo, the name and the sign-in form, and nothing else. No tab, no figure, no sample portfolio.
- **No access yet:** an account that is in no firm is told who to ask, and can sign in with a different account.
- **Signed in and in a firm:** the app, as before.
- **Not yet locked at the host:** the manual, the sample PDFs and the program's code are still plain files someone could download. None holds your firm's data. The stronger lock is for the plan recast.
- **A fix:** the "N more columns" hint on a phone comes back after Reset view.

### What's in 1.2.23

From the pictures of 12/1 (`docs/mockups/start_1223_*`, `docs/mockups/template_*`), your "yes to 1-7" and "yes to all". **No database script to run. One function to update in your Supabase project (Claude does it with your OK).** Built on top of 1.2.22.

- **Offers:** + New offer at the top and + Add offer on each listing. Pick an active listing, then upload the buyer's letter or type the offer in.
- **A letter is read for you:** each term with the letter's words and page, and the net proceeds. Nothing is saved until you press Add offer. The letter is filed in the library by itself.
- **Active listings only:** New offer never starts a sale.
- **Assets for Sale:** the count of offers and the best net proceeds, with a link to the offers.
- **Chat first** on every tab, above the portfolio bar.
- **Finance:** two groups, Profitability (the four tabs) and Treasury (a placeholder).
- **Upcoming Events:** executive-level dates only. A lease expiration shows when the lease is 10% or more of its portfolio's rent.
- **Document Library:** the last column is Filed from, and opens that page.
- **IC memo page:** what there is to do on top (enter loan quotes, sections to finish, the decision, Issue), the memo below. It opens straight on the memo.
- **Buttons say what you do:** Upload offer letter, Upload loan document.
- **One page template** for new screens, and the colour rule: blue for what you can press and where you are.
- **GitHub's tests** in four parts side by side.

### What's in 1.2.22

From the picture of 12/1 (`docs/mockups/returns_1222_*`) and your "yes to all your questions". **No database script to run and nothing to update in Supabase.** Built on top of 1.2.21.

- **Portfolio Return, Returns:** returns only, top to bottom: headline figures, returns by asset, where the return comes from, the comparison with underwriting.
- **Setup on Capital:** the portfolio's terms, New Portfolio Setup, Add to Fund and removing an asset are on the Capital inner tab.
- **No more yellow box:** the warnings are one line, "N things to look at", that opens.
- **Portfolio Debt:** the Refinance planner sits right under the summary. A refinance planned on an asset shows there, with a button to that asset's Loan setup.
- **Debt (an asset):** the live rates first, then the asset's heading, then Loan setup.
- **Reset view** on every page: back to the page's starting view. No data changes, and it asks about unsaved work first.
- **Loan setup:** the upload is a button that says "Upload the PDF to read".
- **The headline** under Baywise: CRE Intelligence and Analytics.
- **A fix:** the made-up sample data service steps aside for a real service's file even when it was loaded before 1.2.20.

### What's in 1.2.21

From the picture of 12/1 (`docs/mockups/loansetup_1221_*`), your "all confirmed" and "a". **No database script to run. One function to update in your Supabase project (Claude does it with your OK).** Built on top of 1.2.20.

- **Loan setup on the Debt tab** is the one place a loan is set up: from a document, typed, or a refinance. It shows the loan history.
- **From a term sheet or loan agreement, read in the app:** upload the PDF on the Debt tab. Each term is shown beside what the asset holds, with the words and page it was read from. Nothing changes until you tick and confirm. The file goes into the Document Library by itself.
- **Reading uses Chat's service:** for the people Chat is turned on for, counted under the Chat spending limit. Without it you can still type the terms.
- **Type the terms in one form.** The loan fields have moved out of the asset's general inputs, which now point to Loan setup.
- **A refinance is a new loan from a date.** The first loan is kept and paid off; the form shows the payoff, prepayment cost, closing costs and net proceeds, and the IRR with and without it, before you save.
- **Planned or closed:** a planned refinance can be changed or removed; a closed one is the record, opened only with "Correct it".
- **Everything follows the loan in force:** Cash Flow, returns, Portfolio Debt, covenant tests, the Risk Report, the Performance Report and Home.
- **On the Underwriter,** a lender's term sheet is read into the Underwriter's own loan fields.
- **One loan at a time.** A second loan alongside (mezzanine) is left for later.
- **Sample data** loads by itself (version 32): a planned refinance on Lakeshore Service Center, worked out from the asset.
- **Recorded for 1.2.22:** upload every kind of document on the tab it belongs to, with the library as the place it is kept (your note of 12/1).
- Tests: 61 new Node checks and 35 in the browser (a reading stood in for; the function before it is updated; a person without Chat; the Underwriter; a phone).

### What's in 1.2.20

From the picture of 12/1 (`docs/mockups/dataservice_1220_*`), your "yes to all your questions" and "ok. then keep all markets". **One database script to run, once: `supabase/release_1_2_20.sql`.** Built on top of 1.2.19. The last release before the end-to-end review.

- **An upload keeps every market** of the service's files, so a new market needs no second upload.
- **One script, once:** it adds one table for the files. It serves every later upload, every data service and every firm. Until you run it the app works as before and Market Data says what is needed.
- **Match a submarket at any time** on Market Data: its figures come in from the files held.
- **Remove a service's data** with one button (owners): every file, figure and match of that service. Your own history and comps are not touched.
- **A pipeline deal has a submarket and a zip code,** on the Underwriter and in the pipeline upload.
- **A new submarket picks up its market:** the service's market is suggested by name and used only after you say yes. The Market view then shows on the Underwriter.
- **An exit cap rate below the market's is flagged** on Asset Summary, on Valuation and in a new section of the Risk Report: amber below the market, red more than 0.50 points below. You can change the 0.50.
- **A sold asset's valuations, files and lease documents are locked,** like its model since 1.2.7, with the same unlock for a correction.
- **Every borrowed figure shows its source:** the service and the date of its file, on screens, in the Risk Report and in the exports.
- **The made-up sample service gives way to a real one.** When you bring in a real service's file, the sample service the app loaded by itself is taken out first, with its figures and its matches, and it does not come back. Found on your own upload of 12/1: five submarkets had stayed matched to the sample's made-up markets.
- **Reset all** on Return Stress Testing, beside Reset: the factors, the standard deviations you typed, and the risk-free rate and target.
- **Loan setup,** a card near the top of the Debt tab: the asset's loan in one line, a button to its terms, and a button to upload a term sheet or loan agreement. A fuller loan setup, with a refinance as a new loan, is planned as 1.2.21.
- **Home:** the Asset Watch List now sits ahead of Upcoming Events.
- **Sample data** loads by itself (version 31): zip codes on the sample pipeline deals, and the made-up data service kept whole with three extra markets, once the script has been run.
- **Licensed data stays with your firm,** as before. The tests, sample data and pictures use made-up figures.
- Tests: 64 new Node checks and 20 in the browser (the script run and not run, the Underwriter, a phone).

### What's in 1.2.19

From the picture of 12/1 (`docs/mockups/riskadj_*`, picture A) and your "Yes on 1-6", for each asset only. **No database script to run.** Built on top of 1.2.18.

- **Risk-adjusted return, a new card on Return Stress Testing** for the asset chosen.
- **Expected IRR and the spread of outcomes,** from the 2,000 simulated outcomes the tab already draws.
- **Sharpe ratio:** the return over the risk-free rate, per point of risk.
- **Sortino ratio:** the same, counting only the shortfall below the target. It is the fairer one for property.
- **The downside:** the chance of missing the target, the chance of losing money, and the IRR in the worst 5% of outcomes, with a small chart.
- **The card describes the asset as planned:** it does not move when you move a stress factor.
- **The risk-free rate** starts at the forward curve's average over the hold (1-month Term SOFR). **The app holds no Treasury yield,** so the picture's "10-year Treasury" is a box you type in.
- **The target** starts at the business plan's IRR target; where the plan has none, the plan's own IRR is used and the card says so.
- **What you type is not saved:** it is for that visit.
- **Asset level only,** as you asked: no portfolio table and no information ratio.
- **No new sample data** was needed.
- **Renumbered:** this took 1.2.19 because it was built first. The data service work that was planned as 1.2.19 is now 1.2.20, the last release before the end-to-end review.
- Tests: 24 new Node checks, including the tie-outs to the simulation, and 11 in the browser (a desk and a phone).

### What's in 1.2.18

From the picture of 12/1 (`docs/mockups/backtest_1218_*`) and your "yes to all six", with the replay years as you changed them. **No database script to run.** Built on top of 1.2.17.

- **History odds on Return Stress Testing:** under each factor you move, a second line counted from history ("4 of 101 yearly changes since 2001"), beside the bell curve's odds. It shows once a factor has 15 years of history.
- **Has the bell curve held up?** A table of how often moves beyond 1 and 2 standard deviations really came, beside what the bell curve expects.
- **Replay a real year:** one tap sets every factor to what happened. The buttons are 2005, 2008, 2009 and 2020, and the five years before this one, which roll forward each January. "Other" has every year with history.
- **A "How this works" line** on the replay card says why those years were chosen.
- **A replay says what it is missing:** a factor with no history for that year is left at 0 and named.
- **"% of the value is the sale" is in bold** in both DCF workings on Valuation.
- **Value at sale, a new section of the Risk Report:** every asset by portfolio, with the share of its DCF (10yr) value that is the sale. An asset is marked at 75% or more. A portfolio's value-weighted figure is in red at 85% or more.
- **You can change both lines** in the section's heading. They are saved with the portfolio's other risk thresholds, and every portfolio is tested on them. (The picture said "your firm's settings"; they sit with the portfolio the report is open on.)
- **Where the profit comes from,** on Valuation and Asset Summary: income after loan payments, the sale above what was paid, and the loan paid down. The three add to the asset's total profit.
- **The "internal" notes are gone** from every report, export and title, the risk report's watermark included. Four other uses of the word stay: a valuation's source, an internal limit, the internal spreadsheet, and "licensed data" on benchmarking.
- **Titles:** the README, this manual and the browser tab read "CRE Intelligence and Analysis", and §1 "What the app is" is rewritten.
- **On the sample assets** the sale share runs from about 56% to 62%, so nothing is marked until a line is lowered.
- **No new sample data** was needed: the public history already ships with the app.
- Tests: 43 new Node checks, including the tie-outs, and 28 in the browser (a desk and a phone).

### What's in 1.2.17

From the picture of 12/1 (`docs/mockups/comps_1217_*`) and your "yes to all 6". **No database script to run.** Built on top of 1.2.16.

- **Sales comps from your data service** on the Comps tab, for the asset's market: the count, the median price per square foot beside this deal's, the median cap rate. Narrow by submarket, size or the last 24 months.
- **One tap copies a sale** into the deal's own comps, marked with where it came from.
- **Rent comps** on Active Leasing: effective rent, term, tenant improvement work and free rent, beside your own assumptions.
- **One line on the Rent Roll:** your market rent against the service's median effective rent.
- **Market view on Asset Summary,** a box per asset: market and submarket grades; cap rates for the market, submarket and zip code beside your exit cap rate; the service's forecast beside your plan's rent growth.
- **No second matching step:** each asset's submarket is found from its zip code.
- **Read-only:** nothing here changes an assumption, a value or a return. Forecasts are shown beside your figures and never used.
- **Licensed data stays with your firm,** as in 1.2.14. The tests and sample data use made-up figures.
- **Not in this release:** the market view on the Underwriter, because a pipeline deal has no submarket of its own yet.
- **Sample data** loads by itself (version 30): made-up sales, leases, grades and local cap rates for the nine sample markets.
- Tests: 67 new Node checks and 15 in the browser (a desk, a phone, a read-only person).

### What's in 1.2.16

From your words of 12/1 and the sketch you chose ("go with B"). **No database script to run.** Built on top of 1.2.15.

- **A new logo:** the letter B, with its two openings drawn as roll-up bay doors. In the top bar, on the browser tab and as a phone's home-screen icon.
- **A subtitle under the name:** CRE Intelligence and Analysis.
- **One header on every PDF,** the IC memos and all the reports: the logo and name in the top right corner of every page.
- **The date created** is in that header.
- **The version** is in that header where the document has one: an IC memo's stage and version, "Issued, version N" or "Draft" on the Performance and Risk Reports, a business plan's revision, a saved scenario's version, a Custom Report's run. A one-off export shows the date only.
- **Nothing new is counted or saved:** each version is the one the document already had.
- **Fixed before release:** with the subtitle, the top bar could wrap onto a second row on a 1440-pixel screen just after a save. The spacing beside the logo is tighter and the bar is one row again.
- Tests: 70 new Node checks; each of the 23 PDF makers is checked for the header.

### What's in 1.2.15

From the picture of 12/1 (`docs/mockups/dcf_1215_*`), your six answers on it, and your words that day: "Clearly label that DCF (10yr) and the existing one DCF (Remaining Hold)". **No database script to run.** Built on top of 1.2.14.

- **Two discounted cash flows on Value by method,** each named.
- **DCF (Remaining Hold)** is the method you had, renamed. Its figures have not changed, and an asset that uses it keeps using it.
- **DCF (10yr)** is new, at the top of the list: ten years of cash flow from the date valued, then a sale at the end of year 10. It is how most buyers value a value-add asset, because it looks through the uneven years while the asset is repositioned. It is not a plan to hold for ten years.
- **Every asset shows all five figures,** and no asset's chosen method or worked value has changed.
- **The same cash flows:** the years the business plan holds are the Cash Flow tab's own, to the cent. The years past the plan's sale date carry the same underwriting on, and the working shades them.
- **Less rides on one sale price:** on the sample assets the sale is about 56 to 62% of the 10-year value, against about 85% over the remaining hold.
- **Rates:** one discount rate for both. The sale at year 10 has its own cap rate, which starts at the plan's exit cap rate.
- **A plan that has ended** still gets a 10-year value.
- **Where it shows:** the Valuation screen, its Excel file and its PDF, each with a column for both.
- **Nothing moves by itself:** as before, a worked value reaches the value carried only when you press Use for a Q1 or Q3.
- Tests: 89 new Node checks, including the tie-out to the Cash Flow tab, and 14 in the browser (a desk, a phone, a read-only person).

### What's in 1.2.14

From the mockup of 12/1 ("yes to 1-5, and yes to 6") and what you added that day: every Green Street file uploads at Market Data, and Market Data moves to the Library. **No database script to run.** Built on top of 1.2.13.

- **Market Data is now in the Library,** after Documents and Reports. It left Acquisitions because Return Stress Testing, Valuation, the business plan and Dispositions all draw on it.
- **Upload from a data service,** a new card on Market Data. Choose Green Street's files as they came, several at once. The app says what each holds before anything is kept.
- **Your markets are paired with theirs,** suggested by name. You confirm, and it is remembered. Figures are kept for matched markets only.
- **Cap rates and rent growth are measured for each asset's own market,** from the service's history, in the Return Stress Testing odds. The service is a rung of the ladder, after your own history and before the national series.
- **Vacancy is worked out** from supply growth less demand growth, since Green Street's files have no vacancy series. The table says so.
- **Forecasts are kept apart** and never used to measure history.
- **Read the rent growth figure with care:** market rents move far more from year to year than the rents in your leases. You can type your own.
- **The large forecast file opens** (one sheet of about 100 MB): it is read a row at a time, and only its baseline scenario.
- **Held for the releases that follow:** sales comps, rent comps, grades, and cap rates by submarket and zip code, for your matched markets.
- **Licensed data stays with your firm.** It is saved in your firm's data only. It is not in the app, not in the repository, and no other firm sees it. The tests use made-up figures.
- **Source data:** the one Excel file now carries the service's figures for your matched markets, with the working as live formulas.
- **Sample data** loads by itself (version 29): a made-up data service matched to the nine sample submarkets.
- **Fixed on a phone:** on the Return Stress Testing table the standard deviation figures sat just past the right edge in 1.2.13 and needed a swipe. They are on the screen again.
- Tests: 44 new Node checks and 23 in the browser; all 101 Node suites and all 73 browser suites were run.

### What's in 1.2.13

From the mockup of 12/1 ("yes to 1-6"; the source data kept simple, as you asked). **No database script to run.** Built on top of 1.2.12. First of three parts; uploads from each paid data service and the back-test follow.

- **History for stress testing,** a new card at the bottom of Market Data: the public history that ships with Baywise, your own history from your uploads, and the source data.
- **Interest rates are now measured.** The New York Fed's overnight rates since 2000 give a typical one-year move of 150 bp; the default was 120. So a rise of 150 bp reads as about 1 year in 6, where it read as 1 in 9.
- **Rates refresh by themselves** once a quarter has finished and someone who can edit opens Market Data. What comes in is kept with your firm's data and never replaces a figure already held.
- **A ladder for every standard deviation:** the asset's submarket, then its metro, then a national public series, then a default, blended by years of data (each year of history takes a tenth of the weight). The Return Stress Testing table says where each figure comes from. A figure you type still wins.
- **Source data, kept simple:** one snapshot, and one Excel file with every figure as received, its source and date, and the working down to each standard deviation as live formulas.
- **Three more factors are measured,** from the Bureau of Labor Statistics' indexes: construction cost 6.5% for a typical year (the default was 8), operating costs 1.9% (was 5) and, below your own history, rent growth 4.0 points (was 2).
- **Read the cost figures with care:** they are how much national prices move, and one building or one project can overrun by more. You can type your own figure; yours wins.
- **Your BLS key:** you registered for it on 12/1 and stored it yourself in the cloud environment's settings. It is used only when the snapshot is built; it is not in the app or the repository.
- **These are real public figures,** not sample data and not your firm's.
- Tests: 53 new Node checks and 28 in the browser, including the tie-outs (every formula in the Excel file worked again from the figures as received; the same standard deviation in the file and on the Return Stress Testing tab).

### What's in 1.2.12

From the mockup of 12/1 ("yes to all of your recomendations"). **No database script to run.** Built on top of 1.2.11.

- **Odds on every stress factor.** Under each factor you move: its standard deviations, the odds of a move that large or larger in one year ("about 1 year in 44"), and the word for it.
- **Your three bands:** Plausible up to 1 standard deviation, Unlikely over 1 and up to 2, Highly unlikely over 2.
- **Two answers for the whole stress.** "A return this bad or worse, by any mix of moves" is the headline; "these moves all together" sits beside it. They differ, often by a lot: the exact stress can be rare while its damage is not.
- **The simulation runs by itself** a moment after you move a factor, and its result is never shown for a stress it was not run for.
- **A plain caution on the screen:** the odds assume a bell curve and are only as good as the standard deviations behind them.
- **How this works:** the "How unusual is this stress?" section has its own link, with the rules in seven lines.
- **Fixed, at your decision:** on an asset with a rent roll, the vacancy slider did nothing to the return. It now takes its points as extra vacancy on gross rent each year, which is what its label says. The Risk Report's "Vacancy +10 pts" and "All four together" stresses use the same rule, so new Risk Reports show a vacancy effect where they showed none. Issued reports are not changed.
- **Fixed before release:** a Market Data history that barely moves gave a standard deviation of almost nothing, so on the sample assets any change in vacancy or rent growth read as "Highly unlikely". Such a history is now set aside and the default is used; the table says so.
- **Reset:** one button at the top of the factors puts every factor back to 0 for the asset. It replaces the small Reset beside the asset picker, which showed only after a factor had been moved.
- **On a phone** the Return Stress Testing heading no longer pushes the page sideways once a factor is moved.
- **For Claude's sessions, at your request:** read-only look-ups of named public data sites no longer ask for approval each time (`.claude/settings.json`).
- Tests: 42 new Node checks and 21 in the browser.

### What's in 1.2.11

From the mockup of 12/1 ("Yes to all 8 questions") and what you said that day. **No database script to run.** Built on top of 1.2.10.

- **Value by method, on the Valuation screen.** Under the asset list, a new card works out a value for each asset by a method you choose, and shows it beside the value the asset carries.
- **Four methods, side by side.** Discounted cash flow; initial yield (direct cap); term and reversion; hardcore (layer). You pick the asset's method; the other three stay visible for comparison, each with its $ per SF and its difference from the value carried.
- **No new projection.** Discounted cash flow uses the Cash Flow tab's own cash flows before debt. Initial yield uses one year of NOI, and shows two values: on the plan's NOI and on actual NOI. Term and reversion and hardcore read the rent roll lease by lease, with the asset's market rent.
- **Your rates, kept per asset.** Each starts from the asset's last appraisal's cap rate or its business plan's exit cap rate; the discount rate starts at the exit cap rate plus the plan's rent growth. A link puts them back.
- **The working, one tap away,** and a table of how far the value moves if the rates move.
- **An addition, not a change.** Nothing is written to the rent roll or the business plan. An appraisal is never changed. The value carried, NAV and returns are exactly as they were unless you press **Use for Q1** or **Use for Q3** on an asset; that enters the worked value as the quarter's internal value, records the method, the rates and who chose it, and can be taken off again. Q2 and Q4 stay the independent appraisal.
- **Where else it shows:** a Worked value column in the asset list, an Excel export, a page in the valuation PDF, and Chat. The quarterly reports keep showing the value carried.
- **Internal notes removed** from GP Economics, Operator Economics and Total Economics (their PDF and Excel exports keep the small "INTERNAL" mark).
- **Sample data** loads by itself (version 28): one of each method on the sample assets.
- **Chat's setup was finished on 12/1:** the database script (you), the Chat function (Claude, at your request), the key and the $20 limit (you). With 1.2.10 live you turned Chat on, and it answered its first question that evening.
- Tests: 156 new Node checks and 26 in the browser, including the tie-outs (the discounted cash flows are the Cash Flow tab's; every worked value is the same on the screen, in Excel, in the PDF's table and in Chat; nothing moves until Use is pressed).

### What's in 1.2.10

From the mockup of 12/1 ("yes to all") and what you decided that day. **One database script for you to run, a function to add and a key to enter, all in Supabase (manual §12.2, step 3); Claude walks you through it.** Everything else works before that is done; the Chat box shows once it is. Sample data version stays 27.

- **Chat.** The box at the top of every tab opens Chat over the screen you are on.
- **It answers from your firm's data in Baywise and its uploaded documents,** limited to what the person asking can see. No web search. No outside connectors. It cannot change anything.
- **Every figure names its screen,** as a link. General knowledge is tagged as such. If Baywise does not hold something, Chat says so.
- **Documents:** Chat can read a PDF from the Document Library and quote it, with the document's name and page.
- **Drafts** (IC memo wording, a summary of the quarter) are shown in full with Copy.
- **Past chats** are kept until you delete them, and are private to each person.
- **Who can use it:** only people an administrator adds on Setup → Chat. That card also shows the month's cost against the monthly limit, and the model (Claude Sonnet to start).
- **At the monthly limit** ($20 to start) Chat stops until next month and says so.
- **How it is built:** the Anthropic key lives only in your Supabase project, in a small function that checks who is asking, sets what Claude may do, and records what each question used. The app itself never calls Anthropic.
- **All reports are internal only (you, 12/1):**
  - The Performance Report has no letter: portfolio and asset, on screen, in the PDF and in Excel.
  - The red "Internal, not for distribution" box is gone from the Risk Report, and the matching amber line from the Performance Report. PDFs and Excel files keep their small "INTERNAL" marking.
- **Told to you, different from the mockup:**
  - The key is in Supabase, not Vercel.
  - A draft has Copy only. "Put it in the letter" went with the letter; "Put it in the memo" comes in a later release.
  - Filling uploaded Excel and PowerPoint templates is not part of Chat; it becomes its own release.
  - Reading a long document costs more than first estimated: about 20 to 27 cents for a 30-page lease on first read.

### What's in 1.2.9

From the mockup of 12/1 and what you decided after it. No database change. Sample data version 27 (it loads by itself).

- **One Reports screen, no inner tabs.** Choose the report (Performance Report, Risk Report, Custom Report), the portfolio or one asset, and the quarter.
- **New names.** The quarterly report is the **Performance Report**. The **Risk Report** keeps its name. Neither says "(internal)".
- **Four parts in a Performance Report,** for a portfolio and for one asset: Performance, Operations, Debt and risk, Activity.
  - **Operations:** leases starting in the quarter, units able to lease, prospects, rent past due, capital projects. One asset also gets its rent roll at the quarter end.
  - **Debt and risk:** loans and maturities and the watch list. One asset gets its loan's recourse and its tenants to watch.
  - **Activity:** purchases and sales closed or in process, IC memos, and the Closing Calendar's next 90 days.
- **Leave a part out** with a tick. It leaves the screen, the PDF and the Excel file.
- **The Performance Report and the Risk Report point to each other.** The short view of debt and risk is in the first, the detail in the second.
- **Custom Report:** pick the assets, the period and the measures. One row per asset, a total row, one chart. PDF and Excel. Save it to run again; file a run to keep the figures as they stand.
- **In the Document Library:** every issued report and every filed custom run, with Open.
- **Reports already issued are untouched.** They print as they did.
- **Sign-in form:** "Create an account" is gone (new sign-ups are off, so it could not work). It says to ask your firm's administrator.
- **Sample data:** two saved Custom Reports and one filed run on Model Fund I.
- **Told to you, different from the mockup:**
  - The Risk Report's stress test is its fixed set of shocks. The Return Stress Testing tab does not save cases, so there are no "saved stress cases" to report.
  - Two measures on the mockup are not in the Custom Report: leasing spreads and cash flow. No screen holds a single figure for either today, and a report may not work one out by itself.
- **The roadmap (you, 12/1):** the demo firm and the Yardi connection (1.4) move to 2.0; side letters and REIT tests become the last release of v1; locking a sold asset's valuation marks, files and lease documents waits for 1.3. Next: Chat (1.2.10), the last release of v1.2, then the end-to-end review.

### What's in 1.2.8

From your request of 12/1 and the mockup you approved that day ("yes to all four"). No database change. No change to the sample data.

- **Continue with Google** and **Continue with Apple** on the sign-in form, above the email and password boxes. Email and password stay as they are.
- **The same email opens the same account.** Someone with a password account who uses Google or Apple lands in it, with the same firm and the same rights.
- **It never opens a firm's data by itself.** An email no administrator has added is told who to ask, and can sign in with a different account.
- **No new accounts by signing in.** New sign-ups are off in your Supabase project, so a Google or Apple email with no Baywise account is sent back with a plain message.
- **Apple's Hide My Email:** the app says when it was used and asks the person to choose Share My Email.
- **How you sign in:** the Database panel lists email and password, Google and Apple, each On or Not used yet.
- **Checked by tests with Google and Apple stood in for.** A real sign-in on the live site is yours to try after the release: sign out, then Continue with Google, and Continue with Apple, with the email you sign in with today.
- **The order of the rest of v1.2 (you, 12/1):** reports are now 1.2.9 and Chat 1.2.10.

### What's in 1.2.7

From the mockup of 12/1 and your answers that day. One database script for you to run (`supabase/release_1_2_7.sql`); the app works before it is run, and the lock holds in the app either way. Sample data version 26 (it loads by itself).

- **A sold asset is locked.** From its closing date, by itself. You can read every screen, report and export; nothing can be changed. A bar on each of its tabs says when it was sold, to whom and for how much.
- **Unlocking.** An administrator can unlock a sold asset for 24 hours for a correction, with a reason. It locks again by itself, or sooner with Lock now. The asset's lock history keeps every unlock and lock, with who and why.
- **A partial sale** locks only the units sold. The rest of the asset stays open.
- **The asset list** shows sold assets last, under Sold, with a lock.
- **In the database too.** One script holds the same rule in the database for whole-asset sales, and writes a line in the change log when a change is turned away.
- **Active Leasing** opens on every unit able to lease now across the portfolios, longest vacant first. The asset list has an All choice. A unit with a signed lease that has not started is left out and counted in a note.
- **IC memos in each area.** Acquisitions and Dispositions each have an IC Memos tab: every memo of that kind, and a way to open or start a deal's memos. The Document Library, Acquisition Documents and Disposition Documents also list them; Open goes to the memo on its deal.
- **Sample data:** the sold sample asset carries a lock history (unlocked once for a correction, locked again).
- **The chat box** reads "What can I help you with today?" (Chat itself comes in a later release; 1.2.10 as numbered on 12/1).

### What's in 1.2.6

IC memos made by the app, from the mockup you marked up on 11/30 and the points you added that day; with the smaller things you asked for alongside. No database change. Sample data version 25 (it loads by itself).

- **Four IC memos,** each with its name as the heading at the top: Preliminary Acquisition, Final Acquisition, Preliminary Disposition and Final Disposition.
- **Where:** **IC memo** on a Pipeline deal, and on a sale in Assets for Sale.
- **The same sections in the Preliminary and the Final.** Every section that is **not finalized** is listed in a box at the top and marked on its own heading, with the reason.
- **The acquisition memo:** the recommendation and the ask, key terms, current owner, property, pictures, map, a diagram of all the units, the tenant roster with SIC codes, the rent roll in place and planned, market and comps, the capital plan, underwriting and returns with the exit cap table, expected cash flows, debt, risks and mitigants, and portfolio impact.
- **Loan quotes** on a purchase: add each lender's quote; each is run through the Underwriter. The Preliminary Acquisition memo lists them and suggests which to pursue (the highest IRR, preferring a non-recourse loan within a point of the best).
- **The disposition memo:** the offer and its key terms, every offer side by side, the property, what we did, this sale against the underwriting, the loan payoff, and the proceeds split between investors and the GP.
- **Every figure is the app's own.** The wording is drafted by the app from those figures and is yours to edit. (Claude will be able to draft it once Chat is in the app.)
- **PDF and an editable Word file.**
- **Issue** a memo and it is frozen as it read that day. Record the committee's decision on it; an approved Final memo fills the IC approval date on the Closing Calendar.
- **Key terms to call out** of each offer letter, with the letter's own words: on the Offers tab and in the sale memo. The three sample offer letters now state them.
- **SIC code** beside each tenant on the Underwriter's rent roll.
- **Closing Calendar** is now the last tab of Dispositions as well as Acquisitions: one calendar, opening on purchases in one and on sales in the other, with All one tap away.
- **How this works** on nine more tabs: Underwriter, Portfolio Impact, Distribution Analysis, Return Stress Testing, Sell/Hold Analysis and the four Finance tabs.
- **Sample data:** the sample underwritings' exit cap is 5.00% (it was 4.00%); three sample loan quotes and draft memos to try.
- **Not in this release:** a printed map image (needs a paid Google key), and wording drafted by Claude (comes with Chat).
- **Next:** locking a sold asset, reports and Chat.

### What's in 1.2.5

Loans, from your six answers and the mockup you approved on 11/30 ("yes to all"), and the Closing Calendar changes you asked for that day. No database change. Sample data version 24 (it loads by itself).

- **Debt tab: Recourse and guarantees.** Non-recourse (with the bad boy carve-outs), partial recourse (a percent of the loan or a dollar amount) or full recourse, and what the guarantor answers for.
- **The bad boy guarantee:** given by the GP entity, the GP Principal or both, each by name.
- **Other guarantees:** completion, payment / carry and environmental indemnity, each yes or no with who gives it.
- **Guarantor covenants:** minimum net worth and minimum liquidity (held for reference; no reminder yet).
- **Crossed loans:** the other loans of the same portfolio it is crossed with (cross-default, cross-collateral or both). Stated on one loan, it shows on both.
- **From the document, or by hand.** Claude reads each term from the term sheet or loan agreement and shows the document's own words; with no document you type them. Each line says From the loan agreement or Entered by hand.
- **Portfolio Debt:** a card with every loan's recourse and guarantees, the recourse total, the tightest net worth and liquidity covenant, and the crossed loans.
- **A sale** of an asset whose loan is crossed is flagged: it needs the lender's release.
- **The risk report** has two new lines: recourse to the guarantor, and crossed loans.
- **The sample loan agreements** (Airport Flex Park, Route 9 Small Bay) now state these terms, and all nine sample loans have them.
- **Closing Calendar** is the last tab of Acquisitions.
- **Add event** on the calendar: a name, a date and the purchase or sale it belongs to (required). It shows with that deal's dates everywhere.
- **Done** on each date: a date that has passed is past due only while it is still open. The tick and Home's Completed are the same record.
- **Next:** IC memos created by the app, locking a sold asset, reports and Chat.

### What's in 1.2.4

The detailed Underwriter, part 2, from the mockup you approved on 11/30 (pictures E, F and G), and what you asked for that day about the exit cap table, the ⋯ button and Setup. No database change. Sample data version 23 (it loads by itself).

- **Detailed has three more sub-tabs: Capital, Debt and Exit.**
- **Capital:** each project with its year, its budget and who pays (the loan or equity), and a capital reserve per square foot. Loan-funded projects are held back in the loan and drawn through their year.
- **Debt:** a floating or a fixed rate; years of interest-only, then the amortization; an origination fee; and the loan sized to the smallest of loan to value, a minimum debt service coverage and a minimum debt yield, with the test that sets the loan marked.
- **Exit:** the exit cap on the NOI of the year after the sale (or the final year, your choice), the sale price, break-even occupancy, and the exit cap at which the IRR is your target.
- **Returns by exit cap rate:** one row for each cap rate from 4.0% to 7.0% in steps of 0.5, with IRR, multiple, sale price and profit, and the deal's own exit cap highlighted as the Base case. It replaces the grid of NOI growth against exit cap, in Quick and Detailed.
- **At closing, the rent roll carries over.** A detailed deal's rent roll becomes the asset's Rent Roll, lease by lease. The asset's returns stay on the years it was underwritten on.
- **The asset model agrees:** the same loan, equity, debt service, sale price and IRR, and a Capital reserve line on Cash Flow and Asset Summary.
- **Setup is its own page,** with three sections: Assets and portfolios; Uploads and records; Firm data and people.
- **Firm data and people is for administrators only:** Database and people, Download backup, Restore from backup, and the sample data menu. Download backup used to be open to everyone signed in.
- **The ⋯ button is gone,** and **Sign out** has its own button (beside the saved time; in the menu on a phone).
- **"Owner" reads "Administrator"** on screen. Nothing in your firm's data changed.
- **Decided while building, for you to overrule:** equity for the whole capital plan is counted at closing; the loan holds back capital projects only (a leasing holdback comes with loans); the reserve is flat each year.
- **Next:** loans, IC memos, locking a sold asset, reports and Chat.

### What's in 1.2.3

The detailed Underwriter, part 1, from the mockup you approved on 11/30 ("mock up looks good") and your answers that day. No database change. Sample data version 22 (it loads by itself).

- **The Underwriter has two modes: Quick and Detailed.** Quick is the screen as it was. Detailed builds the NOI from the property instead of taking one typed number.
- **Summary:** the Year 1 NOI built up (base rent, free rent, recoveries, general vacancy, expenses, management fee), beside the seller's NOI, and every year of the hold.
- **Property:** total square feet, units, unit size, occupancy, average remaining lease term, the building and site, and what the price works out to (per square foot, as a cap rate on your NOI and on the seller's, per unit).
- **Rent roll:** each unit's tenant, square feet, rent, dates, bumps and lease type, and what expires in each year.
- **Leasing:** market rent and growth, general vacancy, renewal probability, and the renewal and new-tenant terms (downtime, free rent, tenant improvements, commission, term, bumps) with the blended column each expiring lease rolls on.
- **Expenses:** each expense with its growth and whether it is billed back; property taxes reassessed on your price from the year you choose; recoveries as NNN, modified gross or gross, with an optional cap.
- **The returns follow.** The cash flow, IRR and loan figures under the card use the built-up NOI of each year, and tenant improvements and commissions come out of cash flow in the year a lease starts. The asset's other tabs use the same years.
- **Pipeline: a Details link beside each deal's name** opens the property's description. It is typed once, there or in the Underwriter, and an imported list fills it from its columns.
- **Fixed on the way:** on a phone the Underwriter was wider than the screen once a pipeline deal was open (the row of curve buttons did not wrap).
- **Not yet (the next release):** capital projects and reserves, debt structure and sizing tests, the exit and sensitivities in the same detail; and the rent roll carrying over to the asset's Rent Roll tab at closing.
- **Next:** the detailed Underwriter part 2, then loans, IC memos, locking a sold asset, reports and Chat.

### What's in 1.2.2

The closing calendar, Home's deals in process and the Finance tabs, from the mockup you approved on 11/30 ("yes to all"), plus what you asked for that night. No database change. Sample data version 21 (it loads by itself).

- **Closing Calendar**, a new tab in Acquisitions right after Pipeline, for purchases (from LOI) and sales (from listing through closing). Month, List and By deal; a phone opens on List, a computer on Month. The day due diligence ends and the day the deposit goes hard are red.
- **Eleven new dates on a purchase:** LOI signed; title and survey objection deadline; environmental report, property condition report and appraisal due; estoppels due; loan application, commitment and rate lock; IC approval; insurance bound. They are typed in Pipeline, in the deal's Contract dates box.
- **Three new dates on a sale:** listed for sale, estoppels due, IC approval of the sale. A sale shows no loan dates (those are the buyer's).
- **Home: Deals in process,** under Actions Needed: each purchase and sale with its stage, price, next milestone and expected close.
- **The Chat box is at the top of every tab** (still a placeholder; Chat itself is the last part of 1.2).
- **Finance:** GP Economics · GP Partners · Operator Economics · Total Economics.
- **Operator Economics** (was Sponsor Economics) is fee revenue only. It opens on By portfolio: each fee in its own column, then Total fees, and a last row for all portfolios. The promote figures are gone from this tab; they are on Total Economics.
- **Total Economics** (was Firm Economics): the new name; nothing else changed.
- **"Operator" wherever the app said "sponsor".** The sample legal documents still say sponsor, as such documents do.
- **Offers: IRR and multiple if each offer closes,** worked out the way a closed sale is on Track Record, with a line under each asset's offers comparing the best one with the underwriting.
- **Offers: the buyer's offer document has its own column** (it was a small button under Notes). An upload button on sale documents that read "Upload Export PDF" since 1.2.0 reads "Upload PDF" again.
- **Sell/Hold:** the two forward IRR bar charts at the bottom were cut off; they show whole.
- **To know:** a milestone date that has passed shows on Home as past due until you set it to Completed, as Deposit due already did. With eleven more dates on a deal there are more of these.
- **Next:** 1.2.3 loans (recourse, the bad boy guarantor, crossed loans), then 1.2.4 IC memos created by the app, 1.2.5 locking a sold asset, 1.2.6 reports, 1.2.7 Chat.

### What's in 1.2.1

The second part of the design release: the phone pass, from pictures E and F of the mockup you approved on 11/30, plus four things you asked for that night. No calculation changes, no database change, no sample data change (sample data version stays 20).

- **Portfolio Return is in four sub-tabs:** NAV · Returns · Capital · Cash flows. On a phone the screen was about 9,400 pixels tall; NAV is now about 1,100. The "On this page" index is gone.
- **Asset Business Plan is in four sub-tabs:** Plan · Leasing · Capital · Photos and map.
- **Every screen fits a phone.** Seven did not: Portfolio Return, Distribution Analysis, Return Stress Testing, Benchmarking, Reports, Market Data and Property Condition. Measured at phone width on all 40 tabs and the eight sub-tabs.
- **A wide table says what is hidden:** "Swipe for 10 more columns →" under it (on a computer, "Scroll for…").
- **Lists are cards on a phone,** with a Cards | Table switch: Asset Summary, Pipeline, Offers and the Document Library. A Pipeline card has a **Move to [next stage]** button.
- **⚙ Setup** is a bigger, white, labelled button on a computer (you could not find the small gear).
- **Asset Return no longer shows Annual Distributions or Projected fee revenue** (your request; "that is covered elsewhere"). A portfolio's distributions by year are on Portfolio Return and Distribution Analysis, and fee revenue by year is on GP Economics. What is no longer shown anywhere: the LP / GP split by year for a single asset, and a single asset's fee present value with its Excel export.
- **Left as they were:** Assets for Sale and Tenant Credit, which are already a block per sale or per document and fit a phone.
- **Planned that night, not built** (all recorded in the plan):
  - **The rest of v1.2 in six releases:** 1.2.2 the closing calendar, Home's deals in process and the Finance tabs; 1.2.3 loans; 1.2.4 IC memos created by the app; 1.2.5 locking a sold asset; 1.2.6 reports; 1.2.7 Chat. (You placed loans at 1.2.3 on 11/30.)
  - **The closing calendar's milestones,** which you chose: LOI signed; title and survey objection deadline; third-party reports due; estoppels due; loan application, commitment and rate lock; IC approval date; insurance bound; with the dates the app already holds.
  - **IC memos:** the app creates them; the numbers come from the underwriting; you type the investment thesis, market story and risks (Chat can draft those later); stages Preliminary, Final, Approved, locked once approved; one for every sale too.
  - **Finance tabs:** GP Economics · GP Partners · Operator Economics · Total Economics. Operator Economics (today's Operator Economics) shows fee revenue only: each fee, then the total, by portfolio and across all portfolios, with the promote number removed. Total Economics (today's Total Economics) shows fees and promote together.
  - **Loans:** on every loan, whether it is recourse or non-recourse (the bad boy carve-out is taken as standard), read from the loan documents; who gives the bad boy guarantee (the GP or the GP principal personally); and loans crossed across several assets of one portfolio.

### What's in 1.2.0

The first part of the design release, built from the mockup you marked up on 11/30 (`docs/mockups/design_12_*`). It changes how the app looks and how you move around it. No calculation changes, no database change, no sample data change (sample data version stays 20).

- **One dark bar at the top of every screen**, with the areas in it. The page now starts right under it: on a phone Home's title used to start 665 pixels down and now starts about 300 down; other screens started up to 2,274 down.
- **The areas follow the life of an asset:** Home · Acquisitions · Asset Management · Property Management · Portfolio Management · Dispositions · Finance · Library. Asset Management's 11 tabs are in three groups (Overview, Leasing, Financials). Market Data moved into Acquisitions beside Comps, and the Research area is gone. Setup & Maintenance is a gear at the right of the bar (at the bottom of the phone menu).
- **On a phone** the bar shows Baywise and ☰. The menu opens full height, each area opens to its tabs, and it closes when you pick one.
- **Home reads "Executive Dashboard"** under its title, and has a greyed-out **Chat** placeholder under the bar (both your changes of 11/30). The five firm figures are cards on Home and no longer sit at the top of every screen. Actions Needed is two short lists, Past due and Due now.
- **"Choose a portfolio."** With All portfolios chosen, the nine screens that show one portfolio ask which one and show no figures, in a firm with more than one portfolio (your decision of 11/28).
- **Dollar amounts have commas as you type** (7,200,000). "7.2M", "450k" and "$7,200,000" are all read.
- **New asset starts empty.** No made-up $9,000,000, 60,000 SF, unit count or closing costs; results read "—" until you enter them.
- **The user manual opens inside the app**, by section, with a search box. It used to open a file on GitHub.
- **Unsaved changes show in the bar**, with Save changes, so they are always in view and never cover a button. The box that asks before you leave reads Save and leave · Leave without saving · Stay on this screen.
- **One look:** nothing smaller than 12-point text; one page title size; labels in sentence case; colour only for status and the main action; "Export Excel", "Export PDF" and "Add" and the thing on buttons; a number beside a tab says what it counts.
- **Already in place, so not rebuilt:** the app has asked about unsaved changes in its own box since 1.1.12 (this release restyles it), and negatives have been in brackets since 1.1.33.
- **Not in this version (1.2.1, the phone pass):** Portfolio Return and the Asset Business Plan in sub-tabs; wide tables in a scroll box with a count of the columns off-screen; lists as cards on a phone. Five screens are still wider than a phone: Portfolio Return, Return Stress Testing, Benchmarking, Reports and Distribution Analysis. The shared buttons, colours and boxes are used in the frame, Home and the screens named above; the other screens are converted with the phone pass.
- **Tests:** 41 new checks of the menu order, the dollar box, the empty new asset and the manual's reader, and 65 in the browser on a computer and at phone width. 29 of the existing browser suites named the old layout (the area order, the firm figures in the header, one list of actions, plain numbers in dollar boxes, the old button wording) and were updated to the new one; no check was removed, and the tests that open a one-portfolio screen now answer "Choose a portfolio" first.

### What's in 1.1.37

One new screen, from your request of 11/30, built from the mockup you marked up. No database change. Sample data version 20 loads by itself.

- **Rent Delinquency is the first tab of Property Management.** Every tenant with a balance past due, from the aged receivables reports Baywise already held, with totals by age, the change from the last report, and the amount net of security deposits. It follows Select Portfolio, with a roll-up for All portfolios. See §7.70.
- **The responsible property manager is on every row**, in the opened tenant, in a filter, and in a subtotal by manager. An asset with no manager entered reads "Not assigned".
- **All charges a tenant owes.** Utilities, late fees and repairs billed back join rent, CAM, taxes and insurance. A charge code Baywise does not recognise is "Other", shown with its code.
- **Status, next step and notes per tenant.** Six statuses (No status yet, Contacted, Payment plan, Default notice sent, Legal, Write-off proposed), a "Next step by" date that shows on Home's Upcoming Events, and notes kept with the day and the person. Each change is its own line in the Change log.
- **Upload from any accounting system.** Yardi, MRI and AppFolio layouts are built in; any other report is matched to Baywise's columns once and the match is saved. The upload is on the new tab and on the Rent Roll, with one data set behind both. No live connection in this version.
- **The Rent Roll's delinquency section is now one line and a link** to the new tab, with the upload one click away. Its tenant and asset tables moved to the new tab.
- **Home.** The Property Management card leads with rent past due.
- **Found while building and fixed:** a "Grand Total" row in a report could be read as a tenant; three edits made within a second of each other were logged as one line.
- **Not in this version:** a rule for who may change status and notes (you will define user access in a later release), and a live connection to the accounting system.
- **Tests:** 63 new checks of the figures and 28 in the browser; the tie-out test now requires the new tab, the Risk Report, the Portfolio Return card and the Rent Roll to show the same past due, and the three sample report files to read to the same figures.

### What's in 1.1.36

Housekeeping you agreed to on 11/29, plus one bug it turned up. No database change. Sample data version 19 loads by itself and replaces one document.

- **A bug fixed: the asset you were on is remembered.** After a reload, Baywise always reopened on the first sample asset instead of the asset you were last on. It now reopens where you were.
- **The old one-file save mode is gone from the app.** Your firm has saved record by record since 11/22, and since 1.1.31 the database has refused the old mode for it, so nothing you can do reached that code. Removed with it: the "Someone else saved a newer version, Open latest / Keep mine" bar (record saving reloads just the record that changed elsewhere and keeps the rest) and the one-time "Import changes made in the old app" offer. A firm still in the old format is told so instead of being opened.
- **The browser tests now save the way your firm does.** 49 of the 55 suites tested against the old mode (the other 6 already saved record by record). Those 49 now run on one shared mock of record-by-record saving. Twelve suites had depended on the old mode's behaviour and were corrected; none was weakened.
- **The sample IC memo lists the capital projects** for Airport Flex Park, one line each, totalling the $300,000 capex budget. The tie-out test checks each line against the asset.
- **A revert names the change it put back (your word, 11/30: "database log too").** When you revert a change from the Change log, the line now reads "Revert of the change of 11/5/2026 by pat@example.com", with the field and its old and new values. It is sent to the database's change log with the save, so the link is there for everyone, not only in your browser's working log.
- **A change-log line is no longer lost when it is written during a save.** A few screens write their own line to the Change log (a cover photo, a map point entered by hand, a field filled from a lease abstract). If one was written in the second or so that a save was on its way to the database, it was left out of the database log, and the change showed there under a generic field name instead. Found by the browser tests of this release; the change itself was always saved. The lines to send are now counted from the last line already sent, not from the moment the save finished.
- **Tests:** `tests/e2e/mockFirm.cjs` (the shared mock), a new check that the asset is remembered through a reload, the load suites at version 19 with the replaced document checked on what is saved, and the tie-out test's new IC memo checks.

### What's in 1.1.35

Pipeline deals belong to no portfolio (your request of 11/29, built from the mockup you approved with "Yes to all"). No database change. Sample data version 18 loads by itself.

- **Every deal shows for every portfolio.** The Pipeline tab, the Underwriter's deal list, the counts on Home and the tabs, and Acquisition Documents no longer filter by the portfolio selected in the header.
- **Underwritten in** replaces Target fund on the Pipeline: the portfolios a deal has a saved underwriting in, with the day each was last changed.
- **Model in** on the Underwriter: you choose the portfolio to model a deal in. One saved underwriting per deal and portfolio. Choosing a new portfolio starts an underwriting as a copy of the most recent, and says so.
- **Compare:** a deal with two or more underwritings shows them side by side (price, loan, equity, IRR, multiple).
- **Converting a closed deal:** you choose which underwriting becomes the asset; it joins that portfolio and the others stay as history. One underwriting skips the choice. None shows "Underwrite first".
- **Your six answers, as built:** (1) a deal with a model and a Target fund reads as that portfolio's underwriting, and a target with no model is dropped; (2) counts are every active deal, for every portfolio; (3) documents belong to the deal; (4) the pipeline report lists all deals with an Underwritten in column; (5) the Pipeline row keeps its own price and NOI, with "Update pipeline row" offered from the underwriting in view; (6) an import's fund column is not read, and the result line says so.
- **Sample data (version 18):** each of the five sample pipeline deals has one sample underwriting, and Example Crossroads Logistics has a second one in the sample joint venture. Models your firm already holds are kept.
- **Two things I decided while building, for you to know.** The day shown on a tab or chip is the day the underwriting was last changed (the mockup said "saved"). And an underwriting in no portfolio yet shows under every portfolio's asset list, so it can be opened and given one.
- **Details:** §7.69.

### What's in 1.1.34

The tidy-up from the end-to-end review of 1.1.30: the manual, names, dead code and the last security items, plus the change you asked for on Home. No figure in the model changes. One database script to run: `supabase/release_1_1_34.sql`.

- **Home's Upcoming Events is shorter (your request, 11/29).** The first month is open. Each later month in the three-month view is one line with its count and a button to open it (§7.42).
- **This manual, corrected against the app (review items G1 to G12).** The worked example (§8) is recomputed from the real defaults; the navigation, the Sample data menu (14 actions) and the database buttons are described as they are; where your firm's data is stored and how to restore a record are rewritten for record-by-record saving (§11, §12.6); all 15 database scripts are listed in run order (§12.2); the save timing reads 2 minutes everywhere; the roadmap has its missing rows; "workspace" is "your firm's data" except where it is a database name.
- **One name per screen (D9) and plainer words (D16).** "Rent Roll" (the screen said Unit Lease Roll), "Open in Underwriter", "Home" (not Dashboard), "Portfolio limits" under Reports (not a screen called Portfolio Limits, and not "Fund limits" for a joint venture). "Valuation" instead of "mark", "Risk indicators" instead of "KRI", "Concentration index (HHI)" explained where it shows, pipeline stages by their names (LOI, Under contract), and the asset count reads "18 assets · 3 saved snapshots".
- **A bug found on 11/29 (H8).** When the live interest-rate feed answered, every asset with no screening copy was given a default one (with a made-up $10,000,000 price) and that counted as an unsaved change, so the unsaved-changes box could come straight back after Discard. The rate curve is now put only on a deal that has a screening copy.
- **Security, the remaining items.**
  - **The change log cannot be bypassed (F4).** With `release_1_1_34.sql` run, the database writes its own line for every saved record. The Change log hides those lines unless you tick **Show the database's own lines** (§7.17).
  - **Tenant credit (F5).** Changing a credit file's row re-checks that its lease belongs to your firm.
  - **The validation tick (F6)** now reads "Marked validated by the Claude session": Baywise shows what the session said and has not checked it itself. Figures still enter the model only field by field with your tick.
  - **Forward rates (F9).** When the rates come through a public relay site rather than from CME directly, the screen says so and asks you to check them.
  - **CSV export (F9).** A portfolio name that starts with = + - or @ can no longer open as a formula in Excel.
  - **Libraries (F9).** Next.js 16.4.6 and the build-time fixes. The PDF library's next major version is still to do, with the PDF tests.
  - **No database script names a firm.** The one-time migration that did was taken out of `firm_records.sql` (it ran on 11/23).
- **The business plan PDF** prints the Capital plan as the screen shows it: each project's source (Underwriting or Unbudgeted), spent from the construction invoices, remaining, status, a total row and the tie-out to the underwritten budget (§7.67). It used to print the plan's own rows with the spent figure as typed.
- **One helper each (the rest of H1).** One date format on the screens (23 copies; a malformed date is blank, never "NaN/NaN"), one reader for typed or pasted numbers ("(1,234)" is negative in every import; six readers dropped it), one way to add years (Feb 29 plus a year is Feb 28), and the two month counts named once: months held (days over the average month, for the loan balance and holdback draws) and calendar months between two dates.
- **Dead code removed (H6):** one unused screen, 19 unused functions, five leftover image files and one old script.
- **The plan document** keeps what is live and what is next; what was decided and built in releases 1.1.6 to 1.1.30 moved, unchanged, to `docs/DEAL_DOCUMENTS_PLAN_ARCHIVE.md`.
- **Not in this patch, and why.**
  - **Removing the old one-file save mode (H4, H7).** Your firm cannot reach it, but 50 of the 56 browser test suites still run on it (the review counted 26). Removing it means moving all 50 to record-by-record saving, which touches how every test saves. That is a patch of its own, with its own test run, not something to bundle with a wording release.
  - **Capital projects in the sample IC memo.** Adding the list to that one fictional document would make the release reload sample documents on your firm's data, for one paragraph. Left for your word.
- **Tests:** a new suite for this release (94 checks), the Upcoming Events checks in the Home browser suite, and the updated wording wherever a test reads it.

### What's in 1.1.33

One definition for each figure that two screens showed differently, from your eleven decisions of 11/28, and a test that compares the screens with each other. No database change is needed for the release. Sample data version 17 loads by itself. One optional script, at your request of 11/29.

- **One definition each (§7.68):** occupancy (leases in effect on the screen's own date), WALT (by rent), LTV (the latest valuation, else price plus capex spent, on every screen and on the lender's certificate), loan covenants (the loan document, then the Debt tab, never the sizing limits), the gross multiple (the model's own), the hold year, and the year-1 NOI that sizes the loan (the cash flow's own).
- **An asset held at cost** is carried at price plus capex spent by the date, not the whole budget. This follows from the loan holdback: the loan balance leaves out the undrawn holdback, so the value has to leave out the unspent capex.
- **A realized sale's return** is measured on the sale date. The same sale used to read 158% sold after 1.48 years and 64% after 1.51, because the hold was rounded to whole years.
- **Three cost figures, three names:** Cost (price + capex), All-in basis, Total capitalization.
- **The screen-to-screen tie-out test** (`tests/node/screenTieOut1133.test.cjs`, 170 checks) compares Reports, Valuations, Portfolio Debt, the covenant certificate, Asset Summary, the Business Plan, Underwritten vs. Actual, the risk report and Portfolio Plan on all three sample portfolios. It runs with every test run.
- **Sample files written from the app.** The sample income statement is each asset's own sample actuals, month by month, and the sample cash file is the app's projected cash for each asset held at 9/30/2026 (it was written by hand). The sample actuals' lines now add up to NOI to the cent.
- **Sample data version 17.** No sample document changed. Sample records saved under the old definitions are rebuilt where they are still the sample's own; what you entered is left alone.
- **The sample load, three fixes.** A limit you changed on Model Fund I is kept, and a sample item you removed stays removed (from the next release on). A failed upload no longer causes the sample documents to be deleted and uploaded again at every open: this was reproduced in a browser test against 1.1.32 (14 documents deleted and re-uploaded) and is fixed.
- **One set of number and date formats** (`lib/format.js`): $1,500 reads $1,500 on every screen. Six helper copies with real bugs were fixed (a negative shown as "$-1,234", a blank date shown as "undefined/undefined/0", a month added to January 31 landing on March 3).
- **Tests for maths that had none:** the Underwriter tab against the full model, cash yield, the sell and refinance branches of Sell / Hold, the NAV trend, the risk report's LTV flag, a loan at 0%, and blank or zero inputs.
- **Model Fund I's capital activity (your request, 11/29).** The eight rows on your firm's data were typed by hand in round amounts and stopped tying when 1.1.32 changed the loans. `supabase/model_fund_capital_activity.sql` clears them (you run it); the version 17 load then adds the sample's own rows, one line draw per purchase at each asset's equity.
- **Found and not fixed here (finding H8, for 1.1.34):** when the live rate feed answers, a default screening copy is added to an asset that has none and counted as an unsaved change.

### What's in 1.1.32

One change to how a loan is modelled, from your rule of 11/28 (answering finding B13 of the review), with a mockup first. It moves the loan, the equity and the returns of every asset with lender-funded capex and no loan agreement applied. No database change. Sample data version 16 loads by itself.

- **Your rule.** "The loan is typically made in the full amount, with TI dollars held back ... drawn down as needed to fund construction projects." "The capex doesn't add to the amount of the loan, but those dollars are held back at closing."
- **The loan** is the smallest of the sizing tests (LTV, DSCR, debt yield, loan-to-cost). Lender-funded capex is no longer added on top, so every test is met by the whole loan. Loan-to-cost counts the capital budget in the cost.
- **Holdbacks.** The lender-funded capital budget and the TI reserve are inside the loan, held back at closing. The Debt tab shows the loan, what is funded at closing, what is held back for capital projects and for TI, and where those terms come from.
- **Draws and interest.** Each capital project's budget is drawn evenly over its months, from its start month. Interest runs only on what has been drawn. An asset with one capex figure and no project list is treated as drawn at closing.
- **Equity** at closing is higher by the capital budget (and by the TI reserve where one is on), because the loan no longer grows to cover them.
- **From the loan documents.** A loan term sheet or loan agreement read by Claude now carries the capital holdback, the TI holdback, whether interest runs on undrawn dollars, and the release conditions. Applying either replaces the base case for that asset. A term sheet is applied like the loan agreement, and the agreement, applied later, replaces what the term sheet set.
- **Underwriter.** The same rule: the loan is the price times the LTV, with the capex held back inside it. The "loan is above the LTV" warning is gone because it can no longer happen.
- **Capex funded by** now reads "Lender (held back in the loan)" where it read "Lender (added to loan)".
- **Sample data (version 16).** All 13 sample assets follow the rule (test copy: Airport Flex Park's loan agreement is $4,680,000 with $300,000 held back, where it was $4,980,000). Fifteen sample documents are rewritten. Sample records saved with the old loan are rebuilt (§7.13). Ridgeway's sample TI draw test moves from 1.45x to 1.60x so the asset still misses it at first.
- **Your own data is not rebuilt.** Only records the sample data itself created are touched, each recognised by its own id or author. A plan you revised, your own proposals and capital activity rows, and any figure you changed stay as they are. An asset of yours with a loan agreement applied keeps its actual loan amount; any other asset with lender-funded capex re-sizes under the new rule the next time it is opened.
- **Tests.** A new Node suite (`holdback1132`, 45 checks). A new browser test takes a firm exactly as 1.1.31 left it, lets the load run, and compares every saved sample figure with a firm built fresh: none may be stale, and a person's own edits must survive. The regression baseline was updated for the intended change.
- **Numbering.** The definitions patch is now 1.1.33 and the manual and tidy-up patch 1.1.34.

### What's in 1.1.31

The first of three patches that fix what the end-to-end review of 1.1.30 found. The review and its seven reports are in `docs/review-1.1.30/`; the item numbers below (A1, B1 …) are from `FINDINGS.md` there. Nothing new is added. **One database script to run:** `supabase/release_1_1_31.sql` (§12.2). No sample data change.

- **Your data (A1 to A8).**
  - An edit typed while a save is in progress is saved straight after it. It used to stay on screen only, marked "Saved".
  - A construction invoice upload for jobs already loaded is saved (it could show on screen and never be saved).
  - **Import changes made in the old app** asks before replacing your firm's data, and its banner no longer comes back after the next save.
  - The automatic sample load switches on only the sample GP agreements. One of your own that is waiting to be checked is left for a person.
  - **Apply rent roll** keeps a unit's lease start and business description when the tenant is the same.
  - Changes made during the minute the sample load takes (GP partners, tenant credit, aged receivables) are kept.
  - With two people working, a colleague's save no longer removes your pending change-log rows or your last keystrokes.
  - **Sign out** waits for the save. If it fails, it asks before signing out.
- **Security (F1 to F3, F5, F8, F9).**
  - The prompts for abstracting a lease or a document no longer offer a direct save to the database; the abstract is pasted into the app, which checks it (§7.24).
  - The database script: confirmed email for invites, no rule to delete the firm, and the old whole-file save closed on a firm saved record by record.
  - The site sends headers that stop it being shown inside another site.
  - Running `leases.sql` again no longer reopens tenant credit files to viewers.
- **Figures (B1 to B5, B7, B9, B15, B17 to B21, B24).**
  - **Closing a sale** on the Dispositions tab ends the hold at the sale, as applying the closing statement does. Returns no longer keep the planned exit date.
  - **Waterfall settings:** Portfolio Return, Valuation and Sell/Hold use the same settings as Portfolio Plan and GP Economics, so the Cliff tier method and a separate account's incentive fee apply on every screen.
  - **GP promote** is the waterfall's own carry everywhere (your decision 5).
  - **Capital called** no longer reads $0 after a distribution or fund expense is recorded.
  - **Asset Summary's** valuation totals leave out an asset already sold, so they equal Valuation's.
  - **Reports and the Risk report** show a loan's maturity with the extensions already used, and property debt as the balance at the quarter end.
  - **A quarterly report's NOI** is the 12 months to its own quarter.
  - **Loan sizing:** a DSCR or debt yield test with a year-1 NOI at or below zero allows no loan (it used to give the full LTV loan).
  - **Management fee:** charged on invested capital when no total commitments are entered (it was $0 through the investment period); the last quarter is pro-rated to the last sale.
  - **Sell/Hold** charges no loan extension fee or replacement cap in the year of the sale.
  - **Distribution proposals** store and show the part the waterfall holds back until the next sale, so the LP, GP and held-back parts add up to the amount.
  - **Hold Period** is stored as whole years, at least 1 (your decision 9). An emptied field used to stop the screen.
- **Today's date** comes from your own clock on every screen. It used to be the UTC date, which in California is already tomorrow from 4 pm, so due dates and "days ago" ran a day ahead each evening.
- **Screens (D1, D3, D4, D7, D8, D11, D12).**
  - The app is set in its own font (Geist). One line had made every screen Arial.
  - On a phone, Home's two lists are stacked cards and Upcoming Events shows the first five; the asset inputs panel fits the screen.
  - The top bar stays above the Rent Roll's fixed column.
  - Signed out, the banner says the figures are sample data. Banners say "your firm's data".
  - New Portfolio Setup: "Add the current deal" is not ticked for you, "name is required" shows only once you press Next, and Review marks typed values and defaults "Entered or default".
- **Held back for your decision (B13; decided 11/28 and built in 1.1.32).** Lender-funded capex was added to the loan after the DSCR, debt yield and loan-to-cost tests. Counting it against the tests would cut three sample assets' loans by $1.5M to $2.2M (test copy) and would change the loan on any asset of yours with lender-funded capex and no loan agreement applied, so it is not changed in this patch.
- **Not in this patch:** the database writing its own change-log row for each save (F4) needs a change to the Change Log screen first, so it moves to 1.1.33. A first-run screen for a firm with no assets (D7) was reworded only.
- **Tests:** a new Node suite (`review1131`, 61 checks) and a browser suite (22 checks, including an edit typed during a save and a phone-width Home). Two browser checks that could not fail now can. The database script was run on a local test database with every other script, in order.

### What's in 1.1.30

Two pieces of underwriting detail that carry into the Asset Business Plan (§7.67), agreed with you on 11/28. No database change, and no return figure moves. Sample data version 15 loads by itself.

- **Capital projects.** Asset inputs now hold a list of capital projects where the Capex Budget was. The budget is the list's total.
  - **In the Asset Business Plan,** the Capital plan carries the projects one by one and states whether it ties to the underwritten budget.
  - **A project added after underwriting** is marked Unbudgeted and counted. A Property Condition finding added to the plan is one.
  - **Spent** is read from the construction invoices booked to the project's jobs. A project with no job keeps the figure typed in.
  - **The Dashboard** flags an asset whose plan is above its underwritten budget.
- **Office and industrial mix.** Each unit has a use (Industrial, Flex, Office, Retail, Other) and an office SF. Rent Roll → Office and industrial mix.
  - **The mix** is shown by units, SF and rent, with targets by SF and by rent and a target office build-out.
  - **The units' office SF is checked** against the building's Office SF.
  - **The Asset Business Plan** compares purchase, today and target. Asset Summary and Portfolio Summary show the mix.
  - **Office use and office build-out** are now restrictions that can be measured on Portfolio Limits.
- **Your decisions (11/28):** the project types you added; contingency as its own line; tenant improvements stay per unit; Retail added as a use; targets by SF and by rent; a unit with no use counts as industrial, marked "not confirmed"; the portfolio weighted by SF.
- **Three choices by Claude, confirmed by you 11/28:**
  - A project with no construction job keeps the figure typed in, marked "entered". The mockup said it would show $0. This keeps what is already entered in your plans.
  - Your "no" on moving a saving between projects is read as: the tie-out shows it.
  - The mix "at purchase" is the closing model's rent roll, so no separate snapshot is typed.
- **Sample data that changed:** the three Model Fund I assets bought after August 2026 now show nothing spent on capital (they showed 35% before, with no invoice behind it).
- **Not in this patch:** approving an unbudgeted project (Workflow, 1.2); portfolio-wide capital views (Construction Management, 1.5); listing the projects in the IC memo and the business plan PDF.
- **Next:** an end-to-end review of the whole app, with a clean-up patch (1.1.31), before version 1.2.

### What's in 1.1.29

Two things you asked for on 11/28. No database change, and no return figure moves. Sample data version 14 loads by itself.

- **New Portfolio Setup and Edit Portfolio (§7.52).** The setup buttons are renamed and rebuilt. You choose the type first (fund, joint venture or separate account), which is then fixed, and each type has its own five steps and review page, in its own words.
  - **New terms:** who the investor is (joint venture and separate account; a fund's investors stay in your CRM), the target return (IRR, equity multiple and cash yield), each restriction in the agreement with its clause, and the term of the agreement with its dates.
  - **A separate account** records whether the client approves each deal. The approval step itself comes with Workflow (1.2).
  - **The agreements read these in**, and the two sample agreements were rewritten to state them.
- **The Insurance tab in two sections (§7.46).** Property insurance (the sponsor's policies and claims) is as before. Tenant insurance is new on the tab: one row per tenant with what the lease requires, the proof on file, when it expires, any shortfall, and when proof was requested and received.
  - **A tenant only on the rent roll** has a row and raises a Dashboard action to upload its lease (your request).
  - **Actions Needed** also gets missing proof and cover below the lease, one line per asset, and each certificate's expiry is on Upcoming Events.
- **Decided by Claude, confirmed by you on 11/28:**
  - The Dashboard actions are one line per asset, not one per tenant, so a rent roll with dozens of tenants does not bury everything else. The tab lists every tenant.
  - The target return in setup is the same set of targets the portfolio plan already tracked, so the two cannot disagree.
  - A separate account's fee on value, which the mockup showed as a choice, is not built: it would change the fee calculation. Say if you want it.
- **Next:** version 1.2, Workflow.

### What's in 1.1.28

The last planned 1.1 patch (1.1.29 was added afterwards at your request): the rest of the sample joint venture's and separate account's tab data (§7.13). No figure of Model Fund I or of the four assets' models moves.

- **Business plans with actuals** on all four assets. The plan is the closing model and the actuals are the asset's model today, so the variance is underwriting against what happened: three assets a little ahead, Example Foundry Flex Park about 45% under its budgeted NOI.
- **Leasing prospects** on the units vacant today and a renewal, on the three held assets.
- **Tenant credit stories**, one per held asset (an open flag, a conditional screening, a tenant with no record), and two months of aged receivables on each portfolio.
- **Property Management rows** on the three held assets, from each asset's own tax, insurance and repairs assumptions.
- **A distribution proposal** for last quarter on each portfolio, as Distribution Analysis computes it.
- **The sale's proceeds distributed per the waterfall** (your decision, 11/28): the sold asset's net proceeds are recorded on the joint venture as a paid distribution, split by the waterfall ($41,370,710 to the investor and $4,596,746 to the sponsor side on the test copy; no promote yet), and the distribution notice states the same amounts.
- **Decided by Claude, for you to confirm:** the sold asset gets its business plan and nothing else (no leasing prospects, tenant credit story or Property Management rows), because you no longer own it.
- **Next:** version 1.2, Workflow.

### What's in 1.1.27

The sample joint venture's and separate account's documents (§7.13), a way to record a tenant that moved out, and Model Fund I's construction management fee on construction spending. The remaining tab data follows in 1.1.28, the last 1.1 patch.

- **Thirteen documents** for the two portfolios, each with its abstract: the JVA and SMA, the two outside GP partners' agreements, the sold asset's closing statement, post-closing true-up and distribution notice, a Phase I and Phase II, and four appraisals. They load by themselves. Every document type and every tab now has sample data.
- **Building and site facts** on the four assets. A clean Phase II now closes the condition its Phase I recognized (before, the asset stayed flagged).
- **Tenant moved out.** Rent Roll → open a unit → **Tenant moved out** records a tenant that left with no replacement. The unit is vacant from the next day and the model re-lets it after its downtime as a new lease. The sample asset behind plan has one.
- **Model Fund I's construction management fee** is now 1.5% of construction spending, not 1.5% of the purchase price each year. Returns rise (test copy: Airport Flex Park 31.0% to 33.7%); NOI and values do not move. Its IC memo and IC presentation are replaced with copies stating the return on that basis, and Distribution Analysis gains a sample proposal.
- **Fixed:** a lease or move-out entered on the Rent Roll now records who entered it.
- **Decided by Claude, for you to confirm:** the Phase II rule above; a separate account agreement can carry a preferred return and promote; the distribution notice gives the amount with no partner and sponsor split until 1.1.28; no broker opinion, offer or P&S for the sold asset; no sample leases for the four assets.
- **Numbering:** 1.1.28 is the last 1.1 patch: the two portfolios' business plans, leasing, credit, Property Management data and the distribution of the sale proceeds.

### What's in 1.1.26

The sample joint venture and separate account (§7.13): their terms, four assets, marks and two pipeline deals. Documents follow in 1.1.27 and the remaining tab data in 1.1.28.

- **Two portfolios.** Sample Industrial Venture I (joint venture with Example Pension Fund, 2022, $80,000,000) and Sample Separate Account A (Fictional Insurance Company, 2023, $25,000,000), with the fees and promote you set and an outside GP partner each.
- **Four assets** of about $50,000,000 and 60 to 80 units, bought in 2022 and 2023: one sold in June 2026 (the first sale on the Track Record), two on plan, and one well behind plan and marked below cost.
- **Leases signed since purchase** on all four (234 in total), so the Rent Roll and every screen that lists leases show today's tenants. This is the first sample data for the lease history added in 1.1.24.
- **Each asset keeps its closing model** as the underwriting baseline, so Underwritten vs Actual and the Track Record compare against what was underwritten.
- **Figures (test copy, as of 11/27/2026).** Total Economics over the life of both portfolios: fees $6,277,891, promote $3,869,496, co-invest profit $3,101,706, on $5,009,945 of the firm's own capital. The joint venture's promote ($2,697,568 in total, of which the firm's share is $2,023,176) is held down by the asset behind plan.
- **Construction management fee on construction spending (your decision, 11/27).** An asset's construction management fee can now be charged on construction spending (its capital budget, in the year the model spends it, and each year's tenant improvements) in place of the asset's value every year: asset inputs → Constr. mgmt fee on. The two new portfolios use it at 1.5%. Model Fund I and your own assets stay on asset value until you change them.
- **A sold asset now drops off the operating screens** (found while building; `lib/assetStatus.js`). Baywise had never held a sold asset, and the Dashboard, Tenant Credit, the risk report, the fund limits, Portfolio Debt, the SNDA list and the lease flags kept treating one as owned. From its sale date they leave it out. Portfolio Return, the Track Record, GP and Total Economics and the valuations up to the sale keep it.
- **Tenant credit follows the tenant.** On a unit where a new tenant has moved in, credit records and flags recorded for the former tenant no longer count against the new one.
- **Model Fund I: no figure changes.**
- **Loads by itself** (sample data version 11); only what is missing is added.
- **Also in the plan:** the Dispositions workflow (25 steps) and the expanded Acquisitions workflow (26 steps) for v1.2.
- **Tests:** a new node suite (`ventures1126`, 59 checks), a new browser suite (`ventures1126`, 6 checks), and checks in both load tests on what is actually saved.
- **No database change.**

### What's in 1.1.25

The lease in effect today on every screen that lists leases (§7.19), and Deal Screener renamed Underwriter. No sample data in this patch.

- **Screens now on the lease today.** For a unit with a lease signed since purchase: the risk report, the fund limits' largest-tenant figures, Tenant Credit, the SNDA list and its coverage on Portfolio Debt, the asset report and asset KPIs (occupancy, average rent, WALT), Vacant Units, aged rent and a prospect's downtime against the plan.
- **SNDAs.** When a new tenant's lease is in effect, the former tenant's SNDA no longer counts and the row says so. A renewal keeps its SNDA.
- **Leases tab.** A lease document is compared with the lease at purchase and the lease today, whichever it agrees with better.
- **Deal Screener is now Underwriter** (your request, 11/27): the tab, its heading, and every message and label that named it. Nothing else about the tab changes. Notes on earlier releases below keep the name used at the time.
- **Vercel Web Analytics** (your request, 11/27; §4): visit counts for the live site in the Vercel dashboard. No cookies, none of your firm's data. It starts counting once you switch it on in Vercel (Project → Analytics → Enable).
- **Model Fund I: no figure changes.** None of its units has a signed lease, so each of these screens reads it exactly as before; the tie-out test confirms it.
- **The model is untouched.** These are reading changes only.
- **Numbering (your decision, 11/27):** 1.1.28 is the last 1.1 patch. 1.1.26 to 1.1.28 are the sample joint venture and separate account.
- **Also recorded in the plan (your request, 11/27):** the Acquisitions workflow in 14 steps, for the workflow release; workflows for Dispositions, Leasing and Property Management are to come from you.
- **Tests:** a new node suite (`leasetoday1125`, 31 checks) and a new browser suite (`leasetoday1125`, 10 checks).
- **No database change.**

### What's in 1.1.24

Leases signed after purchase (§7.19). No sample data in this patch.

- **The gap.** Baywise held one lease per unit, the one in place on the day the asset was bought, and counted it down from the purchase date. There was nowhere to record the lease signed afterwards, so an asset owned for a few years showed its purchase-day leases, mostly expired (on a test asset bought in March 2023, 60 of 63).
- **Lease history.** Each unit now keeps the leases signed since purchase: Rent Roll → open a unit → Add lease.
- **Leases in effect today.** The Rent Roll shows each unit's lease today above the rent roll at purchase, and flags a lease that has ended with nothing newer recorded.
- **The model follows what was signed.** Where a signed lease exists the model uses its rent, the actual gap before it and its free rent, TI and commission. Your rollover assumptions apply only after the last signed lease ends.
- **Active Leasing.** Marking a prospect Signed adds its lease to the unit automatically.
- **Dashboard.** A lease that has ended with nothing newer recorded is one action per asset, in place of one "expires" line per unit.
- **Model Fund I: no figure changes.** None of its units has a signed lease, and the tie-out test confirms every asset's model figures are the ones the sample documents were written from. On the test copy its Dashboard goes from five past-due lease lines to three "lease ended" lines, one per asset.
- **Not in this patch.** The risk report, Tenant Credit, the SNDA list, the Leases tab and the asset report still read the lease at purchase for a unit with a signed lease. They follow in 1.1.25.
- **What it does not do.** The model still runs from the purchase date. It does not restart from today or replace past months with Yardi actuals.
- **Numbering:** 1.1.25 finishes the remaining screens; the sample joint venture and separate account follow from 1.1.26.
- **Also recorded in the plan for a future patch (your request, 11/27):** rename Deal Screener to Underwriter.
- **Tests:** a new node suite (`leasehist1124`, 36 checks), a new browser suite (`leasehist1124`, 19 checks) and a check in the credit browser test that signing adds the lease.
- **No database change.**

### What's in 1.1.23

A sample document for every document type that had none (§7.13). It loads by itself the next time an owner opens Baywise.

- **23 new sample documents**, every figure read from the sample fund:
  - **Library:** a tenant billing for Airport Flex Park, at the sample lease's rent, so the billing check finds no difference.
  - **Acquisition Documents (Airport Flex Park), 9:** schedule of leases, the seller's listing summary, broker underwriting, site and floor plans, zoning report, lender appraisal, IC presentation, loan term sheet, and deed and title policy.
  - **Dispositions (Harbor Light's sale), 3:** listing agreement, offering memorandum and a tenant estoppel.
  - **Active Leasing (Airport Flex Park), 6:** a proposal, letter of intent, lease draft, approval memo and broker report on one prospect, and a rent comp report on the asset's rent comps.
  - **Property Management, 4:** an assessment notice and a roof repair proposal (Airport Flex Park), the tax appeal (Mill Creek) and the insurance claim closing letter (Harbor Light).
- **A leasing prospect with fixed terms.** The sample prospects change with the day they are added, so a document cannot be written for them. Airport Flex Park gets one more prospect, Example Bike Works LLC on its vacant unit, whose terms never change; the five leasing documents are written for it.
- **Third-party research of every type.** Airport Flex Park gets research items for its appraisal, Phase I report, property condition report, a tenant's credit report and a zoning report; Harbor Light gets its sale's broker opinion. Each summarises what the asset already holds. Five of them are filed with a copy of the sample document the fund already has; the zoning report and the rent survey get the new documents.
- **Acquisition Documents now counts documents filed on other tabs.** A property condition report, Phase I report or survey filed on Asset Summary, and an SNDA filed on Debt, are the same documents the acquisition checklist asks for. They now show on Acquisition Documents (read-only, with where they are filed) and tick the checklist.
- **Coverage:** 34 of the 37 document types listed as missing in 1.1.22 now have a sample. Still listed, for 1.1.24: the sale closing statement, post-closing true-up and distribution notice (no sample asset is sold yet), the joint venture and separate account agreements, and a Phase II report (every Model Fund I Phase I is clean).
- **No figure changes.**
- **Also recorded in the plan for a future release (your requests, 11/27):** two quarterly reports (Quarterly Asset Performance and Quarterly Portfolio Performance, no investor letter); a closing calendar tab in Acquisitions, whose milestones we review together first; and a home page section showing every acquisition and disposition deal in process.
- **Tests:** one new suite (`docs1123`, 83 checks) and new checks in the three browser tests of the load and the sample documents.
- **No database change.**

### What's in 1.1.22

Sample data for the fund-level tabs, and a test that keeps every tab and document type covered (§7.13). It loads by itself the next time an owner opens Baywise.

- **Fund-level sample records on Model Fund I.** Each is what Baywise saves when you press the button on that tab, made by the same function, so no record carries a figure of its own:
  - **Portfolio Return, capital activity:** one subscription line draw per purchase, for the asset's equity on its purchase date. That is what the fund model already assumes, so no return, cash flow or dry powder figure moves.
  - **Fund plan:** the fund model as it stands, frozen as the "Original plan", with its net IRR, net multiple and gross IRR as the fund's targets.
  - **Sell/Hold Analysis:** "Sell now" on the three assets that have a sale in progress.
  - **Reports:** last quarter's internal report, issued, with its benchmark section.
  - **Portfolio Impact:** a saved scenario for the sample pipeline deal under contract (only when that deal is in your Deal Screener).
  - **Benchmarking:** the fictional index, vintage and monthly series from `docs/sample-benchmarks`, read by the same parser as an upload.
- **One figure you will see change: Portfolio Summary, capital called.** With no ledger, Portfolio Summary showed "called" as an estimate (the purchase equity to date, about $34.0 million on the test copy). With the ledger it shows $0 called and that amount drawn on the subscription line, which is what the fund model and the quarterly report already said. Deployed capital and dry powder are unchanged.
- **No distribution proposal.** Model Fund I bought everything in 2026 on its subscription line, so nothing is distributable yet. Distribution proposals and Track Record get their sample data from the older sample joint venture and separate account.
- **Coverage test.** A new test lists every tab and every document type and fails when one has no sample data, so a new tab cannot ship without it. What is still missing is written in the test with the patch that closes it, and that list can only shrink.
  - Tabs: every tab has sample data except distribution proposals and Track Record (above).
  - Document types: 37 have no sample document yet (for example the listing agreement, zoning report, loan term sheet, leasing proposals and tenant billing). They are the next patch.
- **Numbering:** 1.1.23 is now the sample documents for those types; the sample joint venture and separate account move to 1.1.24.
- **Also recorded for 1.2 or later (your request, 11/27):** an IC Memos tab in Acquisitions after Comps, and an IC Memos tab in Dispositions after Sell/Hold Analysis. Not scoped yet.
- **Tests:** two new suites (`fund1122`, `coverage1122`) and new checks in both browser tests of the load on what is actually saved.
- **No database change.**

### What's in 1.1.21

Sample data for Property Management and third-party research, and the sample leases' rent steps (§7.13). It loads by itself the next time an owner opens Baywise.

- **Property Management (all nine sample assets).** Property Taxes, Insurance, Property Condition and Service Contracts now have rows, each tied to the asset:
  - tax bills add up to the tax line of the asset's budget, for the months it is owned;
  - the three policies' premiums add up to a year of the budget's insurance line;
  - the four service contracts cost three quarters of the budget's repairs line;
  - the condition findings come from the asset's roof, paving and Phase I facts, and their open cost is inside the capital plan.
  - Airport Flex Park's policies are the ones its sample insurance certificate states.
- **Nine Property Management documents** on three assets: a property tax statement, the owner's insurance declarations and an HVAC service agreement each.
- **Third-party research (Comps → Third-Party), all nine assets:** a market report written from the asset's submarket figures in Market Data, and a rent survey written from its rent comps in Active Leasing. Three assets also have the market report as a PDF. An item now shows its file whenever one is filed under it.
- **Lease rent steps.** Each sample lease's rent steps are now on its tenant's unit, so the model pays the lease's rent on the lease's dates. Where a lease and the unit's escalation disagree, the lease wins.
  - Year-one NOI moves between −$432 and +$505 per sample asset (+$1,958 on $5,440,891 for the fund). IRR, multiples and cash-on-cash are unchanged at the precision shown; loans, equity, exit values and marks do not move.
  - Two sample sale values move $50,000, because a broker opinion rounds to the nearest $50,000: Harbor Light most likely value $10,150,000 → $10,200,000 and offer $10,050,000 → $10,100,000; Mill Creek $15,400,000 → $15,450,000 and offer $15,250,000 → $15,300,000. Airport Flex Park's IC memo states year-one NOI $462,412 (was $462,176).
  - The load replaces those five documents and updates the saved figures only where they still hold the earlier sample value. A figure you changed, or a sale you started yourself, is kept.
- **Not in this patch (now 1.1.22):** a survey of every tab and document type found more gaps than expected, listed in the roadmap row above. They and the coverage test follow in 1.1.22; the sample joint venture and separate account become 1.1.23.
- **Tests:** three new suites (189 checks) and new checks in both browser tests of the load on what is actually saved. One of those caught a case before release: a firm with no market data got market report PDFs with no research item to file them under; the load now skips them.
- **No database change.**

### What's in 1.1.20

The Deal Screener's fund section becomes one line, and housekeeping. No figure changes anywhere.

- **Deal Screener (§7.36).** The "Model in fund" panel repeated the Portfolio Impact tab. It is now one line: the fund, net LP IRR without → with the deal, the equity needed, the dry powder left and any new limit breach, with a button that opens Portfolio Impact on that fund with the deal ticked. The line's net LP IRR is the one Portfolio Impact shows (a browser test checks it).
- **Housekeeping (nothing you see changes):**
  - The code check (lint) now runs with every test run and fails on an error. It found one real one (a chart on the Fund Plan tab changed a value while drawing) and that is fixed; six unused imports were removed.
  - Browser tests run with "today" fixed at 11/27/2026, the date of the sample data, so a test that passes today does not fail next month when a sample lease expires or a quarter turns. Time still passes normally during a test.
- **Left for later:** shortening the waits in the browser tests (it risks unreliable tests for a small time saving) and splitting the largest page file.
- **Numbering:** the lease rent steps join the test-data patch (your choice, 11/27), so the remaining patches are 1.1.21 (test data for every tab, with the rent steps) and 1.1.22 (sample joint venture and separate account).
- **No database change and no new sample data.**

### What's in 1.1.19

The property management fee is paid asset by asset (§7.55, §7.63).

- **Before:** one setting on the fund decided who received the property management fee for every asset. An asset whose Property management firm said otherwise only showed a flag.
- **Now:** each asset's fee goes to whoever manages that asset, from **Property management firm** in its asset inputs: this firm, or the third-party servicer named there. The fund's setting is the default for an asset with nothing set.
- **Where it shows:** Operator Economics (fees by type, by year, and By asset, where a servicer's fee is grey "Third party (name)"), Total Economics (fee income, life and to date, by asset and by year), and their Excel exports. The flag in asset inputs is now a grey note.
- **What does not change:** the fee each asset pays, NOI, investor returns, the waterfall and the promote. Only who receives the fee.
- **Model Fund I (test copy) is unchanged**, because all nine sample assets are managed by this firm: property management fee $1,897,355, all to this firm; all fees $11,211,481; firm fee income to date $2,035,503, the same before and after.
- **Worked example (test copy, not saved anywhere):** with Ridgeway Trade Center moved to a servicer, $195,267 of the fee goes to the servicer and $1,702,088 to this firm; the firm's fee income is $11,016,215 over the life and $2,023,337 to date. Fund fees, promote and investor returns are the same.
- **Tests:** a new suite (`tests/node/pmfee1119.test.cjs`, 22 checks), a new section in the tie-out test (the firm's and the servicers' shares add back to the fee the assets pay, asset to fund to firm), and a browser check of By asset.
- **No database change and no new sample data.**

### What's in 1.1.18

A fix to the automatic sample load (§7.13).

- **What went wrong in 1.1.17:** a read of the firm's live data showed the load saved the building and site facts, the 16 documents and the two loans' SNDA rule, but no lease had its SNDA status (four should be signed and four requested).
- **Cause:** the load applies its changes twice (the safety step of 1.1.14). The sample tenant credit step replaced each asset's whole unit list with a copy made at the start, so the second pass wiped the statuses the first had set, and the SNDA step then skipped the asset because its rule was already there.
- **The fix:** the credit step changes only the credit fields on a unit. The load's version is 7, and it fills in the statuses for a firm left with the rule and no statuses.
- **Tests:** the load's steps are run twice in a unit test that reproduces the loss and checks the repair; both browser tests of the load now check that the statuses and the facts are saved.
- **Numbering:** the planned patches move up one (see the roadmap).

### What's in 1.1.17

Industrial characteristics and SNDAs (§7.66).

- **Asset setup:** two new sections, Building and Location and site, with the twelve industrial characteristics. Type them in, import a file, or apply them from a document Claude has read. Ratios and remaining lives are calculated; typical ranges show as grey hints.
- **Source documents:** upload a property condition report, an environmental report, a survey or a roof warranty on the asset.
- **SNDAs:** Leases → SNDAs has a status for each lease, the loan's rule for which leases need one, the signed documents and coverage. Portfolio Debt shows coverage by loan.
- **Asset Summary:** clear height, SF per dock door, site coverage and roof life left.
- **Sample data** (automatic load version 6): facts on all nine assets, 12 source documents on three assets, and four signed SNDAs.
- **Manual:** the plan document is now linked at the top and at the start of the roadmap.
- **Not in this patch:** linking to or importing documents from other systems (planned for 2.1).

### What's in 1.1.16

Dispositions comps, price per SF and break-even occupancy (§7.65).

- **Comps in Dispositions.** Each sale has its own comps (the disposition set), separate from the asset's acquisition comps in Research. The sale card shows what the comps imply next to the broker opinion, the asking price and the selected offer.
- **Price per SF** on the Deal Screener, Disposition Candidates and Sell/Hold Analysis.
- **Break-even occupancy** with its cushion and flag on the Deal Screener, Disposition Candidates, Sell/Hold Analysis and Portfolio Debt.
- **Research:** the Sales Comps section is now called Acquisition Comps.
- **Sample data:** the three sample sales get their comps automatically (load version 5). Model Fund I's returns are unchanged (test copy).
- **Manual §3:** the connector table now lists every tool called, with Vercel added; it is checked at each release.

### What's in 1.1.15

Correctness.

- **Access (§12.5), decided by the user 11/27:** people with view-only access read every document, credit reports and GP partner agreements included. Baywise is used only by employees of the firm who need access; finer access controls come in a later release (2.0). Nothing changes for anyone.
- **Saving (§12.3).** A save can no longer replace a record that someone else created first; the two are merged. This needs the database script `supabase/release_1_1_15.sql`, run once by an owner in Supabase.
- **Rate cap replacements (§7.5).** A year with no cost entered uses the flat replacement cost. Before, an empty list of yearly costs made the replacements free. Model Fund I is unchanged (test copy).
- **GP Partners (§7.64).** The outside partners' shares of the GP capital and of the GP's promote can't pass 100% between them; the agreement is refused with the reason.
- **Not in this patch:** paying the property management fee asset by asset (to this firm or a third-party servicer) changes Total Economics figures, so it moved out of this patch (built as 1.1.19, before and after shown first). Until then the fee follows the fund's terms and an asset that disagrees shows a note.

### What's in 1.1.14

A fix to the automatic sample load (§7.13).

- **What went wrong in 1.1.13:** on the firm's live data the load saved the fund's terms, legal entities and documents but not the changes to the nine assets (property managers, the terms from the documents, the three sales in progress). The asset changes were waiting to be saved while documents uploaded. Moving to another tab during that minute showed the unsaved-changes box, and Discard changes removed them.
- **The fix:** the asset changes are saved before the uploads start and applied again before the version is recorded. The load's version is now 4, so the firm is completed the next time an owner opens Baywise.
- **Test:** `tests/e2e/sampleSyncRecords.e2e.cjs` runs the load with the real save timing, moves to another tab part-way and checks that all nine assets are saved.

### What's in 1.1.13

Sample data that ties out (user, 11/27: "all data and all functions in the app need to tie").

- **Sample documents rewritten from Model Fund I (§7.13, §7.58).** Every fund and asset document, lease, sale document, Yardi file and construction job now states the fund's own tenants, rents, prices, loans and dates. Model Fund I's returns did not change.
- **A tie-out test** runs with every test run and fails on any difference between a sample document and the app.
- **Sales in progress.** Three sample sales with broker opinions, offers and one contract. The closing statements were removed because no asset has been sold.
- **Model Fund I legal entities** and ownership chart; the fund's LPA limits, loan terms, executed caps, contract dates and IC approval are now in the app.
- **Property manager and property management firm** in asset setup (§7.42).
- **Home calendar:** lender reporting deadlines and legal entity annual reports.
- **Prospect screening reports:** every screened prospect now gets its report (only the first of a given name did).
- **Automatic load, version 3:** replaces the earlier sample documents and leases with the rewritten set and adds the new terms, with no clicks.

### What's in 1.1.12

A correctness and safety patch from the end-to-end code review (user, 11/27).

- **Waterfall (§7.8, §7.10).** The GP's capital is paid pro rata; the pref, catch-up and tiers run on the LPs' share. The catch-up no longer overpays the promote. Promote tiers are **marginal** by default (cliff on request in Fund terms → Promote tier method); the tiers and method are read from the LPA. The deal waterfall and the fund waterfall are one engine.
  - On Model Fund I (test data) the promote falls from $28.4M to $20.1M, the net LP multiple rises from 1.89x to 2.11x and the net LP IRR from 23.7% to 28.0%. Gross returns are unchanged.
- **Leaving a tab with unsaved changes** offers Stay here, **Discard changes** and Save and continue.
- **Saving.** Two people's edits are merged field by field instead of one overwriting the other; settings are no longer re-saved when nothing changed; a save happens within 2 minutes of the first unsaved change; the forward curve anchor no longer races the first load.
- **Record history.** `supabase/firm_record_versions.sql` keeps every replaced version of a record (§12.7). Run it once.
- **Other fixes.** Interest-only loans with no amortization; a 0% LTV limit; IRR with no sign change shows "n/a"; risk report loan balance at the report date and floating / swapped / capped / unhedged debt; credit review due dates and month ends; fund income before final close; negative amounts keep their sign in Capital Activity and the Pipeline.
- **Sample material loads by itself (§7.13)** when an owner opens the firm: tenant credit, aged rent, sample documents with credit reports, and the sample GP partners, whose two agreements are switched on.

### What's in 1.1.11

A UI polish patch, from an ease-of-use review of the screens (user, 11/26: "do all of the UI enhancements"; a phone is for quick looks and use):

- **Rent Roll:** the unit table comes right after the summary figures. Unit and Tenant stay fixed while the other columns scroll sideways, and tenant names show in full. Empty cells are blank: the "e.g." hints appear only when you click into a cell. The expense columns appear on request ("Show expense columns"). Lease expirations and critical dates, and the tenant industries, sit below the table, collapsed, each with a one-line headline. Regenerate and Clear all move into a ⋯ menu, and Clear all now asks first.
- **Portfolio Return:** an **On this page** index at the top stays in view while you scroll, jumps to each section and highlights the one you're in (replaced by four sub-tabs in 1.2.1). Capital activity shows its latest 10 entries, with "Show all".
- **Less red, shorter text:**
  - Red appears only on the status chip; Actions Needed shows its counts ("9 past due · 3 due now").
  - Each section's rules moved behind an **ⓘ How this works** link (Home, Tenant Credit, Total Economics, GP Partners).
- **Readable text:** the palest grey text is one shade darker everywhere.
- **Navigation:**
  - Only the open Functions area is highlighted; the area you're in keeps a small blue dot.
  - The landing page is called **Home**, like its button.
  - The figures under the header (AUM, Square feet, Assets, Tenants, Occupancy) open the tab they come from.
- **Sample data** moved from the ⋯ menu to **Setup & Maintenance**. In ⋯, Restore from backup is last, set apart, with a warning.
- **Deal Screener:** with an owned asset selected, it lists the active Pipeline deals to screen instead of stopping at a note.
- **Consistency and polish:**
  - Table headers are in title case everywhere.
  - The asset picker has a **Find…** box when there are more than 8 assets.
  - Portfolio NAV figures are all in $M.
  - The empty Asset Watch List links to the Asset Business Plan.
- **Phones and tablets:**
  - Tables scroll sideways with the first column fixed.
  - The Functions areas fold into one **☰ Menu** button.
  - Buttons and fields are large enough to tap.
  - Home shows the first 5 actions, with "Show all".

### What's in 1.1.10

- **GP Partners (§7.64):** a new Finance tab listing every outside GP capital partner, with its agreements and the portfolios and deals it's in. **Committed capital by partner**, with this firm's row so the table adds up to all GP capital: committed, invested to date, unfunded, share of all GP capital, and promote (projected and realized).
- **Agreements:** Claude reads each agreement PDF (capital share, share of the GP's promote, fund-wide or one deal, effective date, each with its quote), or the terms are entered by hand. Once checked and saved, they fill the portfolio's Parties. A deal-level agreement applies to that deal only, and an amendment applies from its effective date.
- **The firm is the sponsor (§7.55):** no outside sponsor, no separate sponsor co-invest, and no fees to the GP. Total Economics covers every portfolio and works asset by asset, so a deal-level partner or an amendment lands on the right asset and date.
- **Sample data → Add sample GP partners:** two fictional partners and their agreement PDFs, read by Claude and waiting to be checked.

### What's in 1.1.9

- **Total Economics (§7.63):** a new Finance tab, shown when the firm is both a GP and the sponsor in a portfolio: fees counted once, both sides of the promote, co-invest profit and the firm's equity (its share of the GP capital when there is an outside GP partner; the promote by the agreements), with ROE, IRR and multiple on capital only ("with fees" beside), Revenue Yield, by portfolio, year, fee type, promote split and asset; PDF and Excel.
- **Sample credit reports (§7.62):** fictional screening reports, business credit reports and credit assessment memos for the Model Fund I story tenants and every sample prospect. The sample credit records are read off the same file, Add sample documents uploads them, and Tenant Credit links each record to its report (**View report**).
- **Speed Insights (§4):** Vercel's page-load timings, added by Vercel's bot, are listed among the dependencies.

### What's in 1.1.8

- **Risk report, risks first (§7.32d):** each group opens with only what needs attention, worst first: **Leasing Risks**, **Debt Risks**, **Valuation Risks** and **Limit Checks** (with "Near limit" at 90% of a limit); the full tables are collapsed underneath; thresholds editable per portfolio.
- **Tenant Credit (§7.62):** a new Asset Management tab for the credit review of every tenant (reviewed at renewal), credit-change flags, and a Tenant Credit section in the risk report. A credit screening (screening app, credit agency, or our own assessment) is required before a prospect can be marked Signed, and moves to the tenant.
- **Aged Rent (§7.62):** past-due rent by age from the Yardi aged receivables upload, net of deposits, with the change vs. last month; 60+ days highlighted. The Dashboard's "60+ days late" alert now counts 61+ days only (it also counted 31–60 before).
- **Reports are Internal only:** the Shareable version is removed; viewers see the Internal version; earlier shareable copies stay in the issued list, marked retired.
- **Sample data:** Load Model Fund I adds sample tenant credit and a sample aged receivables report.

### What's in 1.1.7

- **Hosting moves to Vercel (§10):** Baywise is at https://baywise.baysidecre.com; GitHub Pages is retired. Every pull request gets a Vercel preview link to click through before merging; rollback is one click.
- **Load Model Fund I / Add sample documents:** the sample sales the sale documents are filed on are saved at once, instead of waiting for autosave.

### What's in 1.1.6

- **Acquisitions flow (§7.61):** the Deal Screener's **Pipeline Deal** dropdown reads the Pipeline (Active and History). Picking a deal not yet screened builds its model from the Pipeline figures; **Portfolio Impact →** (in the deal's target fund) and **Comps →** open on it; passed deals are read-only; closed deals point to their asset.
- **Load Model Fund I builds the complete test fund (§7.58):** construction data, pre-screened sample pipeline deals, sample documents with tenant-named leases (replacing unnamed ones on the sample assets), and portfolio manager Taylor Brooks.
- **Portfolio Return:** Fund terms at the top of each fund card.
- **Autosave every 2 minutes** instead of about a second; **Save changes** still saves at once, leaving asks first, and closing the tab saves.
- **Manual:** §3 lists the Supabase reads and requested writes and the CREparser Deal Review validators; §7 notes that no connector or skill feeds the calculations.

### What's in 1.1.5

- **Add sample marks and market data:** a fictional submarket per Model Fund I asset (each asset tagged, market check mostly in line) and quarterly marks; Load Model Fund I includes them.
- **Disposition Candidates:** a new first tab in Dispositions, listing the assets whose business plan exit falls in the next 12 months (or has passed), with their Sell/Hold decision and sale status (§7.43).
- **Risk report:** "Change vs. last quarter" becomes **KRI Trending (vs. date)** with a **KRI** column; **Issued risk reports** move to the bottom; **Environmental and climate** is removed.

### What's in 1.1.4

- **Prospects column on Vacant Units (§7.44):** each vacant unit's number of active prospects, 0 in amber, with a total.
- **Load Model Fund I** now also adds the sample business plans, actuals and prospects (§7.58), so a reload gives a complete test fund.
- **Add sample prospects** adds rent comps to an asset whose only comps have no rent.

### What's in 1.1.3

- **Vacant Units moves to Active Leasing (§7.44):** the first section on the tab, for the asset shown or all assets; **+ Prospect** on a unit starts a prospect on it, **Open asset →** switches to that asset. The Dashboard is back to Actions Needed, Upcoming Events and the Asset Watch List.

### What's in 1.1.2

- **Vacant Units on the Dashboard** (moved to Active Leasing in 1.1.3): every vacant unit, by asset, with its days vacant, leasing manager, asking rent, plan target, rent comps, best prospect and next step (§2, Dashboard).
- **Leasing manager and Vacant since:** new fields (leasing manager on the asset, with a unit override; vacant since on the unit).
- **Add sample prospects (§7.60):** a fictional leasing pipeline and leasing managers for every Model Fund I asset, with rent comps on assets that have none.
- **Add sample business plans (§7.59):** a new Sample data item. Each Model Fund I asset gets a fictional business plan and monthly actuals; Route 9 shows on the Asset Watch List as At Risk and Harbor Light as Off Plan.
- **Watch List fix:** a goal counts as missed only when it's short at the precision shown.

### What's in 1.1.1

- **Setup & Maintenance is the last Functions area.** The separate bar under Functions is gone; open **Setup & Maintenance** in Functions to get the same nine actions on its row.

### What's in 1.1

- **Disposition documents read by Claude (§7.56):** BOV, LOI / offer letter, PSA and closing statement. **Review with Claude** on a sale's or offer's document, or on Disposition Documents, then **Apply** field by field:
  - a BOV updates the sale's BOV;
  - an LOI updates that buyer's offer, keeping its earlier terms in the offer's **History**;
  - a PSA sets the contract terms and dates (to the Dashboard);
  - a closing statement records the closing.
- **Market check (§7.57):** the Valuation tab and the Asset Business Plan compare assumptions with the asset's submarket in Market Data. Flags are amber or red at levels set per portfolio (Edit fund / JV / SMA → Market check flag levels).
- **Sample data (§7.58):**
  - **Add sample documents** uploads every fictional Model Fund I document (LPA, PPM, asset, sale and lease documents) with its abstract.
  - **Load Model Fund I** also adds the sample pipeline deals.
  - 12 fictional disposition documents are in `docs/sample-deal-docs/dispositions/`.

### What's in 1.0

- **Deal underwriting:** Deal Screener, the full model with rent roll, debt, cash flow, returns and sensitivity.
- **Acquisitions:** Pipeline, Portfolio Impact, Comps, and Acquisition Documents.
- **Dispositions:** Sell/Hold, Assets for Sale, Offers, Track Record, and Disposition Documents.
- **Asset Management:** Asset Summary, Business Plan, Rent Roll, Leases with Claude abstraction, Active Leasing, Valuation, Debt, Cash Flow, Asset Return, and Return Sensitivity.
- **Property Management:** Property Taxes, Insurance, Property Condition, and Service Contracts.
- **Portfolio Management:** Portfolio Summary, Return, Debt, Distribution Analysis, Return Stress Testing, and Benchmarking. Portfolios can be funds, joint ventures or separate accounts, each with its own terms.
- **Finance:** GP Economics and Operator Economics, with portfolio parties, fee ownership and Revenue Yield.
- **Research:** Market Data, with CSV and Excel upload.
- **Library:** the firm-wide Document Library, and Reports (quarterly investor reports by portfolio or asset, and the risk report).
- **Dashboard:** actions, upcoming events and the asset watch list.
- **Firm-wide features:**
  - **Saving:** record-by-record database saving, a save bar, and a prompt before leaving unsaved changes.
  - **History:** a change log with revert.
  - **Sample data:** sample data and mock comps.

### Phases (history)

*Lease, documents, performance and reporting: phases A–V.* What has been built and
what is coming, kept up to date as each phase finishes. The full scope of
each phase and the decisions behind it are in
[`docs/DEAL_DOCUMENTS_PLAN.md`](DEAL_DOCUMENTS_PLAN.md).

| Phase | What it does | Status |
|---|---|---|
| A. Lease documents | Upload, store and open each lease's PDFs per asset (Leases tab) | ✅ Live |
| B. Lease abstraction | Abstract with Claude, Save abstract, View abstract (§7.24) | ✅ Live |
| C. Review and apply | Apply an abstract to the rent roll (replace or add a unit); rent steps and renewal options drive the cash flow; mismatch flags (§7.25) | ✅ Live (PR #69) |
| D. Fund lease views | Critical dates, risk flags, Excel and printable reports, lease info on the Asset Summary; tenant credit reports and financial statements on each lease (§7.26–7.27) | ✅ Live (PR #70) |
| E. Acquisition documents | New Documents tab: OM, rent roll, T-12, LOI, PSA, final IC memo, acquisition and disposition closing statements, insurance certificates (owner and tenant); the fund's LPA and PPM, also from New fund (fund terms and investment limits) | ✅ Live (PR #71) |
| F. Loan agreement | Loan terms, rate cap, covenants and dates to the Debt tab; executed rate cap confirmations read into the cap schedule (counterparty, strike, dates, premium) | ✅ Live (PR #71) |
| G. Appraisal | Appraised value and cap rate to the Valuation tab | ✅ Live (PR #71) |
| H. Estoppels, CAM, billing and delinquency | Estoppels checked against leases and the rent roll; CAM and billing checked against lease terms; rent delinquency imported from Yardi | ✅ Live (PR #72) |
| I. Asset business plan and budget vs. plan | Business plan per asset (strategy, leasing, capex, financing, exit, milestones, KPIs, photos, map, floor plan by unit) with revisions and PDF export; budget locked at closing; plan vs. budget vs. actual by line | ✅ Part 1 live (PR #73): plan, revisions, budget, actuals, variance, PDF / Excel, fund card. Part 2 built 11/23: photos, Google map, floor plan, demising / combining, actual NOI in Valuation and Sell/Hold |
| Layout (11/23) | Baywise name and tagline, grouped tab bar and renamed tabs, firm-wide header strip, Asset Return target warnings and DSCR, SOFR panel on Debt, fund NAV and interim returns on Portfolio Return, fund type tag (Fund / Separate Account / Joint Venture) | ✅ Built 11/23 |
| J. Underwritten vs. actual | Acquisition underwriting vs. actual and projected results, with the return gap by cause | ✅ Built 11/23: frozen baseline per asset, by-year and returns comparison, IRR gap by cause, fund ranking, Excel and PDF (§7.32) |
| K. Fund plan vs. actual | Fund plan vs. actual capital, deployment, distributions, NAV and returns; on Sell/Hold, change the hold period and see the fund-level impact | ✅ Built 11/23: Fund Plan tab (frozen plan and re-forecasts, plan vs. actual vs. forecast vs. targets, chart, attribution by asset and cause, Excel and PDF); Sell/Hold all-asset hold change, past-term flags, TVPI, DPI by term end, GP promote (§7.33) |
| L. Performance and risk reporting | Quarterly performance report (shareable and internal versions) and an internal-only risk report (concentration by SIC, geography, lender and cap counterparty; fund limits; TI funding heat map; insurance; delinquency; environmental and climate risk); mock (drawn) photos and floor plans for the sample assets; the full Asset Business Plan PDF (photos, floor plan, location, actual NOI, underwritten vs. actual); Asset Return: GP ROE, "GP profit" relabel with a true GP promote row, and projected fee revenue (property and construction management fees by year; the AM fee is the fund management fee) | 🔨 Started 11/23: Asset Return GP rows and fee revenue; the full business plan PDF (§7.32a); drawn sample photos and floor plans; Reports tab with the quarterly report, shareable and internal, issued versions (§7.32b); fund limits with a pre-acquisition check (§7.32c); the internal risk report (§7.32d). TI funding heat map, stress tests, insurance and lease flags (§7.32d). TI actions and change vs. last quarter. Insurance vs. loan requirements (§7.32d) and per-asset investor reports (§7.32b) 11/24. ✅ Complete |
| M. Fund impact modeling and Pipeline | Pipeline tab of deals being watched (manual entry or CoStar / spreadsheet upload, stages Watching to Closed). Add a candidate asset to a fund as a what-if and see the effect on fund returns, capital, mix and limits; Deal Screener and Full Underwrite are the two ways to add a candidate; pipeline report with the top 10 assets; Deal Screener gets a fund picker showing the impact of acquiring the asset, and lists pipeline assets only (Deal Screener is not retired) | ✅ Built 11/23 (complete): Started 11/23: Pipeline tab (§7.35); Deal Screener pipeline-only with Model in fund (§7.36). Portfolio Impact tab (§7.37); pipeline report (§7.35). Portfolio Impact PDF; Update pipeline row from the screener; Add to pipeline from an OM (11/23) |
| N. Portfolio Summary | New Portfolio Summary tab: key dates (launch, final close, investment period end), key terms, and capital raised, deployed and available (plus end of term with extensions, % called and sub line use; PDF and Excel export; links to the tabs that already show performance, the portfolio and dates); all key terms; legal entities (fund, GP, manager, asset companies) with an ownership chart and annual-report dates; uploads for org charts and formation documents; one-page fact sheet | ✅ Built 11/23: Portfolio Summary tab (§7.38) |
| O. Asset and fund setup | New / Edit asset and New / Edit fund buttons; the inputs panel opens only from them | ✅ Built 11/23: New / Edit asset slide-over, New / Edit fund (§7.39) |
| P. Dispositions | Dispositions group: Assets for Sale (whole or partial sales, BOVs, broker, stages, closing and distribution), Offers (every offer received, net proceeds side by side), Track Record (realized results vs. underwriting and marks), Documents; uploads in each tab; Excel and PDF exports | ✅ Built 11/23: Assets for Sale, Offers, Track Record, Sale Documents, Start sale from Sell/Hold, LP / GP split, Excel and PDF, Home lane (§7.43); reading documents in with Claude later |
| Q. Workspace storage | One firm, no workspaces to choose; every change saved record by record (within 2 minutes since 1.1.6; Save changes saves at once); live updates; nothing overwritten when two people edit | ✅ Built 11/22 night (PR #80) |
| R. Leasing | Leasing tab (Asset Management): Leasing Pipeline (leasing prospects) and Rent Comps, with uploads | ✅ Built 11/23: Leasing Pipeline (prospects and renewals, net effective rent, vs. plan), Rent Comps (manual and upload, filters, set market rent), whole-fund view, documents, Excel and PDF, Home items (§7.44) |
| S. Portfolio Debt | Portfolio Debt tab (Portfolio Management): every loan, maturities, rate exposure, covenant certificates | ✅ Built 11/23: loans, maturity ladder, extension tests, refinance planner, rate exposure and caps, lenders, covenant compliance certificates (Excel and PDF), tab Excel and PDF, Home alerts (§7.45) |
| T. Property Management | Property Taxes, Insurance, Property Condition and Service Contracts tabs, linked to Yardi Construction Manager; TI spend by unit, with mock TI actuals on the sample assets | ✅ Built 11/23: Property Taxes, Insurance, Property Condition, Service Contracts (one asset and whole fund, summaries, key dates, uploads, Excel and PDF, findings to the capital plan), Yardi construction upload and TI spend by unit with overrun flags, construction test data, Home items (§7.46) |
| U. Market | Market Data tab: submarket statistics with sources; Return Stress Testing shocks shown in standard deviations, with a simulation of how likely the stressed case is | ✅ Built 11/23: Market group, Market Data tab (submarket statistics by quarter with sources, uploads with remembered columns, trends, asset vs. market, Excel and PDF), Home lane, stress tests in standard deviations with a correlated simulation (§7.47) |
| V. Automated workflow | Approvals and reminders | 🟡 Scoping (11/24): questions on what needs approval, approvers, thresholds, reminders and gating |
| X. Distribution Analysis | New tab, last in Portfolio Management: distributable cash from asset cash (Yardi upload or entered, else the model's projected cash, labelled as projected) and fund cash, after 3 months of asset and 6 months of fund expenses and any sub line repayment the term sheet requires; choose the distribution (LP / GP split per the LPA); projected yield on contributed capital and NAV; last 4 quarters of distributions | ✅ Built 11/23: distributable cash by asset and fund, Yardi cash upload with the projected fallback, sub line rule, LP / GP split per the waterfall, yields, 4-quarter history, proposals and record as paid, Excel and PDF (§7.34) |
| Revert | Revert any change from the change log, restore a deal or fund as of a date, and bring back deleted ones | ✅ Built 11/23: Revert button, Restore as of a date with preview, Recently deleted (§7.41) |
| Z. Dashboard | The page the app opens on | ✅ Built 11/23, reworked 11/24: Actions Needed (Done tracking), Upcoming Events (a year back and ahead), Asset Watch List (plan performance: At Risk / Off Plan), Asset / Due date / Action type / Owner / Status columns, Home in the header (saves first), Functions as area buttons, Setup & Maintenance under Functions (the last Functions area from 1.1.1), Vacant Units (1.1.2; moved to Active Leasing in 1.1.3); follows Select Portfolio (§7.42) |
| Fund picker | "Select Portfolio" dropdown in the header (All funds, or one Fund / SMA / JV) that filters every tab and is remembered for each person | ✅ Built 11/23: header Select Portfolio dropdown; every tab, the header figures and the asset list follow it; remembered on the sign-in (§7.40) |
| Demo firm | A separate Demo firm for the sample fund and test deals, so the real firm holds only real assets; the Sample data menu moves there | ⏸ Skipped for now (user, 11/24) |
| Mock comps | Fictional sales comps and lease comps for each Model Fund I asset, so Comps, valuations and reports show a full set | ✅ Built 11/24 (§7.54) |
| Document Library (11/24) | Library → Documents as a firm-wide library; Documents panels in the workflow tabs (§7.53) | ✅ Built 11/24 |
| Quarterly report summary (11/24) | Watch list (internal version only), change vs. last quarter and issued reports on top of the quarterly report, on screen, in the PDF and in the Excel (§7.32b) | ✅ Built 11/24 |
| Research tab (11/24) | Acquisitions → Research: Comps moved from Asset Management and kept per asset; Third-Party research (PDF or link, with a summary of the assumptions it supports), Excel and PDF (§7.48) | ✅ Built 11/24 |
| More external reports | A few more LP-facing reports, to choose from: LP capital account statements, an ILPA-template quarterly report, an annual report, property-level investor updates, ESG / GRESB data | ⛓ Future release (pick which first) |
| Y. Benchmarking | New tab in Portfolio Management: fund and asset returns vs. NCREIF (property, time-weighted), Preqin and Cambridge Associates (fund vintage quartiles) from your licensed data uploads, and a public market equivalent against the FTSE Nareit Industrial index and a small-bay REIT basket (EastGroup, Rexford, Terreno, STAG) (§7.50) | ✅ Built 11/24; in the quarterly report (internal always, shareable when ticked) 11/24 |
| Acquisition Documents | Acquisitions tab: every acquisition document by deal stage, with a per-deal checklist; loan, rate cap and insurance read-only (§7.51) | ✅ Built 11/24; needs supabase/acquisition_doc_types.sql for the new types (works before it) |
| GP / Operator Economics (11/24) | Finance split into GP Economics and Operator Economics; parties set per portfolio (sponsor, one or more GP parties with capital and promote shares, who is paid each fee, outsourced fees) (§7.55) | ✅ Built 11/24 |
| W. GP Economics | New tab, in the Finance area (11/24): fee revenue by year (the fund management fee, which is the asset management fee, plus property and construction management fees), promote kept separate, GP co-invest returns and GP ROE; firm-wide, by fund and by asset; internal PDF and Excel (§7.49) | ✅ Built 11/24 |

**How phases are delivered.**
- **Scheduling:** phases I–O run in scheduled 5-hour windows (from 11/22, 8:40
  PM Pacific). Phases Q–U run in bundles, one per usage window, each started
  when you say "next bundle":
  1. Q, with you present;
  2. P;
  3. R and S;
  4. T;
  5. U.
  V (automated workflow) is scoped later.
- **Testing:** each phase comes with this manual updated and Node and
  Playwright tests. The tests are kept in the repository and run
  automatically on every pull request.
- **Merging:** each phase goes into a pull request that is merged only when
  you say so.
- **Your data:** CREparser connectors are used to validate only, so your free
  documents are not used. Nothing changes your data until you click to apply
  it.

**What each phase adds**

- **A. Lease documents.** Add a lease with its tenant, rent roll unit(s) and
  PDFs in order (lease, then amendments). Stored privately; viewers read,
  owners and editors change; every change is logged.
- **B. Lease abstraction.** A prompt for a Claude session with the CREparser
  connector produces a validated abstract (67 fields, rent schedule,
  critical dates, risks), each value with its clause, quote and page link.
- **C. Review and apply.** Compare the abstract with the rent roll field by
  field and apply the ones you choose, to an existing unit or a new one.
  Rent steps set the rent while the lease runs; renewal options decide
  renewals when the option rent is at or below market.
- **D. Fund lease views.** Every deadline and risk flag across the fund,
  with exports, and lease status on the Asset Summary. Each lease also gets
  a Tenant credit section for credit reports and tenant or guarantor
  financial statements (owners and editors only), with key figures and
  flags for stale statements and falling credit.
- **E. Acquisition documents.** Each document's key figures shown beside the
  model and applied by choice; the IC memo gives approved vs. current and a
  conditions checklist; closing statements set the actual cost basis and
  the realized sale. The fund's LPA and PPM, uploaded when you create a fund
  (New fund) or later, are read for the fund terms (fees, preferred return,
  promote, term, investment period) and the investment limits, which you
  review and apply one by one. Insurance certificates (the owner's policies
  and each tenant's) are checked against lease and loan requirements, with
  expiry dates tracked.
- **F–H.** Loan agreements and executed rate cap confirmations (each cap's
  counterparty, strike, dates and premium replace the modeled ones on the
  Debt tab, checked against the loan's cap requirement), appraisals, estoppels and CAM reconciliations
  read the same way and checked against the model and the leases. Phase H
  also imports Yardi's monthly aged delinquency report: arrears by tenant
  in 30, 60, 90, 180 and over-180-day buckets, delinquency % by asset and fund,
  a fund total of all amounts owed by aging bucket, default and cure terms, and
  deposit and guarantor coverage.
- **I. Asset business plan.** A business plan for each asset (thesis,
  leasing, capital, operating, financing and exit plans, milestones, KPIs and
  risks), with your asset photos, a location map and a floor plan showing
  each unit with its size, tenant and status. Demising a unit into smaller
  units (or combining units) is planned once and flows through the capital
  plan (cost, downtime), the leasing and operating plan (new units, rents,
  recoveries, operating costs) and returns (yield on cost). The plan at
  closing is
  revision 1; any change to the asset while
  it's held creates a new revision, so no revision is ever overwritten.
  Export any revision to PDF.
- **I–K.** Track each asset's budget, each deal's underwriting and the
  fund's plan against actual results, with variances explained.
- **L. Performance and risk reporting.** A quarterly performance report in
  a shareable version (to post to your investor portal) and an internal
  version with more detail, plus an internal-only risk report: lease
  rollover, tenant concentration and credit, industry (SIC) concentration
  by asset and for the fund, geographic concentration for the fund (state
  and metro, with a map), each against the fund's limits from the LPA and
  PPM (actual vs. limit, headroom, breaches, and a check on pipeline deals
  before purchase), lease risk flags, insurance gaps and expiries, debt
  maturities and covenant cushions, debt concentration by lender, rate cap
  counterparty exposure (notional and market value by the institution that
  wrote each cap, ratings against loan requirements), a TI funding heat map (whether each
  asset's TI is covered by its loan's TI facility and draw test, its own
  cash flow, the sub line or a capital call, quarter by quarter, with
  what-if actions), valuation sensitivity, budget and
  underwriting variances, stress tests and a watch list. Investor records,
  capital accounts and notices stay in your CRM and investor portal.
- **M. Fund impact modeling.** Add one or more candidate assets to a fund as
  a what-if (nothing changes until you choose Add to fund) and see the fund
  with and without them: net and gross IRR, multiple, promote, capital
  calls and dry powder, NOI and yield, leverage, concentration and fund
  limits. In the Deal Screener you can pick a pipeline asset (Model in
  fund) and model its effect on the fund, against owned assets only or owned
  plus the other pipeline assets, without changing the pipeline deal unless
  you save back. A **pipeline report** (PDF and Excel) summarizes the
  pipeline by stage, capital needed against dry powder and its effect on
  the fund, with the top 10 assets (ranked by price, or another measure
  you choose). Compare candidates and find the highest price that still meets
  the fund's target. Modeling only: scenarios never change your actual
  data. Each scenario is named and saved; a saved version is never
  overwritten, and any change creates a new version. Every version exports
  to Excel and PDF, marked "Scenario — not actual". Deal Screener
  becomes the quick way to add a candidate here, and the separate Quick
  Underwrite tab is then retired (deals and results unchanged).