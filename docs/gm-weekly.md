# The Fellas · Weekly GM grades

The 2026 replay covers 140 manager-weeks, 1,258 starts, 245 pickups and 13 trades. Week 14 reproduces all 50 published scores and letters. Four trades lack complete market prices and 11 draft selections lack ADP. The model leaves missing market information neutral.

## 2026 overall rank by week

| Manager | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | Final score |
|:--|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Mitch | 2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 2 | 2 | 1 | 88.11 |
| Stew | 4 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 2 | 2 | 1 | 1 | 2 | 86.74 |
| Tony | 1 | 2 | 4 | 2 | 4 | 4 | 4 | 4 | 3 | 5 | 5 | 3 | 6 | 3 | 83 |
| Birch | 3 | 3 | 2 | 3 | 2 | 2 | 2 | 2 | 4 | 3 | 3 | 4 | 3 | 4 | 82.45 |
| JMid | 9 | 9 | 7 | 7 | 7 | 7 | 7 | 7 | 6 | 6 | 7 | 7 | 7 | 5 | 82.03 |
| Stover | 10 | 6 | 6 | 6 | 6 | 6 | 6 | 6 | 7 | 7 | 6 | 6 | 4 | 6 | 81.53 |
| Stilly | 5 | 4 | 3 | 4 | 3 | 3 | 3 | 3 | 2 | 4 | 4 | 5 | 5 | 7 | 81.36 |
| Thommy | 7 | 8 | 10 | 9 | 8 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 8 | 8 | 76.45 |
| Scott | 8 | 9 | 8 | 8 | 9 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 9 | 9 | 76.09 |
| Kuhl | 6 | 7 | 9 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 69.5 |

## 2025 overall rank by week

The 2025 replay covers 1,260 starts, 209 pickups and eight trades. All 50 final grades match production.

| Manager | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | Final score |
|:--|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Mitch | 8 | 6 | 2 | 2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 90.54 |
| Scott | 6 | 5 | 4 | 3 | 7 | 6 | 4 | 2 | 4 | 5 | 2 | 2 | 2 | 2 | 83.82 |
| Stew | 2 | 4 | 6 | 4 | 6 | 7 | 6 | 5 | 2 | 2 | 3 | 3 | 3 | 3 | 80.9 |
| Tony | 4 | 1 | 1 | 1 | 2 | 2 | 2 | 3 | 3 | 4 | 4 | 5 | 4 | 4 | 80.68 |
| Thommy | 5 | 3 | 5 | 6 | 5 | 3 | 3 | 4 | 5 | 3 | 5 | 4 | 5 | 5 | 80.56 |
| Stover | 3 | 7 | 9 | 8 | 8 | 8 | 8 | 8 | 8 | 7 | 6 | 6 | 6 | 6 | 77.62 |
| JMid | 7 | 8 | 7 | 7 | 4 | 5 | 7 | 7 | 7 | 8 | 8 | 9 | 8 | 7 | 76.75 |
| Stilly | 1 | 2 | 3 | 5 | 3 | 4 | 5 | 6 | 6 | 6 | 7 | 7 | 7 | 8 | 75.91 |
| Birch | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 9 | 9 | 9 | 9 | 8 | 9 | 9 | 74.88 |
| Kuhl | 9 | 9 | 8 | 9 | 9 | 9 | 9 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 74.65 |

## How to read the replay

Each column includes only completed games and transactions through that football week. Weeks start Tuesday at midnight Eastern. The replay uses fixed V1 calibration, archived draft ADP, trade quotes and dated injury evidence. It reconstructs historical grades using today's model. Early confidence labels describe elapsed time and carry no statistical probability. Baseline means and draft cost accrue with the season while the reference spread stays fixed. A sale closes the original acquisition. Later starts belong to the new owner.

## Refresh and verification

- Run `node scripts/test-gm-weekly.mjs` and `node scripts/build-gm-weeks.mjs 2026 --check` from the repository root. The minimized Sleeper fixture and independent production report snapshot make this reproducible offline.
- On main the weekly workflow runs Tuesday, Wednesday and Thursday at 11:30 UTC from September through December. Manual dispatch also works. The live command is `node scripts/build-gm-weeks.mjs --live`. To compare a locked current season against Sleeper, append `--verify-final --check`.
- Only complete regular-season data passes. The newest open snapshot can receive corrections until the next cutoff. Older snapshots and the final are locked. Investigate discrepancies before replacing any locked data. A failed validation or rejected push leaves the previous hub data intact. Check the Actions run for diagnostics.
- The job requires main to accept the repository workflow token for generated data commits. Website publication is separate. Read the snapshots with `loadGMWeeks(year)` in the hub loader.
- For another year, provision the central draft receipts, roster IDs, rules including draft completion and first Tuesday, position map, market records, trades and injury evidence in the GM season configuration. Keep expected final totals absent until certified. Missing quotes receive no market credit. For offline replay supply a normalized annual fixture. Older seasons require independent ownership and scoring validation.

## Earlier Sleeper seasons

The commissioner confirmed that keepers began in 2025. Prior seasons use two parts draft, one part pickups and one part trades if applicable. No manager receives a keeper grade or rank. This rule was tested on a synthetic 13-week calendar. The historical seasons below have no published GM grades in this release.

| Season | Sleeper draft ID | Regular weeks | Pick and roster matches | Hub starts |
|---|---|---:|---:|---:|
| 2020 | 561248176769576960 | 13 | 150 | 1,170 |
| 2021 | 668633299786244097 | 13 | 150 | 1,170 |
| 2022 | 857125408712310785 | 14 | 150 | 1,257 |
| 2023 | 946275261279055873 | 14 | 150 | 1,259 |
| 2024 | 1134248931308802049 | 14 | 150 | 1,258 |

The audit compared Sleeper pick number and roster ID with the archived draft engine and counted unique drafted player IDs. Before grading, reconcile player identities, owner intervals, historical market inputs and scoring settings. The central draft receipt feed currently skips 2020–24.
