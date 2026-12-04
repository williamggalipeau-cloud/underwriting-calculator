# Decisions by the user, night of 12/4 (for 1.3.3.5.2 and after)
- Sample market data rebuild (assets take rent, growth, caps, comps from the firm's upload): OUT of 1.3.3.5.2, own release after it, written design approved first. ("Ok with your recomendation on the sample assets")
- E38 WALT: target stays as of closing; comparison uses target less time since closing. ("2 ok")
- E42 cost basis: capital actually paid, loan drawn to match; own item after 1.3.3.5.2. ("go with your recommendation. That's the correct accounting treatment.")
- E32: raise sample commitments to $85M (joint venture) and $30M (separate account), regenerate sample agreements. ("1 agree")
- E33 detail: a repayment entered is taken off the untagged cover first. ("2 that's correct")
- OK to merge 1.3.3.5.1, 1.3.3.5.2, 1.3.3.5.3 when ready, if no decision is needed.
- Review rule: skip a fourth review only if the third finds no wrong figure and nothing wrong in the release's own items.
- Cheaper models for reviews (Opus chosen by Claude); accounting review standing rule (AGENTS.md).

# Decisions by the user, 12/4 (the session that finished 1.3.3.5.2)
- E44, a lease past its end date with none after: "Vacant from the end date". Not built in 1.3.3.5.2 (it empties most of two sample portfolios until the sample carries renewals): its own release, 1.3.3.5.2.1.
- E55, the hold of a sold asset: "To the sale date" (as built).
- Sample sale prices (D1) and the part sale: "Both later".
- Dry powder with and without a capital record: "One figure, record first" (1.3.3.5.3).
- Not asked, built as recommended and shown in the release notes: E40's four budget line labels, the load rules in lib/sampleRefresh.js.
- Ideas for later: Quarterly Valuation Committee Memo, Valuation under Finance (1.3.3.8); Property Condition renamed Maintenance Expenses (with 1.3.6).
