// Revalidate replay observations, then apply only additive transaction changes in isolated CI.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {candidateFromObservations,verifyPublishedReplay} from '../platform/autonomous-release-input.mjs';
import {reconcileLateTransactions} from './reconcile-late-transactions.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir);
const policy=read('config/autonomous-league-policy.json'),ledger=read('data/unified_record_book_2016_2026.json');
const report=read(path.join(dir,'reconciliation.json'));
assert(['PUBLISHED_REPLAY_MATCH','PUBLISHED_REPLAY_ADDITIONS_READY'].includes(report.status));
const last=Math.max(...ledger.games.filter(g=>g.year===policy.year&&g.stage==='regular').map(g=>g.week));
assert(Number.isInteger(report.week)&&report.week>=1&&report.week<=last);
const observations=read(path.join(dir,'observations.json'));
const {receipt,candidate,latest}=candidateFromObservations({policy,previousWeek:report.week-1,observations,rosterNames});
assert.deepEqual(receipt,read(path.join(dir,'status.json')));
assert.equal(receipt.evidenceHash,report.evidenceHash);
assert.deepEqual(candidate,read(path.join(dir,'candidate.json')));
assert(Date.now()-Date.parse(latest.observedAt)<15*60*1000&&Date.now()>=Date.parse(latest.observedAt),'Expired replay evidence');
const evidence=read(path.join(dir,'domain-evidence.json'));
const rebuilt=buildWeeklyEvidence({league:policy.league,year:policy.year,week:receipt.week,providerWeek:latest.providerWeek,matchups:latest.matchups,transactions:latest.transactions,players:evidence.playerMetadata,rosterNames,games:candidate.games});
assert.deepEqual(rebuilt,evidence,'Replay evidence altered');
const correction=reconcileLateTransactions({year:policy.year,week:receipt.week,evidence,read});
assert.deepEqual(correction.summary,report.correction);
const starterWeeks=[...read('data/player_starts_2026.json').weeks,...read('data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json').weeks];
verifyPublishedReplay({candidate,evidence,ledger,starterWeeks,transactionArchive:correction.updates['data-integrity/keeper-2026-transaction-source-v1.json']});
const changed=correction.summary.newCompleted+correction.summary.newClaims+correction.summary.newAcquisitions>0;
if(changed){
 for(const [p,doc] of Object.entries(correction.updates))fs.writeFileSync(p,JSON.stringify(doc,null,2)+'\n');
 const evidencePath='data-integrity/sleeper-sync-candidates/2026-late-transaction-evidence-week'+receipt.week+'.json';
 fs.mkdirSync(path.dirname(evidencePath),{recursive:true});
 fs.writeFileSync(evidencePath,JSON.stringify({receipt,evidence,summary:correction.summary},null,2)+'\n');
}
fs.writeFileSync(path.join(dir,'applied.json'),JSON.stringify({status:'PUBLISHED_REPLAY_MATCH',week:receipt.week,evidenceHash:receipt.evidenceHash,changed,summary:correction.summary},null,2)+'\n');
console.log('PASS: additive replay reconciliation '+JSON.stringify(correction.summary));
