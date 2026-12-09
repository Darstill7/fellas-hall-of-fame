// Reconcile legitimate late additions to the previous published week before
// advancing the next week. Existing historical waiver labels remain unchanged.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {candidateFromObservations,verifyPublishedReplay} from '../platform/autonomous-release-input.mjs';
import {attributeTransactions} from '../platform/transaction-week-attribution.mjs';
import {preserveArchivedWaiverLabels} from './preserve-archived-waiver-labels.mjs';
import {reconcileLateTransactions} from './reconcile-late-transactions.mjs';
import {rosterNames,paths} from './prepare-weekly-domain-evidence.mjs';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
export function reconcilePreviousRelease({dir,policy,ledger,last,read}){
 const artifact=n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8'));
 const report=artifact('reconciliation.json');
 assert(['PUBLISHED_REPLAY_MATCH','PUBLISHED_REPLAY_ADDITIONS_READY'].includes(report.status),'Previous release not reconciled');
 assert.equal(report.week,last);
 const observations=artifact('observations.json');
 const {receipt,candidate,latest}=candidateFromObservations({policy,previousWeek:last-1,observations,rosterNames});
 assert.equal(receipt.evidenceHash,report.evidenceHash);
 assert.deepEqual(receipt,artifact('status.json'));
 const evidence=artifact('domain-evidence.json'),official=artifact('official-attribution.json');
 const args={windows:official.windows,policy:policy.transactionPolicy};
 for(const [i,rows] of [official.first,official.second].entries())assert.deepEqual(rows.find(r=>r.providerWeek===last)?.transactions,observations[i].transactions);
 const verified=attributeTransactions({...args,observations:official.second});
 assert.deepEqual(attributeTransactions({...args,observations:official.first}),verified);
 assert.deepEqual(verified,official.attribution);
 assert(verified.ready&&!verified.pending.length);
 const players={...official.waiverPlayerMetadata,...evidence.playerMetadata};
 const selection=preserveArchivedWaiverLabels({week:last,attribution:verified,players,rosterNames,read});
 assert.deepEqual(selection.preserved,official.preservedWaiverLabels);
 const normalized=buildWeeklyEvidence({league:policy.league,year:policy.year,week:last,providerWeek:latest.providerWeek,matchups:latest.matchups,transactions:selection.transactions,players,rosterNames,games:candidate.games});
 assert.deepEqual(normalized,evidence);
 const correction=reconcileLateTransactions({year:policy.year,week:last,evidence,read});
 assert.deepEqual(correction.summary,report.correction);
 const starters=[...read('data/player_starts_2026.json').weeks,...read(paths.starters).weeks];
 verifyPublishedReplay({candidate,evidence,ledger,starterWeeks:starters,transactionArchive:correction.updates[paths.tx]});
 return {updates:correction.updates,summary:correction.summary,official,verified};
}
