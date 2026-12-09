// Execute the existing approved import in a disposable CI checkout only.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {attributeTransactions} from '../platform/transaction-week-attribution.mjs';
import {mergeBetweenWeekDrops} from '../platform/between-week-roster-drops.mjs';
import {candidateFromObservations} from '../platform/autonomous-release-input.mjs';
import {rosterNames,paths,prepareWeeklyEvidence} from './prepare-weekly-domain-evidence.mjs';
import {preserveArchivedWaiverLabels} from './preserve-archived-waiver-labels.mjs';
import {reconcilePreviousRelease} from './reconcile-autonomous-previous-release.mjs';
import {verifyWeeklyInputCoverage} from './verify-weekly-input-coverage.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
assert.equal(process.env.GITHUB_ACTIONS,'true','Run only in isolated CI checkout');
assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES','Shadow build only; no publication');
const dir=process.env.AUTONOMOUS_OUTPUT_DIR,replayDir=process.env.AUTONOMOUS_REPLAY_DIR;
assert(dir&&replayDir,'Missing isolated evidence directories');
const status=read(path.join(dir,'status.json'));
if(['NOT_FINAL','POSTSEASON_REQUIRED'].includes(status.status)){console.log('No eligible import: '+status.status);process.exit(0)}
const policy=read('config/autonomous-league-policy.json'),ledger=read('data/unified_record_book_2016_2026.json');
const last=Math.max(0,...ledger.games.filter(g=>g.year===policy.year&&g.stage==='regular').map(g=>g.week));
const replay=read(path.join(replayDir,'reconciliation.json'));
assert(['PUBLISHED_REPLAY_MATCH','PUBLISHED_REPLAY_ADDITIONS_READY'].includes(replay.status));assert.equal(replay.week,last);
const previous=reconcilePreviousRelease({dir:replayDir,policy,ledger,last,read});
const correctedRead=p=>previous.updates[p]??read(p);
const observations=read(path.join(dir,'observations.json'));
const {receipt,candidate,latest}=candidateFromObservations({policy,previousWeek:last,observations,rosterNames});
assert.deepEqual(receipt,status);
assert(Date.now()-Date.parse(latest.observedAt)<15*60*1000&&Date.now()>=Date.parse(latest.observedAt),'Expired live evidence');
assert.deepEqual(candidate,read(path.join(dir,'candidate.json')));
const evidence=read(path.join(dir,'domain-evidence.json'));
const official=read(path.join(dir,'official-attribution.json'));
const attributionArgs={windows:official.windows,policy:policy.transactionPolicy};
for(const [index,rows] of [official.first,official.second].entries()){
 const target=rows.find(r=>r.providerWeek===receipt.week);
 assert.deepEqual(target?.transactions,observations[index].transactions,'Official receipt window not bound to certified observation');
}
const verified=attributeTransactions({...attributionArgs,observations:official.second});
assert.deepEqual(attributeTransactions({...attributionArgs,observations:official.first}),verified);
assert.deepEqual(verified,official.attribution);
assert(verified.ready&&verified.pending.length===0);
const waiverPlayerIds=[...new Set(verified.attributed.filter(r=>r.receipt.type==='waiver'&&r.receipt.status==='complete').flatMap(r=>Object.keys(r.receipt.adds??{})))].sort();
assert.deepEqual(Object.keys(official.waiverPlayerMetadata??{}).sort(),waiverPlayerIds,'Incomplete adjacent waiver metadata');
for(const id of waiverPlayerIds)if(evidence.playerMetadata[id])assert.deepEqual(official.waiverPlayerMetadata[id],evidence.playerMetadata[id],'Conflicting waiver player metadata '+id);
const selection=preserveArchivedWaiverLabels({week:receipt.week,attribution:verified,players:{...official.waiverPlayerMetadata,...evidence.playerMetadata},rosterNames,read:correctedRead});
assert.deepEqual(official.preservedWaiverLabels,selection.preserved);
assert.deepEqual(evidence.rawTransactions,selection.transactions);
const attributionPath='data-integrity/official-transaction-attribution-'+policy.year+'.json';
const priorAttribution=fs.existsSync(attributionPath)?read(attributionPath):{schema:'fellas-official-transaction-attribution-v1',year:policy.year,batches:[]};
assert.equal(priorAttribution.year,policy.year);
const windowKey=w=>JSON.stringify(w.map(x=>x.week));
for(const source of [previous.official,official]){
 priorAttribution.batches=priorAttribution.batches.filter(b=>windowKey(b.windows)!==windowKey(source.windows)).concat({windows:source.windows,observations:source.second});
}
const dropPath='data-integrity/between-week-roster-drops-'+policy.year+'.json';
assert.deepEqual(evidence.rawMatchups,latest.matchups.map(r=>({roster_id:r.roster_id,points:r.points,starters:r.starters,starters_points:r.starters_points})));
const updates=prepareWeeklyEvidence(candidate,evidence,correctedRead);verifyWeeklyInputCoverage(receipt.week,p=>updates[p]??correctedRead(p));
// The same receipt can be seen in an earlier replay's incomplete calendar
// and the next import's expanded calendar. A verified weekly receipt takes
// precedence over a provisional between-week classification, without duplication.
const weeklyById=new Map((updates[paths.tx]??correctedRead(paths.tx)).rows.map(r=>[r.id,r]));
const observedDrops=[];
for(const item of [...previous.verified.lockedPeriodDrops,...verified.lockedPeriodDrops]){
 const weekly=weeklyById.get(item.id);
 if(weekly){
  const raw=item.receipt;
  assert.equal(weekly.timestamp,item.processedAt,'Drop timestamp mismatch '+item.id);
  assert(['add','drop'].includes(weekly.type),'Unexpected archived drop type '+item.id);
  assert.equal(weekly.adds.length,0);
  assert.deepEqual([...weekly.drops].sort(),Object.keys(raw.drops??{}).sort());
  assert.deepEqual([...weekly.teamIds].map(String).sort(),raw.roster_ids.map(String).sort());
  continue;
 }
 observedDrops.push(item);
}
const archivedDrops=fs.existsSync(dropPath)?read(dropPath).rows:[];
assert(archivedDrops.every(r=>!weeklyById.has(r.id)),'Previously archived between-week drop collides with weekly receipt');
const {added,...dropArchive}=mergeBetweenWeekDrops({year:policy.year,existing:archivedDrops,observed:observedDrops,rosterIds:policy.rosterIds});
const candidateDir='data-integrity/sleeper-sync-candidates';
fs.mkdirSync(candidateDir,{recursive:true});
const candidatePath=candidateDir+'/2026-week'+receipt.week+'.json';
const evidencePath=candidateDir+'/2026-domain-evidence-week'+receipt.week+'.json';
for(const p of [candidatePath,evidencePath])assert(!fs.existsSync(p),'Unexpected pre-existing staging evidence '+p);
// Apply only independently verified prior-week additions, never score changes.
if(previous.summary.newCompleted+previous.summary.newClaims+previous.summary.newAcquisitions>0){
 for(const [p,doc] of Object.entries(previous.updates))fs.writeFileSync(p,JSON.stringify(doc,null,2)+'\n');
 console.log('Prior-week late receipts reconciled '+JSON.stringify(previous.summary));
}
fs.writeFileSync(attributionPath,JSON.stringify(priorAttribution,null,2)+'\n');
fs.writeFileSync(dropPath,JSON.stringify(dropArchive,null,2)+'\n');
fs.writeFileSync(candidatePath,JSON.stringify(candidate,null,2)+'\n');
fs.writeFileSync(evidencePath,JSON.stringify(evidence,null,2)+'\n');
// Approval is scoped to this isolated CI process after independent evidence verification.
// Never set repository-wide approval or grant production write credentials.
const approvedEnv={...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'YES',FELLAS_APPROVE_NFL_WEEKLY_REFRESH:'YES'};
const run=(name,args=[],env=approvedEnv)=>execFileSync(process.execPath,['scripts/'+name,...args],{stdio:'inherit',env});
run('apply-reviewed-sleeper-week.mjs',[candidatePath],{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'YES',FELLAS_APPROVE_NFL_WEEKLY_REFRESH:'YES'});
for(const name of ['refresh-certified-record-watch-feed.mjs','sync-franchise-timeline-current.mjs','sync-weekly-manager-portfolios.mjs','sync-weekly-manager-fallbacks.mjs','sync-records-career-fallbacks.mjs','verify-weekly-ledger-parity.mjs','verify-current-week-website.mjs','verify-core-consumers.mjs','verify-franchise-timeline-freshness.mjs','verify-canonical-history.mjs'])run(name);
run('audit-weekly-publication.mjs',['--expected-week='+receipt.week]);
fs.rmSync(candidatePath);
fs.writeFileSync(path.join(dir,'build-status.json'),JSON.stringify({status:'SHADOW_BUILD_CERTIFIED',week:receipt.week,evidenceHash:receipt.evidenceHash},null,2)+'\n');
console.log('PASS: isolated central regeneration, no push or publication performed');
