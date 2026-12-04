# Open PR reconciliation inventory — 2026-12-03

This is a preliminary disposition of all 71 open pull requests, not authorization to discard evidence. No PR is considered closed until the closure is confirmed. Original baseline: 96 open; 26 closed; one new reconciliation PR. Main baseline e9c1259511aaa5bdc550fd109b9bdcca523b4de7. Every candidate needs file-level comparison, preservation of unique data, and validation of surviving functionality. Do not delete branches before provenance is durably preserved on main. No historical statistics may be hardcoded in production.

## Close after redundancy verification (14)

Confirm current main implements or supersedes original behavior; preserve any unique evidence.

| PR | Title | State |
|---|---|---|
| [#124](https://github.com/Darstill7/fellas-hall-of-fame/pull/124) | Release: unified Hall of Fame manager profiles on current championship + Recordholders main | Proposed |
| [#121](https://github.com/Darstill7/fellas-hall-of-fame/pull/121) | Homepage launch polish: destinations first on desktop, manager finder first on mobile | Proposed |
| [#101](https://github.com/Darstill7/fellas-hall-of-fame/pull/101) | Simplify first-visit navigation on Home and Rivalries | Proposed |
| [#100](https://github.com/Darstill7/fellas-hall-of-fame/pull/100) | Add 44 verified league records and signature portfolios for all ten managers | Proposed |
| [#99](https://github.com/Darstill7/fellas-hall-of-fame/pull/99) | Add verified postseason records across Record Book and every manager profile | Proposed |
| [#87](https://github.com/Darstill7/fellas-hall-of-fame/pull/87) | Make manager record books easy to navigate on mobile | Proposed |
| [#86](https://github.com/Darstill7/fellas-hall-of-fame/pull/86) | Restore mobile report-card navigation and source-backed career record links | Proposed |
| [#82](https://github.com/Darstill7/fellas-hall-of-fame/pull/82) | Polish flagship Records and Report Card mobile experience | Proposed |
| [#80](https://github.com/Darstill7/fellas-hall-of-fame/pull/80) | Completed-season launch polish: 2020–2025 (reconciled) | Proposed |
| [#44](https://github.com/Darstill7/fellas-hall-of-fame/pull/44) | Add source-backed career Legacy OVR to report cards and clarify 2026 cutoffs | Proposed |
| [#191](https://github.com/Darstill7/fellas-hall-of-fame/pull/191) | Refresh Advanced Metrics from current canonical week and preserve Week 6 as archive | Proposed |
| [#227](https://github.com/Darstill7/fellas-hall-of-fame/pull/227) | Release premium Franchise Timeline Phase 2 on verified Week 9 base | Proposed |
| [#228](https://github.com/Darstill7/fellas-hall-of-fame/pull/228) | Connect franchise season chapters to verified championship and record archives | Proposed |
| [#282](https://github.com/Darstill7/fellas-hall-of-fame/pull/282) | Manager profiles 2.1: canonical career pulse and historical rivalry quick-read | Proposed |

## Archive and close (10)

Preserve unique receipts, scripts, review notes and provenance; verify current canonical parity where relevant; do not deploy obsolete snapshots.

| PR | Title | State |
|---|---|---|
| [#1](https://github.com/Darstill7/fellas-hall-of-fame/pull/1) | CI validation: run complete canonical history and browser gate | Proposed |
| [#41](https://github.com/Darstill7/fellas-hall-of-fame/pull/41) | Review Week 8 verified matchups and recap before canonical import | Proposed |
| [#236](https://github.com/Darstill7/fellas-hall-of-fame/pull/236) | Review Sleeper 2026 Week 10: five final matchups (staging only) | Proposed |
| [#304](https://github.com/Darstill7/fellas-hall-of-fame/pull/304) | Rehearse commissioner-approved Week 11 canonical import in read-only CI | Proposed |
| [#201](https://github.com/Darstill7/fellas-hall-of-fame/pull/201) | Add verified Week 9 rivalry receipts for all 45 current-manager pairings | Proposed |
| [#231](https://github.com/Darstill7/fellas-hall-of-fame/pull/231) | Record Book 2.0 — mobile-first manager portfolio and searchable museum preview | Proposed |
| [#233](https://github.com/Darstill7/fellas-hall-of-fame/pull/233) | Research: Greatest Trade Architects historic PAR and 2026 audit | Proposed |
| [#315](https://github.com/Darstill7/fellas-hall-of-fame/pull/315) | Homepage 4.5 — compact data layer and zero-cost performance | Proposed |
| [#287](https://github.com/Darstill7/fellas-hall-of-fame/pull/287) | Refresh existing 2026 Trade Museum starter production through finalized Week 10 | Proposed |
| [#285](https://github.com/Darstill7/fellas-hall-of-fame/pull/285) | Recover missing 2026 trades: source-backed six-ID commissioner review queue | Proposed |

## Retain as active (11)

Consolidated workstream owner or active review/staging gate; review dependencies before merge.

| PR | Title | State |
|---|---|---|
| [#347](https://github.com/Darstill7/fellas-hall-of-fame/pull/347) | Repository reconciliation: preserve historical record research before central integration | Proposed |
| [#346](https://github.com/Darstill7/fellas-hall-of-fame/pull/346) | Review independent Sleeper transactions and waiver receipts | Proposed |
| [#332](https://github.com/Darstill7/fellas-hall-of-fame/pull/332) | Central database P0 integration: shared access, achievements and trade research gates | Proposed |
| [#328](https://github.com/Darstill7/fellas-hall-of-fame/pull/328) | Phase 5.3.3–4: independent historical baseline and CI guard | Proposed |
| [#327](https://github.com/Darstill7/fellas-hall-of-fame/pull/327) | Fellas editorial standard and championship journalism refinement | Proposed |
| [#310](https://github.com/Darstill7/fellas-hall-of-fame/pull/310) | Reusable publication evidence gate — phase 1 | Proposed |
| [#300](https://github.com/Darstill7/fellas-hall-of-fame/pull/300) | Weekly Shitter Editorial Intelligence — verified research and commissioner notebook | Proposed |
| [#276](https://github.com/Darstill7/fellas-hall-of-fame/pull/276) | Trade Museum 2.0: mobile editorial entryway, manager filters and shareable receipts | Proposed |
| [#273](https://github.com/Darstill7/fellas-hall-of-fame/pull/273) | Website freshness registry and fail-closed weekly publication gate | Proposed |
| [#271](https://github.com/Darstill7/fellas-hall-of-fame/pull/271) | Tuesday-to-live: commissioner-approved weekly release with end-to-end rehearsal and Pages parity | Proposed |
| [#303](https://github.com/Darstill7/fellas-hall-of-fame/pull/303) | Review next Sleeper week before canonical ratings refresh | Proposed |

## Consolidate and close (36)

Port only unique evidence, calculations, safeguards or features to the appropriate active owner; certify and close original.

| PR | Title | State |
|---|---|---|
| [#331](https://github.com/Darstill7/fellas-hall-of-fame/pull/331) | Central data hub: derive manager rivalry coverage from ledger | Proposed |
| [#329](https://github.com/Darstill7/fellas-hall-of-fame/pull/329) | Fix mobile archive journey for League HQ navigation | Proposed |
| [#326](https://github.com/Darstill7/fellas-hall-of-fame/pull/326) | Plain-language UX audit: HQ, Franchise, League Center and Record Book | Proposed |
| [#318](https://github.com/Darstill7/fellas-hall-of-fame/pull/318) | Version 5.2 — Unified record ownership | Proposed |
| [#299](https://github.com/Darstill7/fellas-hall-of-fame/pull/299) | Manager Profiles 4.7 — mobile usability and performance | Proposed |
| [#298](https://github.com/Darstill7/fellas-hall-of-fame/pull/298) | Manager Profiles 4.6 — Franchise Legends and anthology | Proposed |
| [#297](https://github.com/Darstill7/fellas-hall-of-fame/pull/297) | Manager Profiles 4.5 — records, achievements and Record Watch | Proposed |
| [#296](https://github.com/Darstill7/fellas-hall-of-fame/pull/296) | Manager Profiles 4.4 — rivalry intelligence | Proposed |
| [#295](https://github.com/Darstill7/fellas-hall-of-fame/pull/295) | Manager Profiles 4.3 — interactive franchise timeline | Proposed |
| [#294](https://github.com/Darstill7/fellas-hall-of-fame/pull/294) | Manager Profiles 4.2 — personalized season intelligence | Proposed |
| [#293](https://github.com/Darstill7/fellas-hall-of-fame/pull/293) | Manager Profiles 4.1 — verified Front Office headquarters | Proposed |
| [#292](https://github.com/Darstill7/fellas-hall-of-fame/pull/292) | Verify Record Book compatibility with certified historical projections | Proposed |
| [#291](https://github.com/Darstill7/fellas-hall-of-fame/pull/291) | Research: reconcile 2023 trade PF with Evans and Koble historical ownership | Proposed |
| [#290](https://github.com/Darstill7/fellas-hall-of-fame/pull/290) | Research: audit 2024 receiving-player trade PF including postseason starts | Proposed |
| [#289](https://github.com/Darstill7/fellas-hall-of-fame/pull/289) | Research: independently audit 2025 traded-player starter PF and original draft attribution | Proposed |
| [#286](https://github.com/Darstill7/fellas-hall-of-fame/pull/286) | Commissioner review: six 2026 trade receipts and raw Sleeper evidence through Week 11 | Proposed |
| [#284](https://github.com/Darstill7/fellas-hall-of-fame/pull/284) | Trade source safety: certify every received player ID against Sleeper directions | Proposed |
| [#283](https://github.com/Darstill7/fellas-hall-of-fame/pull/283) | Manager Directory 2.0: verified career comparisons and sorting | Proposed |
| [#281](https://github.com/Darstill7/fellas-hall-of-fame/pull/281) | Mobile entryway integrity: source-backed links and accessible page landmarks | Proposed |
| [#280](https://github.com/Darstill7/fellas-hall-of-fame/pull/280) | Integration rehearsal: pin approved staging SHA across weekly and Trade Museum releases | Proposed |
| [#274](https://github.com/Darstill7/fellas-hall-of-fame/pull/274) | Unified release-health report: source coverage, GitHub PR checks, staging and Pages status | Proposed |
| [#272](https://github.com/Darstill7/fellas-hall-of-fame/pull/272) | Weekly commissioner review: five scores, standings changes, record holders and release checklist | Proposed |
| [#270](https://github.com/Darstill7/fellas-hall-of-fame/pull/270) | Record Book 2.0: compare manager record portfolios side by side | Proposed |
| [#234](https://github.com/Darstill7/fellas-hall-of-fame/pull/234) | Editorial wayfinding overhaul: manager chapters, Record Book guide, Trade Explorer orientation | Proposed |
| [#230](https://github.com/Darstill7/fellas-hall-of-fame/pull/230) | Record Book 2.0: reconstruct all statistical manager rankings and validate historical records | Proposed |
| [#229](https://github.com/Darstill7/fellas-hall-of-fame/pull/229) | Audit: guarded 2020–2021 Week 14 canonical record migration | Proposed |
| [#209](https://github.com/Darstill7/fellas-hall-of-fame/pull/209) | Complete all 10 manager Record Book portfolios with full 44-category historical rankings | Proposed |
| [#208](https://github.com/Darstill7/fellas-hall-of-fame/pull/208) | Build one source-backed results registry for Record Book and manager portfolios | Proposed |
| [#206](https://github.com/Darstill7/fellas-hall-of-fame/pull/206) | Research: seeded playoff upsets and elimination records across all ten Fellas title brackets | Proposed |
| [#205](https://github.com/Darstill7/fellas-hall-of-fame/pull/205) | Research: historic collapses, late-season slides and playoff disappointment records | Proposed |
| [#204](https://github.com/Darstill7/fellas-hall-of-fame/pull/204) | Research: 14 season-turnaround and playoff-resilience records with weekly receipts | Proposed |
| [#202](https://github.com/Darstill7/fellas-hall-of-fame/pull/202) | Research: shared Record Book and manager-profile registry with 11 candidate categories | Proposed |
| [#198](https://github.com/Darstill7/fellas-hall-of-fame/pull/198) | Research: Phase 1 expansion of Fellas record book | Proposed |
| [#170](https://github.com/Darstill7/fellas-hall-of-fame/pull/170) | Add verified Scoring Streaks record book | Proposed |
| [#112](https://github.com/Darstill7/fellas-hall-of-fame/pull/112) | Make Franchise Timeline useful: trade sides, contextual +/−, and clean weekly results | Proposed |
| [#103](https://github.com/Darstill7/fellas-hall-of-fame/pull/103) | Make manager trades understandable: counterparties, assets and evidence gaps | Proposed |

## Consolidation owners

- #347: record research #198, #202, #204–206, #208, #209, #230, #318, #270, #292 and #170; preserve preview #231.
- #332: manager HQ #293–299, rivalry #331, directory #283, UX #326/#234, historical timeline #112; use existing main when already implemented.
- #346 and #276: trade source review #284–291, #103; retain raw receipts and research qualifications.
- #271/#273: release checks #272, #274, #280, #281, #329; retain exact reviewed SHA and Pages parity.
- #328: independent baseline #229; verify source and tests.
- #327/#310/#300: editorial accuracy and production research integration.

## Closure gate

Record original head SHA, changed paths, unique evidence status, replacement path/commit, and validation outcome before closure. Preserve any unintegrated artifact in a hash-verified evidence archive. Original branches remain until the replacement/archive is merged and verified. Research marked provisional remains provisional. This inventory does not approve publication of recovered records.

## Historical research consolidation — certified handoff

Central historical database validation run 47199553413 passed at 0f31b3008cb51e73f22a38a5928b170ef25e1dac. All 104 original research artifacts from the eight PRs below are preserved with original Git blob hashes in data-integrity/research-recovery/record-research-*.json, loaded into central evidence and independently verified. The original research drafts can be retired as redundant active work, with remaining implementation tracked here and in #347. Closing is not publication, production merge, or branch deletion.

| Original PR | Certified handoff | Outstanding production requirement |
|---|---|---|
| #198 | Phase 1 source archive and recovered candidate engine | Review semantic duplicates and eligibility |
| #202 | Shared weekly/rivalry candidate calculations | Publish only through common registry |
| #204 | 14 turnaround definitions | Publication and overlap review |
| #205 | 11 collapse definitions | Publication and overlap review |
| #206 | 10 playoff definitions | Validate seed scope before publication |
| #208 | Original registry source archive and candidate ownership index | Unified official/held registry and full portfolio projection |
| #230 | Original full ranking and heartbreak research archive | Preserve complete incumbent rankings and candidate eligibility |
| #318 | 62 original artifacts plus central candidate/player/ownership evidence | Final 12 acquisition definitions not yet integrated; retain schedule, player directory/Hall research and all preview features for explicit disposition |

All eight original branches must be retained until the archive is merged and certified on main. #347 remains responsible for publishing only approved records, producing the central website projection and explicitly resolving outstanding research before final closure. No provisional results are official merely because a source PR is closed.

## Record Book preview retirement and Manager HQ consolidation

- #231: all 7 original preview artifacts preserved in obsolete-staging-231-part*.json; #270: all 5 original comparison artifacts preserved in obsolete-staging-270-part*.json. Central historical database certification passed at 3607dc84362b932cb68a0e2f60b414b77382beb0, run 47204142540. The surviving production Record Book and merged #260 provide comparison/discovery foundations. #347 retains the obligation to implement full ranked manager portfolios, former-manager eligibility, published versus provisional filters, research evidence panels, rank/value comparisons and missing-category handling through a single central projection. Do not publish old preview JSON or imply held candidates are official.
- #293–299: closed as superseded by merged #311; main data-integrity/manager-profiles-4-integration.md explicitly records feature source 04cfcc8f7629143a82e98a1fba4f24adebf3f119. Production modules and shared profile mounts survive. Front Office remains NOT_PUBLISHED: retain approved central scoring/receipt publication requirement under #332/#346/#347. Original branches retained.

## Release pipeline consolidation handoff

Original artifacts for #272 (5), #274 (6), #280 (12) are preserved as inert hash-verified archives; central DB certification passed at dc0421d3121cb5bf947961d3423254fc74623649, run 47206506275. These PRs may close as redundant active branches, not as completed production features. #271 and #273 own the implementation and #347 preserves source evidence. Required before final release: deterministic commissioner review of five scores and all ten standings, pre/post week records and precise approved source SHA (#272); exact-head read-only release health report with staged/live distinction, required workflow and Pages parity status and no hardcoded legacy PR inventory (#274); pinned raw trade and score staging SHA checks, rejection of branch drift, negative tests, and disposable integrated browser/release rehearsals (#280). Preserve current production weekly approval checks. Do not merge archived old workflows or stale snapshots directly. Original branches retained until integration is certified on main.

## Historical trade audit recovery

#290 (17 artifacts) and #291 (30 artifacts) archived with original source SHA and blob hashes. Independent replay and source/identity checks remain required before altering trade grades or historical scores. Preserve 2023 Evans/Koble roster identities, voided draft-pick rule and transaction-week boundary distinctions; use #346/#347 for final integration. Original branches remain open pending archive certification and handoff.

## Record and trade research retirement handoff

- #233: all 11 original artifacts certified at 24c758b901b11816e73b75e18e80df374fec0097, central DB run 47207344590. Preserve old PAR, positional sensitivity, original 44-trade reconstruction, passports and excluded-trade evidence as research only. #346/#347/#276 must reconcile methodology against locked receipts and current grading rules; no stale PAR result becomes official by closing this draft.
- #170: both original files archived. Recover a dynamic scoring-streak view from verified weekly results, explicit regular/postseason scope and historical identity coverage. Strict greater-than thresholds, cross-season eligibility and schedule gaps require independent tests; do not publish the Week 8 snapshot.
- #209: all six original files archived. #347 must recover full population rankings across original categories, tie-aware competition ranks, explicit noneligibility, manager identity and evidence links, never simply use truncated leaderboard entries.
- #292: both original files archived. #347/#332 must preserve precise completed-week cutoff validation, duplicate-manager rejection, meaningful source-failure diagnostics and browser console reporting in the shared data architecture.

#170/#209/#292 remain open until archive certification and explicit retirement. Original branches retained until central integration is merged. All archived code is inert evidence, not production input.

## Central data and trade validation consolidation

#170/#209/#292: central DB certification passed at 3796107069bf48790ee562701ab053ee1fd1bdcd (run 47208269449). Retire these three original research/compatibility branches; outstanding requirements remain in the preceding handoff. #284: all nine original changed artifacts preserved; #271/#346 must reconcile complete received-player ID coverage, recipient/donor distinction, multi-team transfers, owner identity, alphabetic IDs and defenses, FAAB, prohibited picks, participant drift, approval, dry-run no-write and original negative tests. Main numeric-only validation is not proof of full coverage. #331: all 28 original changed artifacts preserved; #332 owns remaining shared-consumer migration, verify current main modules and exact-source registry instead of replacing newer modules with historical copies. Dynamic manager rivalry coverage already exists on main. Both #284/#331 remain open pending archive certification. No old generated results may be promoted as official. Original branches retained.

## Commissioner-approved recovered feature roadmap — 2026-12-03

The commissioner explicitly confirmed all six recovered acquisition projects should be completed, not merely archived. They are required future deliverables, not optional retired experiments. Consolidate implementation into the existing central architecture before closing the master reconciliation work. Original #289 research and prototypes are evidence/design references, never an independently maintained production statistical source.

| Feature | Required central data / functionality | Publication gate |
|---|---|---|
| Acquisition Hall of Fame | Cross-method acquisition receipts, receiving-roster starter production, eligible draft/waiver/trade achievements, traceable ranked records | Verified identity, ownership, scope, ties and evidence links; no unsupported causal claims |
| Draft Room | Original picks and IDs, manager/season/position filters, keeper distinction, draft slot and peer comparisons, realized starter returns | Original draft attribution, coverage, keeper eligibility and comparable baselines; no name-only grades |
| Front Office | Per-manager career and current-season roster construction, draft, trade, waiver and FAAB performance | Explicit source coverage; approved scorecards; distinguish unavailable from zero; retain NOT_PUBLISHED until certified |
| Player Encyclopedia | Player-level Fellas history by season/manager, verified starts, points, acquisitions and ownership windows, search and evidence | Stable player IDs; distinguish observed roster/start evidence from continuous ownership; historical gaps disclosed |
| Trading Floor | Certified transaction explorer, counterparties, multi-manager exchanges, trade trees, FAAB and graded results where eligible | Locked source IDs and receiving/sending sides, actual scoring cutoff, prohibited/voided picks excluded from value, grade eligibility |
| Manager Acquisition Resume | Unified manager-specific draft/trade/waiver career dossier with season breakdown and qualifying highlights | Same facts and calculations as other five consumers; former-owner identity and incomplete source coverage respected |

Architecture: ingest/validate once into the central historical database; compute deterministic versioned projections from that database, not from archived preview HTML/JSON or manually maintained statistics. Browser pages may consume centrally generated read-only JSON through shared league-data.mjs (not a separately authored database). Use stable manager/player/transaction IDs, shared eligibility and scoring definitions, explicit coverage/cutoff metadata and source provenance. Historical corrections happen at the canonical fact layer and propagate to all consumers. Approved weekly releases refresh every eligible live projection atomically; historical frozen evidence is retained as provenance and not recalculated from incomplete feeds. Keep trade grading and acquisition conclusions fail-closed where evidence is missing. Integrate these views into the existing Manager HQ, Trade Museum, Record Book and league navigation rather than create duplicate independent dashboards. Require replay/parity tests, missing-data and stale-data tests, Chromium/WebKit and visual gate, then exact-SHA deployment verification.

Delivery order: (1) complete repository reconciliation and evidence preservation, including unique #289 methodology; (2) certify shared acquisition/identity/starter fact model and projections; (3) Front Office + Manager Acquisition Resume; (4) Draft Room + Trading Floor; (5) Player Encyclopedia + Acquisition Hall of Fame; (6) unified navigation and production certification. This sequence is a proposed implementation order, not a restriction on the approved feature set. Closing obsolete PRs transfers obligations to the consolidated roadmap; it does not certify their features or authorize stale data publication.

## Homepage, directory and entryway retirement

#281 (2 artifacts), #283 (5 artifacts), #315 (23 artifacts): central historical database validation passed at ba785d2a0c61809747dc19f7210b448611e7a6b8, run 47209815133. Original source retained with blob hashes. #332/#347 own career comparison, sorting, identity-aware W-L-T/titles and fail-closed directory fallback (#283); #271/#332 own six-entryway semantic/duplicate ID/local link and asset regression checks (#281); #332/#271/#300 own compact projection parity, stale/missing fallback and performance measurements, commissioner health and editorial evidence reconciliation (#315). Main already contains compact projection generator and performance benchmark. Do not overwrite newer production modules or restore obsolete Week 11 snapshots. Closing these drafts transfers outstanding obligations; it is not production certification. Original branches retained.

## Commissioner clarification: retain genuine projects, retire redundant PRs

Phase 1 success is a clean, intentional active backlog, not an arbitrary zero count achieved by closing useful projects. The commissioner explicitly approves retaining legitimate unfinished website project PRs for later development, provided their statistics are migrated to the central repository hub. No new feature development in Phase 1. Audit each surviving PR's data dependencies, assign a single authoritative owner, document remaining requirements, and replace obsolete stacks only after safe handoff. Retain projects as draft until common-source integration is certified; do not merge an obsolete branch solely to close it.

### Certified legacy UI handoffs

All 27 original artifacts from #44, #80, #101, #103, #112, #227, #228 passed central historical database certification at c25e4df1861eec7e76b7339db9ce9e435feb9972 (run 47210799031). Retire those separate historical branches with the following obligations transferred:

| PR | Retained requirement | Owner |
|---|---|---|
| #44 | Career Legacy OVR milestones, year-end changes and title/rank context, distinguish decision grades and source cutoffs | #332 / #347 |
| #80 | Completed-season page checks from verified year, champion, standings and source coverage; no hardcoded champion fixture | #328 / #332 |
| #101 | Simplified rivalry navigation, semantic main and removal of legacy mobile dock; HQ already superseded | #326 |
| #103 | Trade counterparties, both recorded sides, dates, evidence gaps and qualified links | #276 / #346 |
| #112 | Timeline received/sent assets, multi-team evidence and scoped comparable starter PF; never imply grades from points alone | #276 / #332 |
| #227 | Premium responsive franchise timeline, manager deep links, title filter and accessible controls | #326 / #332 |
| #228 | Per-season links to correct championship story, record portfolio, rivalry and current season | #326 / #332 |

Use central projections for all numeric results; preserve original branches until durable consolidation merged and certified. Archived HTML is design evidence only. Close obsolete implementation PRs without treating transferred features as completed.

## Final remaining PR review — 2026-12-03

Commissioner requested full review before implementation. Inventory at start: 17 open PRs. Central DB certification passed at 0cc6efbc4f193975e4e31837561ad0e38d7643dd (run 47218282888). #41 (7 files), #229 (2), #282 (20) complete original archives certified; retire as redundant active branches. Week 8 original five pairs and all ten provider W/L/PF/PA totals exactly reconcile to main through Week 8. 2020 and 2021 each contain 65 regular games; eight Week 14 matches excluded, four championship and four outside title bracket. Preserve independent verification and unresolved exact consolation/PF scope under #328. #282 career snapshot, annual trajectory, defining moves, most-played rivals, Front Office and all-ten-profile tests transfer to #332/#326 and approved acquisition roadmap.

| PR | Disposition | Central dependency / remaining action |
|---|---|---|
| #347 | Retain as master recovery | source_registry, evidence, matchup, championship_matchup, starter, identity, draft_receipt, waiver_receipt, acquisition_receipt, trade; finish 12 acquisition definitions, full-ranked registry and audited projections; do not publish held records |
| #332 | Retain scope; replace stale branch after exact parity check | compare reports branch 0 ahead / 273 behind main; shared loader, central exporters and consumer tests may already be integrated; new clean main-based follow-up only for verified gaps; all public stats generated from DB |
| #346 | Retain operational review | 2026 W12/13 original transaction observations; reconcile IDs and terminal state into transaction_fact/waiver_receipt/acquisition_receipt, preserve incomplete coverage |
| #328 | Retain independent validation | independent 2020–21 receipts, matchup/classified_matchup/championship_matchup; no exact consolation or PF inference; use #229 preflight as evidence |
| #326 | Retain UX project; rebase/reconstruct | preserve plain-language and accessible journeys on latest main; use league-data shared projections only, never restore embedded historical stats |
| #276 | Retain Trade Museum project; reconstruct clean | trade, trade_side, trade_acquisition, trade_ownership, starter, identity and verified grade evidence; current certified grades and source cutoffs win over old PAR; old replacement model underidentified, no unsupported grade; include #103/#112/#234 handoffs |
| #271 | Retain weekly release project; reconstruct clean | exact approved staging SHA, source_registry, canonical facts, atomic projection refresh, commissioner review, exact Pages SHA parity; #272/#274/#280/#284/#41 handoffs; do not restore W10 snapshots |
| #273 | Consolidate into #271 after source preservation | derive freshness registry from actual central source/projection/consumer dependency manifest, cutoff and coverage; fail closed on stale or tampered outputs; preserve unique tests/dashboard; do not merge old stack |
| #327 | Retain editorial project | central matchup/identity/championship/starter facts plus versioned claim evidence; copy is editorial, not factual authority; preserve distinct writer voice and existing publications |
| #310 | Retain evidence gate project, coordinate with #327/#300 | central facts and cutoff-bound claims, stable evidence keys; strict blocking mode required before publication; no duplicate fact engine |
| #300 | Retain Weekly Shitter project | central matchups, all-play, scoring ranks, transactions/waivers/records; commissioner notes private, no invented claims; integrate #310 gate and #271 cadence |
| #303 | Retire stale Week 11 review PR after confirming active automation staging lifecycle | candidate only; Week 11 approved via #306, original receipts preserved via #304/#286. Preserve automation branch/workflow; future review PRs created/reused by workflow, never merged as history. Check current open staging status before closing |
| #289 | Consolidate after remaining unique research inventory | 30/135 artifacts archived; six commissioner-approved acquisition features remain required; classify remaining 105 files exact main parity vs unique algorithms, tests and evidence. No stale generated output promoted |
| #234 | Consolidate after research preservation | 70 changed files; preserve trade ownership, source census, keeper rights, counterfactual caveats and chapter design; #276/#326/#347 owners; no old embedded grades or roster claims |
| #282 | Close after certified handoff | all 20 original files archived; #332/#326 own career snapshots and approved Front Office projections |
| #229 | Close after certified handoff | all 2 files archived; main classification already corrected; #328 owns independent validation |
| #41 | Close after certified handoff | all 7 files archived; original W8 exact score and standings parity; #271 owns staged candidate negative tests and rollback |

Observed branch comparison to main: #332 0 ahead/273 behind, #346 1 ahead/0 behind, #327 8 ahead/524 behind, #328 3 ahead/524 behind, #310 1 ahead/835 behind, #300 7 ahead/898 behind, #271 78 ahead/902 behind, #273 107 ahead/902 behind, #276 273 ahead/902 behind. These are ancestry counts, not proof of feature parity for squash merges. No direct merges of outdated stacks. Main shared loader maps both central projections and legacy research/archive sources; shared access alone is not central derivation. Classify each feed as canonical fact, derived projection, source evidence, provisional research or editorial content; record producer, source SHA, cutoff, coverage, consumer and tests. Reconcile #289/#234 and retained project dependency contracts before new feature implementation. Phase 1 allows legitimate active project PRs; final count not a quota.

## Historical acquisition branch #289 certification and retirement

All 135 original changed files from #289 (head 1c402e537c477a187ca769e176cfaa2a7efa7d31) are preserved with Git blob identifiers in the #347 archive, including 30 historical receipts/contracts/prototypes, 44 research/audit/library scripts, 5 prior data/UI projections, 22 release/projection builders, 25 tests and 9 workflows. Exact count registered in verify-recovered-research. All nine workflow runs completed successfully at 1ac21aa15a54baee3453189b669224c2ecc1c3b0, including central historical database validation 47221712324, canonical 47221712483 and visual 47221712471. This certifies preservation, not the archived models or new production features. Retire the obsolete branch and retain its original refs. #347 and the current-main central integration roadmap own all six commissioner-approved projects (Acquisition Hall of Fame, Draft Room, Front Office, Player Encyclopedia, Trading Floor, Manager Acquisition Resume). Recompute against canonical identities, draft/waiver/acquisition/trade receipts, verified starter points and season-aware ownership intervals. Do not activate archived workflows or publish old projections, name-only original draft attribution, unsupported causal wins or PAR/grades. Restore applicable test contracts during implementation, including provider parity, freeze/immutability, historical brackets and atomic refresh. Retain #234 until complete original evidence recovery and certification.

## Follow-up consolidation — December 3, 2026

- #234 closed after exact 70-path and original blob parity and 16 successful checks at 2e24fa6de647ede384cfa5d37b1ebfb599f83b2a. #276 owns trade evidence and portfolios; #326 owns chapter design; #347 owns recovered research. Original ref retained.
- #332 closed after verified ancestry (0 ahead, 273 behind main e9c1259511aaa5bdc550fd109b9bdcca523b4de7). Main contains central P0 tests, shared loader and consumer boundary verification. Outstanding producer classification and central derivation transferred to #347/#276/#326/#271; shared loader alone is not certification of central derivation.
- #303 closed as superseded Week 11 candidate after #306 merged and main coverage reached Week 12. Active staging workflow and branch retained; #271 owns weekly approval and #346 transaction review.
- #273: all 13 original changed paths from c15e97c568c118048d126c63ff73c512ccaded53 preserved in obsolete-staging-273.json; original blob identifiers matched PR file list. Exact-count verification added. Hold PR open until new central archive certification completes. #271 owns the future central freshness contract: generate dependency registry from actual producers and consumers, distinguish approved/staged/deployed cutoffs, verify digest and coverage, reject stale critical sources or missing consumers, preserve historical archives, and require independent transaction coverage rather than latest event dates. Reuse original negative tests (stale playoff data with recomputed digest, wrong approval week, corrupted manifest), dashboard design and source file change dates. Reconstruct on current main; do not enable old archived workflows or overwrite current pages. #326 owns accessible mobile dashboard presentation.

## Editorial consolidation — December 3, 2026

Original #327 (5 files), #310 (4 files), and #300 (5 files) preserved in separate inert recovery bundles; original blob identifiers match their PR file lists. Recovery verifier requires exact counts. Proposed disposition after latest archive CI: #300 remains the active editorial implementation owner, #310 verification and #327 journalism requirements transfer to it; #271 retains release orchestration and #347 evidence/provenance. Preserve commissioner approval requirements, do not automatically publish. Use a single central facts interface for matchup results, all-play, scoring ranks, championship/biography facts, records, transaction and waiver evidence. Keep a versioned cutoff-bound claim ledger per publication, with strict fail-closed verification of unsupported claims and explicit evidence coverage. Preserve separate editorial voices and layouts for Tuesday Hangover, Weekly Shitter and championship journalism; commissioner notes remain private and outside public artifacts. Preserve all original negative tests, verified player claims and full historical prose audit. Existing articles remain immutable unless a reviewed correction is warranted. Archived Week 8/11 evidence is historical, not a current facts feed. Neither prior CI nor archive preservation certifies new editorial output. Reconcile with current main before implementation; avoid restoring obsolete stories, workflows or duplicated fact generators. #327/#310 remain open until preservation certification and explicit retirement.
