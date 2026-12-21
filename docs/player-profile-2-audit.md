# Player Profile 2.0 audit

Reviewed against main after #390. The earliest profile changes reviewed were #42–46 (career definitions, shortcuts, and active sections), #72 (player history), #90–99 (championships, records, report cards and keyboard return), #169 (simple keeper costs), #250–252 and #293–311 (manager identity, evidence, mobile chapters) and #365 (scoped player research). The current directory remains in the research collection. No official record ownership changes.

## NFL players

The Week 14 release contains 481 regular-season player histories with 8,559 starts in 951 reconciled lineups from 2020–26. All 481 have NFL rankings. 469 have at least one linked draft, acquisition or trade receipt. A missing receipt does not imply an undrafted player. Eight players on the reviewed roster snapshot have no qualifying start. They can open roster history without a fabricated career.

| Area | Finding and treatment |
| --- | --- |
| Directory | Position and sort already existed. Manager filters now scope points, starts and averages to the selected franchise. Search accepts punctuation variants. |
| Identity | Match Sleeper IDs, include reserve and taxi slots, date the snapshot and keep roster evidence distinct from lineup appearances. |
| Fellas career | Show total, starts, average, season bars and manager splits. Each player's starts and points must match the career, season and manager projections. |
| Game log | Added high and low starts with week, owner, opponent and ties. Filter by season and manager, sort by points or date and expand beyond eight rows. |
| NFL finishes | Preserve Sleeper half-PPR ranking, overall rank, points and PPG in a separate section. Current-year ranks remain provisional. |
| Records and milestones | Preserve the 19 championship research categories and existing holder links. No upcoming regular-season watch when opportunities reach zero. |
| Roster history | Link verified receiving trades by transaction ID. Show additions, available 2025–26 Sleeper drafts and recorded keepers. Exclude unlinked ESPN IDs, speculative ownership spans and keeper recommendations. |
| Navigation | Section shortcuts, copyable player URL, retained directory state, accessible return and direct links back to active managers. |

## Manager coverage

The source audit checks all twelve section IDs on Birch, JMid, Kuhl, Mitch, Scott, Stew, Stilly, Stover, Thommy (Tom route) and Tony. Stover also has a report-card link. Each manager receives a filtered starter directory in Franchise Legends. The shared current-roster component links by player ID.

| Existing sections | Decision |
| --- | --- |
| Franchise story, legacy résumé, verified history | Preserve the biography, championship evidence and career definitions. |
| Rivalry analytics, head-to-head, rivalry résumé | Preserve historical team matchups. Game logs identify the opposing fantasy manager. |
| Season history and weekly game log | Preserve team results. NFL profiles now expose the individual starts behind them. |
| Franchise legends and franchise encyclopedia | Keep the archive, add direct franchise-specific starter discovery to Legends. |
| Front office archive and full franchise dossier | Preserve archived evidence and existing disclosure controls. |

## Reproduction

The central database exporter with --start-log uses the same accepted lineups as the player career exporter. The independent check reconstructs historical roster mappings from a unique majority of team score matches within each season and verifies each individual week. The reviewed weekly rebuild regenerates the projection alongside the career bundle and rolls back on failure.

Run node scripts/build-player-start-log.mjs --check and node scripts/test-player-profile-v2.mjs. Review the directory at 320, 390 and 1280 pixels. Check punctuated names, filters, browser back, tie labels, one-start players, historical managers and negative defense scores. Coverage excludes unverified starts and postseason box scores.
