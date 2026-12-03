# Record research recovery — from archived research to generated registry

Baseline: e9c1259511aaa5bdc550fd109b9bdcca523b4de7, 2026-12-03.
Current production: data/expanded_records_verified_v1.json, categoryCount=44, 712 regular games / 1424 contributions, through 2026 W12. Central matchup export has 824 games; central playoff export 10 seasons with verified seeds, round, aggregate and matchupId. scripts/regenerate-expanded-records.mjs derives current output from central matchups, career and verified placements; scripts/rebuild-central-weekly-projections.mjs already runs regeneration/check.

## Preserved research queue
| PR | Exact head | Reusable research | Mainline status |
|---|---|---|---|
| #198 | 56c1d4b5bed40fdb62b45915625643509c0b7df1 | 19 initial metrics; research-phase1-record-candidates.mjs; corrected second-pass audit | Recover formulas, not archived leader names; initial streak flaw and raw PA scope warning |
| #202 | cc814168189b8d9033b42428f1b5c52a800346aa | 11 shared registry categories, tie-aware manager index; build/verify-record-candidate-registry.mjs | Provisional prototype; overlap #198 |
| #204 | 6bbcbab61aaa988f1f461a10559a0079bd40aac0 | 14 turnaround and resilience hypotheses; build/verify-season-turnaround-records.mjs | Generator absent from main; adapt to canonical game/stage/placement evidence |
| #205 | 9a8372c4452db395ebc15d31119c8ca49367b05d | 11 collapse hypotheses; build/verify-historic-collapse-records.mjs | Review; deduplicate resilience and postseason categories |
| #206 | 2331980c561bc7fe5c855d92fb452fce827c3033 | 10 seeded playoff insights; build/verify-playoff-upsets-records.mjs | Generator absent from main; use central playoffs projection |
| #208 | 44a88d1370cc73b47adb11f35835f0b3f413e411 | Unified results registry and manager index | Generator absent from main; integrate with existing engine, not parallel public registry |
| #230 | ba1899834816220e2c4c080e333c279f878f5474 | Full rankings, scoring/luck/rivalry research, 22 heartbreak threshold hypotheses; build-heartbreak-records.mjs, build-record-book-2-registry.mjs, verify scripts | Generators absent from main; central heartbreak/all-play exports already exist, compare definitions |
| #318 | 4ded58f77a9e060ae7227a826caa4f3e0df1abcf | Later ownership unification; 62 changed files | Review before building duplicate ownership work |

Counts are proposal appearances, NOT distinct new records. Week 9 archived results are evidence fixtures only, never live holder claims.

## Architecture and acceptance criteria
1. Extract candidate definitions and immutable source references; map semantic overlaps to existing 44 categories and other published calculations. Distinguish positive records, negative records, luck, and advanced threshold drill-downs.
2. Recover formulas and tests into current central projection engine, using data/fellas-central-matchups-v1.json and data/fellas-central-playoffs-v1.json, canonical placement and career projections; audit legacy placement adapter. No static holder names, counts, rankings, old snapshots or independent copied game data in runtime code.
3. Recompute on finalized weekly imports. Compare integer score cents, full week membership and current cutoff; verify 2016 eight-team and later ten-team coverage, historical bye/round rules, canonical manager aliases, no inferred wins, no duplicate receipts. Exclude two-week aggregates from single-week margin/scoring records; preserve valid seed outcomes. Completed-season categories exclude ongoing 2026. Define calendar-week versus consecutive meeting versus played-game streaks. Resolve tie semantics and all tied leaders.
4. Each category has stable ID, definition, unit, direction, eligibility, coverage, rank, manager identities, receipt IDs, source version, and classification (positive, shame, neutral/luck). No unsupported category gets published. Keep detailed thresholds as drilldowns rather than inflate trophy counts.
5. One generated registry for global Record Book, manager portfolios, Record Watch, rivalry and editorial consumers. No second public registry. Derive holder count and manager index from the same ranked rows. Existing category IDs and 44-category results retain parity except justified evidence corrections.
6. Tests: old 44 parity; independently recomputed fixtures from source rows; ties, alias, missing weeks, bye/aggregate, threshold boundaries; dynamic week replay and idempotency; database-derived record links and all manager ownership; targeted Chromium/WebKit and final release certification. Review historical source coverage before claiming all-time completeness.

## First implementation slice
Weekly high/low scoring titles, top-three scoring losses/bottom-three wins and longest head-to-head meeting streak; highest combined matchup and one-point rival games after duplicate review. Use current central facts, not November prose. Then playoff seeds, turnarounds, collapses, heartbreak and luck. Stage calculation/test changes independently of production display; certify definitions before adding official records. No numerical target until deduplication and eligibility review.

## General unfinished-work recovery rule
For every branch family, classify research artifacts, formula code, source receipts, tests and UI separately. Determine which exist in current main and which remain unpublished; recover logic rather than snapshots, register canonical inputs, add weekly refresh and source-backed regression, then connect the existing consumer. Keep uniquely archived research even if its old PR is superseded.
