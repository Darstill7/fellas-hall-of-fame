# Trade Museum evidence coverage

Audit date: 2026-12-02. This document is a research handoff, not a production statistical source.

## Covered release
- Central grades: data/fellas-central-trade-grades-v1.json.
- Locked trade terms: assets/fellas-trade-museum-data.js.
- 58 recovered Sleeper trades (2020–2026), 118 sides, 114 candidates, four special valuations withheld.
- 63 reconciled model grades, 25 evidence-limited, 26 provisional, four special valuations. No official grades.
- 2026 grade cutoff: Week 12.

## Historical evidence recovery queue
1. Postseason coverage: recover missing title-bracket starter evidence for 2020 and 2022; eight directly affected historical sides.
2. Departure boundaries: recover exact dated ownership-ending receipts for ten historical sides from 2023–2025. Preserve uncertainty if no receipt exists.
3. Boundary observations: two directly affected historical sides, 2022 and 2024.
4. Historical FAAB budget: two 2023 sides on the same three-team trade. Also needed for two player-for-FAAB special transactions in 2020 and 2021. Never infer starting budget from observed spend.
5. Peer limitations: rerun counterpart classifications only after underlying evidence changes.
6. ESPN 2016–2019: existing score, team and draft exports are not a complete transaction ledger. Acquire authenticated transaction receipts before publishing grades or claiming zero trades.

## Acceptance criteria
Every recovered receipt has provider event identity, season-specific manager attribution, timestamp or explicit uncertainty, and source provenance. Rebuild grades and aggregates using the central pipeline, preserve voided-pick zero realized value and nonnegative keeper bonuses, then run receipt coverage and release validators. Do not promote a model grade solely because a review flag disappears. Do not invent missing player production or transactions.
