# GM grades V1 preview

Use `await loadLeagueData('gmGradesPreview')` from assets/league-data.mjs. The opt-in projection covers the 2025 and 2026 regular seasons. No existing GM report consumes this key. Preview data on a published static site would be readable by visitors even without a navigation link. Review before merging.

Run `node scripts/test-gm-grades-v1.mjs` from the repository root with Node 22 or newer. Tests fetch repository data through the real loader offline. The regression expectations come from the December 23 validation run. Production code contains no manager report cards.

## Source contract

The central loader supplies draft receipts, acquisitions including the reviewed GM supplement, trade museum transfers and player starts in cents. Every start is assigned once to a manager and player within an ownership window. The loader rejects mismatched coverage, missing keeper weeks and unmatched transfers. A grade is a derived projection and does not update its sources.

The versioned evidence file supplies data absent from the projections. It is a frozen research input from the December 23 historical validation, with these conventions.

- roundCost gives modeled capital by round. reference holds the fixed mean and population standard deviation from the original two-year baseline for draft, keeper and pickup categories. Recompute only during deliberate recalibration.
- positions and market use Sleeper IDs. Market is the 2025 archived half-PPR mock ordering or 2026 preseason FantasyPros order. Null prices receive no draft-day advantage. These are proxies for prices at keeper lock. No extra fee for hypothetical alternatives is included.
- keeperGames contains weekly points while initially controlled, including bench games. Zero is neutral for independent performance. The starter ledger supplies lineup credit separately.
- closed maps acquisition/player to [last controlled week, sale ID or null]. The initial acquisition key is draft. Other acquisitions use Sleeper transaction IDs. A missing close means retained through Week 14. Week zero indicates a preseason exit. Start weeks are lower-bounded by the Tuesday containing the receipt date. Same-week ownership uses the reviewed closing week, not kickoff timestamps. excluded omits a post-season waiver tagged Week 14.
- trades maps transaction/player to [market price, equivalent draft slot for the seller]. Missing prices omit the market component for that deal. The seller slot is derived from trade-date positional rank against the preseason order. A missing equivalent slot has zero premium.
- injuries lists three research cases with assumed event weeks. No automatic inference is made about other injuries. expected supplies count checks.

## Scoring

Weekly value is points above the average of the bottom third of starters at the position, rounded up in count. Defenses use the average of the fifth and sixth ascending scores, including the nine-defense Week 12 case. The fixed positional rule reproduces the validated baseline.

Drafts use 10% market and 90% ownership value. Short windows reduce confidence. Trade-day appreciation or depreciation on unused capital counts at half strength for ordinary picks. Drops lose remaining capital. Rounds 11–15 floor losses at 8, 5, 3, 1 and 0. Unused, untraded rounds 13–15 are neutral. A qualifying controlled injury reduces the remaining loss by 10%.

Keepers retain the original 35% market component and full exit adjustment, with a 40% adjustment for available performance versus actual lineup value. Only the slot fee uses the adjusted board. Remove other keepers from market order, skip their committed picks, then charge half a unit per pick over a ten-pick reach, capped at ten.

Trades use normalized production differences (70%) and available market comparisons (30%), including priced resales. Missing prices are disclosed. Additions score weekly value less the calibrated FAAB cost. This version does not value draft-pick or FAAB transfers as trade assets.

Reports weight draft, keeper, trade and pickup 40/20/20/20. With no trades, divide the remaining weights by 0.8. Letter boundaries use nearest integer scores before display rounding. The seasons array contains reports, individual acquisition receipts, tradeSides and coverage. Use tradeSides to explain trade grades.

## Release limits

Refresh the evidence together with any revised ownership, prices, keeper games or roster history. Count checks cannot detect every change to the underlying inputs. Reconcile new inputs with provider transactions before updating regression expectations. Earlier years lack equivalent keeper evidence. No weekly refresh, historical extrapolation or automatic publishing is enabled.

## Report preview

Serve the repository over HTTP and open `analytics/gm-report.html`. The draft branch links the report from More → Manager analytics, related pages and each supported manager’s GM panel. The selected manager and supported seasons carry through to the report. The legacy profile grade and V1 preview remain separate. It combines the projection with the central season guide for standings, and uses verified season endings only for final placements. The Method tab documents scoring, awards and tendency thresholds. Records cover graded seasons only. The page does not alter any grade.

Run `node scripts/test-gm-insights.mjs` alongside the grading regression suite. The visual gate covers the report in Chromium and WebKit.

## Rankings and profiles

The Rankings view compares overall, draft, keeper, trade and pickup scores. On desktop each category heading sorts the table. On mobile the rank selector keeps the active grade, score and rank in one row. Managers without a trade appear unranked below scored managers. Profile links retain the season and ranking category. Select a category on the individual grade table to inspect the underlying decisions.

The franchise GM panel shows the season grade and all four category grades for 2025 and 2026. Its older lineup production comparison remains separately labeled. Earlier seasons and career mode retain their existing calculations.
