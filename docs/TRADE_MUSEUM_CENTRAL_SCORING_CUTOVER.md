# Trade Museum central scoring migration

## Required architecture
Locked transaction receipts remain immutable. Central starter evidence and ownership attribution supply the single current scoring methodology. Public Museum, grade cards, manager summaries and head-to-head views consume generated central projections. Legacy stage66 is historical migration evidence only, never a live scoring dependency after cutover.

## Release gates
1. Reconcile every 2026 locked receipt side against the central grade projection; document attribution differences, including transaction-week boundaries and first exit.
2. Extend reconciliation to historical seasons before removing their legacy dependency. Preserve unavailable scores as null; do not manufacture zeroes.
3. Export public receipt terms from central locked receipts and scored sides from the central attribution projection, keyed by trade ID and canonical manager. Preserve source cutoff, provisional status, blockers and method labels. Do not label strict regular-season attributed points as inclusive raw starter points.
4. Reorder weekly build so grade evidence is rebuilt before Museum export; maintain rollback for both projections.
5. Update public consumers, audits and tests together. Confirm no runtime or publication dependency on legacy scores remains. Preserve archived evidence without silently rewriting it.
6. Rehearse Week 13 using reviewed source receipts and compare all trade sides. Require contiguous weekly starter coverage, immutable transaction parity, and exact-head certification before publication.

Trade inventory freshness is verified through transaction coverage, not the date of the last trade. No new trade is expected after the deadline, but an unexpected completed trade must trigger review. Scoring freshness is independently verified against approved completed weeks. No release approval is implied by this migration plan.
