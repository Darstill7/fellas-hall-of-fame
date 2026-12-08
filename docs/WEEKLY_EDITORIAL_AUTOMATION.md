# Weekly editorial preparation

Use a clean checkout of the editorial branch; never write into production directly. The scheduled Fellas Weekly Editorial task prepares reviewed copy. The generators are not a substitute for reviewing claims or verifying provider finality.

## Tuesday

1. Verify five final Sleeper matchups; obtain an approved immutable canonical ledger commit for the completed week. If missing, prepare draft copy only.
2. Write JSON with year (2026), week (13 or 14), sourceCommit (40-character SHA), title, subtitle, lead, teaser, roasts (five objects: winner, loser, headline, copy), awards (string array), records (string array; explicitly state if none verified), commissioner (string array), standingsNote. All strings plain text.
3. Run `node scripts/prepare-editorial-edition.mjs hangover /path/to/reviewed.json`.

## Thursday

1. Verify all five upcoming pairings, Wednesday transactions/FAAB, injury and bye context. Obtain canonical ledger through the preceding week. Record the timestamp, actual evidence links and limitations. Do not present projections as facts.
2. JSON fields: year (2026), week (14), issue (5), sourceCommit, title, subtitle, lead, teaser, snapshotAt (ISO timestamp), scheduleSource and transactionSource (Sleeper), evidence (array of label/url objects), sections (games, deadline, roast, records, playoffs, seating, lines, closing; each has heading and paragraphs array), managers (ten name/copy objects), matchups (five home/away/pick/copy/line objects), shitter (name/copy).
3. Run `node scripts/prepare-editorial-edition.mjs shitter /path/to/reviewed.json`.

## Review and release

Install Node 22 and Python Pillow; DejaVu fonts must be available. Inspect the generated HTML, JPEG and archive diff; only those publication files should change. Run historical editorial checks and browser tests, open reviewable PR, verify exact-head CI, obtain publication approval, then verify deployed article, share JPEG and archive. The command does not commit, push, merge, or deploy. On failure it removes its new files and restores the archive. Use only one writer per checkout. Do not delete existing editions to retry.

Current limitations: regular-season 2026 recap weeks 13–14 and preview issue 05 only; explicit postseason extension needed. Preview pairings and transaction facts must still be checked by the reviewer against original receipts; source labels alone are not evidence. Automated generated-edition rehearsal and visual inspection are required before production use. No change to PR #365.
