# Phase 1 release gate — expanded records and player intelligence

Development baseline: main 1ff0896021dc50f5b50461aa5a525a7e4e8c2080 (verified 2026-12-07). Recheck divergence before any publication PR.

## Scope
- Existing 154 official ownership categories remain authoritative.
- 140 scoped manager categories, 19 player categories, 45 historical research categories: 204 additional discoverable definitions, not additional official ownership credits.
- Dynamic observed player careers and conditional milestones; no claim of complete all-era player history.
- Preview bundle generated from one central SQLite rebuild; manifest is mandatory.

## Release blockers
1. Run final inventory and Chromium/WebKit tests at exact candidate SHA.
2. Replay a genuinely reviewed later-week import in an isolated checkout; verify the new bundle against approved week and compare all incumbent projections. Never invent a completed week or advance production for testing.
3. Verify rollover behavior. Current weekly approval workflow is explicitly 2026-only, regular weeks 1–14. Fail closed for an unsupported season; no implicit 2027 certification.
4. Review semantic overlap with incumbent ownership categories before awarding any new official credit. Keep historical and player credits separate.
5. Choose and certify the publication transport: generated bundle must be available at deployed data paths, with matching manifest and cutoff. Development artifacts are not live website data.
6. Review screenshots at 390 and 1280 widths, including keyboard navigation and direct player links. Browser success alone is not visual approval.
7. Run existing canonical, consumer, independent visual and Pages gates on a release PR; require all green and review exact SHA.
8. Verify deployed page/data parity and rollback path before marking production complete.

## Weekly isolation
Approved weekly workflow continues to use the reviewed staging SHA and explicit commissioner approval. Research generation is initially an artifact-only operation. Do not merge a change that makes a speculative research failure block an otherwise valid production weekly release without explicit approval and demonstrated replay.

## Next phases
Trade Museum postseason evidence, Front Office, Manager HQ, true WAR and editorial polish remain distinct development workstreams. No release claim for those phases.
