# The Fellas 3.1 — approved design implementation
Reference: December 27, 2026, approved private 3.1 design boards.

## Batch 1: core application foundation
- Dark navy surface (#0b141e), quieter ink/muted values and gold active states, system sans statistical hierarchy, serif editorial headlines.
- Retain exactly five primary destinations in their existing order: Home, My Team, League, Legacy, More. At 760px+ use the common horizontally arranged masthead; below 760px use fixed safe-area bottom navigation. Search stays accessible; Front Office is also in More.
- Core inspected global headers are retired only at runtime. Their nonduplicated destinations are available in the keyboard-operable Related pages disclosure. The original markup remains a no-JS fallback. Route-specific content and controls are not replaced.
- This first cut covers Home (including all hash views), compact franchise profile, GM reports, front office, search, manager directory, legacy Record Book, record holders, power index, Trade Museum, Hall entrance, season library, unified record book and archived schedule-swap. Other existing shell routes retain prior design pending their own page-family migration.
- Lead editorial artwork comes only from the latest validated public archive/article metadata, not a hardcoded publication or forecast.
- Folder aliases for all 45 rivalry pairs, 2020–2026 year-specific season folders and the old home folder point to canonical routes preserving query/hash. The original folder documents remain available as no-JS fallback.
- Ratings/expanded record/unified record coverage reflects the loaded data. Historical schedule swap genuinely ends W7; label this as an archive rather than falsely updating the cutoff.

## Release contract
Do not alter grade formulas, source records, transaction data, weekly publication schedules, share metadata or historic page content as part of the visual migration. All workflows and browser checks must pass before release. Browser tests at 320/390/768/1280px cover representative mobile/tablet/desktop screens and exact links.

## Franchise, archive and research migration
The shared masthead now includes the ten franchise archives, manager report cards, rivalry finder and individual pairs, seven season detail pages, manager records, research collections, player directory, draft and keeper tools, and both column indexes. Franchise shortcuts use the league manager mapping. Keep the local controls, column titles, and research scope disclosures. Legacy pages outside the shared app shell and individual editorial issues remain separate.
