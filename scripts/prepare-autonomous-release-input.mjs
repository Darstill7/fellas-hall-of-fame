// Prepare isolated import inputs from a fresh live certification. No canonical writes.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {candidateFromObservations,verifyPublishedReplay} from '../platform/autonomous-release-input.mjs';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
import {rosterNames,prepareWeeklyEvidence} from './prepare-weekly-domain-evidence.mjs';
import {verifyWeeklyInputCoverage} from './verify-weekly-input-coverage.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const policy=read('config/autonomous-league-policy.json'),ledger=read('data/unified_record_book_2016_2026.json');
const last=Math.max(0,...ledger.games.filter(g=>g.year===policy.year&&g.stage==='regular').map(g=>g.week));
const replay=process.argv.includes('--replay-current'),dir=process.env.AUTONOMOUS_OUTPUT_DIR;
assert(dir,'Isolated output directory required');
const status=read(path.join(dir,'status.json'));
if(status.status==='NOT_FINAL'||status.status==='POSTSEASON_REQUIRED'){assert(!replay);console.log(status.status);process.exit(0)}
const observations=read(path.join(dir,'observations.json'));
const {receipt,candidate,latest}=candidateFromObservations({policy,previousWeek:replay?last-1:last,observations,rosterNames});
assert.deepEqual(receipt,status,'Stored certification does not match original observations');
assert(Date.now()-Date.parse(latest.observedAt)<15*60*1000&&Date.now()>=Date.parse(latest.observedAt),'Expired or future-dated observation');
const players=await createSleeperProvider().get('players/nfl');
const evidence=buildWeeklyEvidence({league:policy.league,year:policy.year,week:receipt.week,providerWeek:latest.providerWeek,matchups:latest.matchups,transactions:latest.transactions,players,rosterNames,games:candidate.games});
const write=(name,x)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(x,null,2)+'\n');
if(replay){
 const starterWeeks=[...read('data/player_starts_2026.json').weeks,...read('data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json').weeks];
 const result=verifyPublishedReplay({candidate,evidence,ledger,starterWeeks,transactionArchive:read('data-integrity/keeper-2026-transaction-source-v1.json')});
 write('reconciliation.json',result);console.log(JSON.stringify(result));
}else{
 const updates=prepareWeeklyEvidence(candidate,evidence,read);
 verifyWeeklyInputCoverage(receipt.week,p=>updates[p]??read(p));
 write('candidate.json',candidate);write('domain-evidence.json',evidence);
 write('reconciliation.json',{status:'IMPORT_INPUT_READY',week:receipt.week,evidenceHash:receipt.evidenceHash});
 console.log('PASS: certified candidate and domain preflight Week '+receipt.week);
}
