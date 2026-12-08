# Weekly editorial operations — 2026

## Commissioner workflow (Eastern time)

Tuesday 5:30 AM: prepare the Hangover after provider finality and score reconciliation.
Thursday 5:30 AM: prepare the Weekly Shitter after Wednesday waivers; verify actual transactions, schedule and available injury context. If the provider is incomplete, deliver a draft/blocker rather than invent facts.

The scheduled task prepares reviewed copy; these scripts do not independently retrieve live provider records or write satire. A human or authorized agent must verify claims, create immutable evidence, and supply reviewed JSON. Editorial publication is independent of Trade Museum freshness and full-site statistical deployment. Do not misrepresent the editorial snapshot as the live site cutoff.

Commissioner approval: present the week, verified matchups/standings or upcoming schedule, any record claims, teaser, preview and unresolved issues. Obtain explicit approval of the actual edition before merging its publication PR. No automatic merge. Re-review if the edition changes after approval.

## Regular season

Tuesday: year 2026, week 13–14, sourceCommit (40-character immutable reviewed ledger SHA), title, subtitle, lead, teaser, roasts (winner/loser/headline/copy), awards, records, commissioner, standingsNote. Verify five final games and ten standings rows. Record claims need separate record-book evidence.

Thursday: year 2026, week 14, issue 5, sourceCommit through week 13, title, subtitle, lead, teaser, snapshotAt, scheduleSource, transactionSource, evidence (label/url), sections (games, deadline, roast, records, playoffs, seating, lines, closing, each heading/paragraphs), managers (name/copy for all ten), matchups (home/away/pick/copy/line), shitter (name/copy). Supported provider labels: Sleeper or Flaim normalized Sleeper. Provider labels are not evidence by themselves.

## Postseason

Weeks 15–17: same reviewed copy contract plus evidenceCommit, an immutable SHA containing data-integrity/postseason-editorial/2026-weekN-preview.json (Thursday) or -final.json (Tuesday). sourceCommit must contain all 70 regular-season games. Verify seeds against actual provider bracket and ledger; reconcile any tie or discrepancy rather than bypassing validation.

Evidence schema: fellas-postseason-editorial-evidence-v1, year, week, league, provider, status, observedAt, regularSeasonCommit, evidence links, round, six seeds (manager/seed), priorRounds (week/games), titleGames (home/away, scores and winner only for final), byes, shitterBowl (four original nonqualifiers, weeks with week/points, cumulativePoints). Verify actual provider bracket pairings and prior results, not just eligible participant sets. No new consolation participants after elimination. Week 15 preview has no completed consolation scores. Final lowest cumulative score determines Shitter of the Year, with unresolved ties referred to commissioner.

Thursday issue numbers 6–8; matchup copy covers actual title games only. Tuesday roasts cover title games; consolation commentary belongs in the reviewed awards or other editorial sections. Regular-season standings remain frozen. No separate Week 18 edition is implemented.

## Preparation and certification

Use clean editorial checkout with Node 22 and Python Pillow/DejaVu fonts; fetch all immutable source commits.

- node scripts/prepare-editorial-edition.mjs hangover reviewed.json
- node scripts/prepare-editorial-edition.mjs shitter reviewed.json

The command creates article HTML, branded JPEG and archive update; never overwrites existing editions. Failed runs roll back new files and restore archive. Do not manually delete archived editions to force reruns.

Review exact three-file publication diff and source links. Verify score claims, editorial copy, archive, mobile layout and OG metadata. Run node scripts/verify-editorial-editions.mjs; CI additionally exercises isolated regular and postseason fixtures with Chromium and WebKit. Synthetic test data must never enter published articles or central ledgers. Open reviewable PR, certify exact head, obtain approval, merge and verify live article, archive and image URLs. iMessage preview rendering is controlled by the receiving client and cannot be guaranteed.

If a provider, final score, approved receipt, or release check is missing: stop at draft, state blocker and do not advance production. No changes to major release PR 365 are required for editorial-only releases.
