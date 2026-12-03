# Record hub reconciliation
Baseline: certified production e9c1259511aaa5bdc550fd109b9bdcca523b4de7; reviewed 2026-12-03.

## Reuse, do not duplicate
- Central matchups (824 total, 712 regular), season guide, verified winners-bracket projection and all-play (145 eligible weeks, 108 manager-seasons) supply record candidates.
- Existing central heartbreak export already calculates closest losses, career points in losses, 120+/130+ losses, runner-up-scoring losses, and completed-season win shortfalls. Extend the existing exporter or share its calculation functions; do not create an independent public heartbreak dataset.
- Existing fortune and luck-performance projections calculate schedule surplus/shortfall and scoring strength from all-play receipts. Reuse exact denominator and precision; distinguish career completed seasons from current provisional season. Do not copy archived research values.
- assets/manager-record-ownership.mjs independently defines 16 categories, overlapping the 44 expanded records and using different thresholds (e.g. 50 vs 60 games for career winning percentage). Reconcile definition IDs and scope with commissioner; derive ownership from ranked registry rows after parity validation. Preserve intentionally distinct definitions only with explicit scope labels.
- scripts/regenerate-expanded-records.mjs reads current output as template and separate all-era placements artifact. Move category definitions into versioned code/manifest, keep generated output output-only; audit central placement provenance and remove independent placement calculations after source parity.
- Current 44 engine uses Tom display alias while canonical projection uses Thommy. Use canonical identity in computation and map display only at render. Existing 44 public IDs and route compatibility need regression tests.
- Current weekly rebuild already checks generated outputs and restores bytes on failure. Integrate unified record generation into that transaction, including rollback and stale-output checks. Extend weekly replay and runtime dependency registry; avoid adding untracked standalone public files.

## Candidate work committed (not certified)
6 scoring, 3 rivalry, 10 season trajectory, 5 playoff candidates. Original research branches retained. Seed upset metrics count verified bracket outcomes including two-week aggregates; aggregate scores never used for single-week margins. Candidate overlap review needed before publication.

## Open work and acceptance
1. Execute recovered modules and independent tests on canonical data; add tests for rivalry, trajectory, playoff cases and bracket/source score parity, including original provider corrections.
2. Recover distinct heartbreak threshold drilldowns into existing central exporter; align fortune with all-play. Inventory original research IDs versus current 44, legendary/postseason and ownership categories.
3. Design one registry manifest (stable IDs, rank direction, scope, classification, eligibility, provenance, ties, current/completed cutoff). Derive ownership, positive vs shame vs neutral counts, and record watch from same rows.
4. Reconcile candidate output with central DB build/export path, then wire weekly rebuild, rollback and release parity. No hardcoded holders or static old results; no parallel public registry.
5. Verify all 14 historical identities and ten current profiles; preserve old links and 44 existing categories unless evidence warrants corrected results. Test weekly replay, stale projections, ties, missing weeks, and all published consumers.
6. Apply same recover-formulas-not-snapshots protocol to other branch families. Record research remains on maintenance branch until certification.
