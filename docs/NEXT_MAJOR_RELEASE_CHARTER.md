# Fellas next major release — development charter

Baseline: certified main 1ff0896021dc50f5b50461aa5a525a7e4e8c2080.
Development only. No production PR until a coherent release candidate is certified.

## Workstreams in order
1. Recovered Record Book inventory: 273 manager and 19 player candidate definitions. Initial 72 matchup candidates reviewed in #351–363 (70 distinct, two aliases). Reconcile remaining 220 candidates against the full 154-category ownership inventory, including semantic overlaps across families. A candidate is not automatically a record.
2. Upcoming Milestone Watch: inspect existing certified and conditional feeds, profile mounts, weekly freshness and feasibility; add only independently supported opportunities.
3. Trade Museum: certify grading, head-to-head aggregates, Banger and scoped keeper bonus; postseason starter receipts and ownership spells. No new 2026 trades without approved correction.
4. Front Office: evidence-led report cards, draft, keeper, FAAB, waiver and lineup research; preserve ungraded decisions where evidence insufficient.
5. Manager HQ: audit surviving profile phases, franchise timeline, rivalry intelligence, comparisons, legends and mobile journeys.
6. Player history and True Fellas WAR: player IDs, weekly eligible replacement pools, FLEX constraints, marginal wins; keep proxy distinctly labeled. ESPN gaps remain unknown.
7. Editorial and premium experience: automatic weekly evidence-backed publication, responsive reading, performance and navigation.

## Release contract
Central SQLite facts and registered evidence are authoritative. No copied statistical snapshots as a new source. Every competitive definition needs explicit scope, qualification, metric, direction, tie policy, semantic disposition and independent evidence verification. Player ownership separate from manager ownership. No count padding by aliases, narrower snapshots or achievements. Current season provisional where appropriate. Preserve all old URLs and historical evidence. Weekly rebuild must recalculate applicable records, reject stale or mismatched data and restore generated outputs on failure. Focused tests before full canonical, Chromium, WebKit, visual and Pages parity gates. Maintain production isolation and do not open parallel PRs for unfinished batches.

## First batch
Generate read-only inventory from central evidence domains and current unified ownership sources. Explicitly account for each candidate, report overlaps and empty observations, and keep all non-certified rows held. No new public records in this batch.
