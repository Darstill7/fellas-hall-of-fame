// Prepare isolated import inputs from a fresh live certification. No canonical writes.
import fs from 'node:fs';
import {loadActiveSeason,activeRegularWeek} from '../platform/active-season.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {candidateFromObservations,verifyPublishedReplay} from '../platform/autonomous-release-input.mjs';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
import {rosterNames,prepareWeeklyEvidence} from './prepare-weekly-domain-evidence.mjs';
import {fetchTransactionCalendar} from '../platform/nfl-transaction-calendar.mjs';
import {attributeTransactions} from '../platform/transaction-week-attribution.mjs';
import {preserveArchivedWaiverLabels} from './preserve-archived-waiver-labels.mjs';
import {reconcileLateTransactions} from './reconcile-late-transactions.mjs';
import {verifyWeeklyInputCoverage} from './verify-weekly-input-coverage.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const policy=loadActiveSeason({read}),ledger=read('data/unified_record_book_2016_2026.json');
const last=activeRegularWeek(policy,ledger.games);
const replayArg=process.argv.find(a=>a.startsWith('--replay-week='));
const replay=process.argv.includes('--replay-current')||Boolean(replayArg),dir=process.env.AUTONOMOUS_OUTPUT_DIR;
const replayWeek=replayArg?Number(replayArg.split('=')[1]):last;
if(replay)assert(Number.isInteger(replayWeek)&&replayWeek>=1&&replayWeek<=last,'Invalid archived replay week');
assert(dir,'Isolated output directory required');
const status=read(path.join(dir,'status.json'));
if(status.status==='NOT_FINAL'||status.status==='POSTSEASON_REQUIRED'){assert(!replay);console.log(status.status);process.exit(0)}
const observations=read(path.join(dir,'observations.json'));
const {receipt,candidate,latest}=candidateFromObservations({policy,previousWeek:replay?replayWeek-1:last,observations,rosterNames});
assert.deepEqual(receipt,status,'Stored certification does not match original observations');
assert(Date.now()-Date.parse(latest.observedAt)<15*60*1000&&Date.now()>=Date.parse(latest.observedAt),'Expired or future-dated observation');
const provider=createSleeperProvider();
const players=await provider.get('players/nfl');
const weeks=[Math.max(1,receipt.week-1),receipt.week,...(replay&&latest.providerWeek>receipt.week+1&&receipt.week<policy.regularSeasonWeeks?[receipt.week+1]:[])].filter((w,i,a)=>a.indexOf(w)===i);
const calendarWeeks=[...weeks];
// The earliest queried provider window may contain a receipt from its preceding official week.
if(weeks[0]>1)calendarWeeks.unshift(weeks[0]-1);
// Include the next scheduled window for boundary classification only. The
// target matchup week remains independently finalized; no future score is imported.
const adjacent=receipt.week+1;
if(adjacent<=policy.regularSeasonWeeks+policy.postseasonWeeks&&!calendarWeeks.includes(adjacent))calendarWeeks.push(adjacent);
const windows=await fetchTransactionCalendar({year:policy.year,weeks:calendarWeeks,policy:policy.transactionPolicy,allowUnfinishedWeeks:calendarWeeks.filter(w=>w>receipt.week)});
const makeWindows=async observation=>Promise.all(weeks.map(async providerWeek=>({providerWeek,transactions:providerWeek===receipt.week?observation.transactions:await provider.get('league/'+policy.league+'/transactions/'+providerWeek)})));
const first=await makeWindows(observations[0]);
await new Promise(resolve=>setTimeout(resolve,policy.minObservationGapMs+1000));
const second=await makeWindows(observations[1]);
const args={windows,policy:policy.transactionPolicy};
const attribution=attributeTransactions({...args,observations:second});
// Earlier/later boundary receipts are checked against explicit adjacent calendars in historical replay; never silently discard acquisitions.
// Receipts outside the previous window on its earlier boundary are not ignored.
assert.deepEqual(attributeTransactions({...args,observations:first}),attribution,'Unstable adjacent transaction receipts');
const deferred=attribution.exceptions.filter(x=>{const row=second.flatMap(w=>w.transactions).find(t=>t.transaction_id===x.id);const cutoff=Date.parse(windows.at(-1).finalGameKickoffAt);return replay&&x.reason==='OUTSIDE_VERIFIED_TRANSACTION_WINDOW'&&row?.type==='waiver'&&x.processedAt>cutoff&&x.providerWeeks.every(w=>w===windows.at(-1).week);});
assert.equal(deferred.length,0,'Future waiver receipts require explicit next-week calendar rather than implicit attribution');
if(!attribution.ready||attribution.pending.length)console.log('OFFICIAL WINDOW DIAGNOSTICS '+JSON.stringify({windows,exceptions:attribution.exceptions,pending:attribution.pending}));
assert(attribution.ready&&attribution.pending.length===0,'Unresolved official transaction windows');
const selection=preserveArchivedWaiverLabels({week:receipt.week,attribution,players,rosterNames,read});
const officialTransactions=selection.transactions;
const evidence=buildWeeklyEvidence({league:policy.league,year:policy.year,week:receipt.week,providerWeek:latest.providerWeek,matchups:latest.matchups,transactions:officialTransactions,players,rosterNames,games:candidate.games});
const write=(name,x)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(x,null,2)+'\n');
// The independent build replays adjacent-window waiver identities, not just
// target-week starters and acquisitions. Preserve all required waiver metadata.
const waiverPlayerIds=[...new Set(attribution.attributed.filter(r=>r.receipt.type==='waiver'&&r.receipt.status==='complete').flatMap(r=>Object.keys(r.receipt.adds??{})))].sort();
const waiverPlayerMetadata=Object.fromEntries(waiverPlayerIds.map(id=>{assert(players[id],'Missing waiver player metadata '+id);return [id,players[id]]}));
write('official-attribution.json',{windows,first,second,attribution,preservedWaiverLabels:selection.preserved,waiverPlayerMetadata});
console.log('Preserved verified archived waiver labels: '+JSON.stringify(selection.preserved));
if(replay){
 const starterWeeks=[...read('data/player_starts_2026.json').weeks,...read('data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json').weeks];
 const correction=reconcileLateTransactions({year:policy.year,week:receipt.week,evidence,read});
 const result=verifyPublishedReplay({candidate,evidence,ledger,starterWeeks,transactionArchive:correction.updates['data-integrity/keeper-2026-transaction-source-v1.json']});
 write('domain-evidence.json',evidence);
 write('candidate.json',candidate);
 write('late-transaction-summary.json',correction.summary);
 const changed=correction.summary.newCompleted+correction.summary.newClaims+correction.summary.newAcquisitions>0;
 const report={...result,status:changed?'PUBLISHED_REPLAY_ADDITIONS_READY':result.status,evidenceHash:receipt.evidenceHash,correction:correction.summary};
 write('reconciliation.json',report);console.log(JSON.stringify(report));
}else{
 const updates=prepareWeeklyEvidence(candidate,evidence,read);
 verifyWeeklyInputCoverage(receipt.week,p=>updates[p]??read(p));
 write('candidate.json',candidate);write('domain-evidence.json',evidence);
 write('reconciliation.json',{status:'IMPORT_INPUT_READY',week:receipt.week,evidenceHash:receipt.evidenceHash});
 console.log('PASS: certified candidate and domain preflight Week '+receipt.week);
}
