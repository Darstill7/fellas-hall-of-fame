# The Fellas — Project Master Plan

Last reviewed: 2026-12-03
Owner: Commissioner
Production baseline: e9c1259511aaa5bdc550fd109b9bdcca523b4de7 (PR #345)
Production certification: 24/24 pull-request workflows; 8/8 main-branch workflows, including Pages parity and live weekly parity.
Live site: https://darstill7.github.io/fellas-hall-of-fame/

## Mission and product boundaries
The Fellas is the league's official sports-media, competitive intelligence and historical home. Sleeper remains the primary place to manage lineups, transactions and live scores. Prioritize homepage and manager franchise hubs; navigation should be as intuitive as Sleeper. Complete the private league product before generalizing to arbitrary Sleeper leagues. Public keeper research is factual; no private lineup/keeper strategy or league-wide speculative keeper value rankings.

## Operating rules
- One authoritative central data hub; versioned generated projections only. No independent handwritten statistical copies. Preserve source receipts, source scope, identity mappings and coverage limitations.
- Do not fabricate missing historical evidence or recalculate already-certified history unnecessarily. Preserve commissioner rulings, including voided draft-pick trades and cumulative losers-bracket punishment scoring.
- Current-season displays must carry the finalized week and accurately distinguish live observations from completed-week results.
- Maintain production on main; one coherent integration branch per active workstream. Compare old branches against current production before recovering individual files. Never merge stale projections wholesale or delete unique research.
- Development: run affected checks first; integration: certify all affected consumers; release: full appropriate production gate and Pages parity. Never waive failing required checks or claim a deployment from merge alone. Prefer isolated push-triggered development checks and avoid repeated unrelated full-suite runs.
- Change this plan as work is completed. Each item needs a concrete acceptance test, source/coverage evidence, and PR or issue reference. Status vocabulary: certified, in progress, pending, evidence-limited, deferred. A successful merge is not equivalent to live verification.

## Certified production baseline
- League HQ, five-tab navigation, personalized homepage and ten franchise hubs: PR #345, full Chromium/WebKit and independent visual certification.
- Manager chapters, records, achievements, record watch, manager directory, archive and league navigation: production checks passed; detailed branch reconciliation still required.
- Week 12 2026 standings and matchups, playoff bounds, historical central DB, punishment correction and record-book coverage: certified production checks. Scope is not proof that every downstream consumer is current.
- Trade Museum: centralized candidate grade and receipt machinery exists, but historical grading is not complete/official. Preserve evidence-limited and withheld assessments. Do not declare complete based on UI alone.
- Publications: Tuesday Hangover and Weekly Shitter frameworks; preserve editorial voice, broken-records section and verified claims.

## Active roadmap
| ID | Priority | Workstream | Status | Acceptance criteria |
|---|---|---|---|---|
| R1 | P0 | Repository reconciliation | In progress | Every open PR and relevant branch classified with ancestry, file-level evidence, retained functionality, dependencies and disposition; no loss of unique evidence. |
| D1 | P0 | Central data dependency audit | Pending | Inventory each production consumer; remove stale hardcodes and independent statistical projections; record generated dependencies and validate weekly updates end to end. |
| C1 | P0 | CI efficiency | Pending | Change-scoped targeted checks, safe escalation on shared dependencies, mandatory final certification, no duplicate or silently skipped required checks; document timing and release health. |
| P1 | P1 (time-sensitive) | Postseason | Pending | Verify Week 13/14 clinches, seed/tiebreak assumptions, playoff and Shitter Bowl brackets, records, cumulative punishment, final awards and 2026 archive with source-backed tests. |
| E1 | P1 | Calendar-aware editorial homepage | Pending | Merge only verified unique changes from experience/editorial-rhythm-v1 onto current main; test each weekday and Eastern time boundaries; preserve published links and clean UX. |
| T1 | P2 | Trade Museum completeness | Evidence-limited | Resolve receipt/grade coverage, scoring lineage, voided picks and historical evidence gaps; publish grades only when warranted; compare grade summaries against canonical receipts. |
| R2 | P1 | Record ownership and expansion | In progress (research recovered) | Unify record ownership and coverage, eliminate stale week references, add evidence-backed categories with certified fixtures and record-watch behavior. |
| G1 | P3 | Generic Sleeper league product | Deferred | Not until Fellas is complete; design separate schema and tenancy after commissioner approval. |

## Unfinished research recovery (commissioner priority)
Recover completed research and unfinished features as part of reconciliation, not just branch cleanup. Record expansion beyond 44 is the first concrete case. See [record research recovery](docs/record-research-recovery.md). Recover definitions, algorithms, evidence and tests; generate results from current central facts, never publish old research snapshots as current records. Apply this rule to other workstreams as well.

## Reconciliation workflow
1. Snapshot all open PRs and branches against current main; include exact head SHAs and comparison date.
2. Categorize: ancestor/identical, content-equivalent candidate, diverged unique work, superseded, blocked/evidence-limited, or active. Ancestry alone does not prove retained functionality.
3. Compare changed files, check current production equivalents, recover only required unique work, and validate regressions. Link receipts and issue references.
4. Record disposition and approval/evidence before closing PRs; preserve branch refs for historical material. No destructive cleanup during initial audit.
5. Refresh the roadmap and prioritize time-sensitive postseason work alongside foundational maintenance.

## Weekly operating cadence (America/Indiana/Indianapolis)
- Monday: weekend storylines and upcoming stakes.
- Tuesday: finalized week import, validate standings/records/transactions, Tuesday Hangover and broken records.
- Wednesday: waivers run 1:05 PM ET; transactions can occur anytime. Preserve live observations separately until weekly certification.
- Thursday: Weekly Shitter.
- Friday: rivalries, clinches and playoff implications.
- Saturday: historical features.
- Sunday: matchup stakes and record watches.
- Daily automated production/CI health check; investigate failures and prevent stale data publication.

## Decision log
- 2026-12-03: PR #345 fully certified, merged and verified live; visual release precedes cleanup.
- 2026-12-03: targeted test iterations validated the native fragment navigation fix; retain comprehensive release certification while minimizing repeated unrelated checks.
- 2026-12-03: initial reconciliation is non-destructive; no old PRs closed or branches deleted until retained functionality and unique content are reviewed.

## Evidence and navigation
- Reconciliation inventory: docs/project-reconciliation-inventory.md (updated in this maintenance workstream).
- Production PR: https://github.com/Darstill7/fellas-hall-of-fame/pull/345
- Canonical main certification: https://github.com/Darstill7/fellas-hall-of-fame/actions/runs/47131153974
- Live parity: https://github.com/Darstill7/fellas-hall-of-fame/actions/runs/47131154107
- Pages parity: https://github.com/Darstill7/fellas-hall-of-fame/actions/runs/47131154038
