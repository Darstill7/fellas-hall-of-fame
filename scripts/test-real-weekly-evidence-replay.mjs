// Real Week 11 replay in a disposable checkout. Provider-normalized archived
// Flaim receipts are adapted into the Sleeper wire shape; no live requests.
import fs from 'node:fs';
import {copyWeeklyFixture} from './copy-weekly-fixture.mjs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
import {prepareWeeklyEvidence,paths,rosterNames} from './prepare-weekly-domain-evidence.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const league='1340027406009761792',year=2026,week=11;
const ledgerPath='data/unified_record_book_2016_2026.json';
const ledger=read(ledgerPath),games=ledger.games.filter(g=>g.year===year&&g.week===week&&g.stage==='regular');
assert.equal(games.length,5);
const original=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,read(p)]));
const observed=read('data-integrity/2026-waiver-provider-weeks10-11-v1.json').weekWindows.find(w=>w.window.weeks[0]===week);
assert.equal(observed.transactions.length,27);
const players={},matchups=original.starters.weeks.find(w=>w.week===week).teams.map(t=>{
 for(const [id,name,position] of t.players)players[id]={full_name:name,position};
 const name=rosterNames.get(t.roster),game=games.find(g=>g.home===name||g.away===name);
 return {roster_id:t.roster,points:game.home===name?game.homeScore:game.awayScore,starters:t.players.map(p=>p[0]),starters_points:t.players.map(p=>p[3])};
});
const transactions=observed.transactions.map(t=>{
 for(const p of [...t.players_added,...t.players_dropped])players[p.id]??={full_name:p.name,position:p.position};
 const compact=original.tx.rows.find(r=>r.id===t.transaction_id);
 const map=(ps,kind)=>Object.fromEntries(ps.map(p=>{
  const owner=t.team_ids.length===1?t.team_ids[0]:compact?.sides?.find(s=>s[kind].includes(p.id))?.teamId;
  assert(owner,'Missing archived side allocation '+t.transaction_id);return [p.id,Number(owner)];
 }));
 return {transaction_id:t.transaction_id,status:t.status,type:t.type,roster_ids:t.team_ids.map(Number),adds:map(t.players_added,'adds'),drops:map(t.players_dropped,'drops'),status_updated:t.timestamp,settings:{waiver_bid:t.faab_bid}};
});
const candidate={year,week,league,games,status:'REVIEW_REQUIRED',matchupCount:5};
const bundle=buildWeeklyEvidence({league,year,week,providerWeek:12,matchups,transactions,players,rosterNames,games});
const base=structuredClone(original);
base.starters.weeks=base.starters.weeks.filter(w=>w.week<week);
base.waivers.weeks=base.waivers.weeks.filter(w=>w.week<week);
base.waivers.receipts=base.waivers.receipts.filter(w=>w.week<week);
base.acq.weeks=base.acq.weeks.filter(w=>w.week<week);
// Retain observed transaction IDs, as tomorrow's importer must do.
for(const r of bundle.waiverReceipts){
 const name=rosterNames.get(Number(r.rosterIds[0]));
 for(const x of [base.manager.managerSeasons.find(x=>x.year===year&&x.manager===name),base.manager.managerTotals.find(x=>x.manager===name)]){
  if(r.status==='complete'){x.completedClaims--;x.completedBidSpend-=r.bid;x[r.bid?'paidWins':'zeroDollarWins']--;}else{x.failedClaims--;x.failedAttemptedBidTotal-=r.bid;}
 }
}
base.manager.scope=base.manager.scope.replace('2026 weeks 1-11 (partial)','2026 weeks 1-10 (partial)');
const byPath=Object.fromEntries(Object.entries(paths).map(([k,p])=>[p,base[k]]));
const updates=prepareWeeklyEvidence(candidate,bundle,p=>byPath[p]);
const sorted=(rows,key)=>[...rows].sort((a,b)=>String(key(a)).localeCompare(String(key(b))));
const eq=(a,b,key)=>assert.deepEqual(sorted(a,key),sorted(b,key));
eq(updates[paths.starters].weeks.at(-1).teams,original.starters.weeks.find(w=>w.week===week).teams,r=>r.roster);
eq(updates[paths.waivers].receipts,original.waivers.receipts.filter(r=>r.week<=week),r=>r.id);
eq(updates[paths.acq].weeks.at(-1).tx,original.acq.weeks.find(w=>w.week===week).tx,r=>r.id);
assert.deepEqual(updates[paths.manager].managerTotals,original.manager.managerTotals);
assert.deepEqual(updates[paths.manager].managerSeasons,original.manager.managerSeasons);
// Preserve subsequent independently certified windows during historical replay.
for(const k of ['starters','waivers','acq'])updates[paths[k]].weeks.push(...original[k].weeks.filter(w=>w.week>week));
updates[paths.waivers].receipts.push(...original.waivers.receipts.filter(r=>r.week>week));
for(const k of ['archiveRecords','archiveWaivers','outcomeSummary'])updates[paths.waivers][k]=original.waivers[k];
updates[paths.manager].scope=original.manager.scope;
updates[paths.manager].largestCompletedBids=original.manager.largestCompletedBids;
const bad=structuredClone(bundle);bad.rawTransactions.pop();
assert.throws(()=>prepareWeeklyEvidence(candidate,bad,p=>byPath[p]),/Evidence normalization changed/);
const root=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-real-replay-'));
try{
 copyWeeklyFixture(root,tmp);
 // Restore approved scoring ledger; the replay reconstructs the supporting
 // domains and regenerates all central public projections from those inputs.
 for(const [p,d] of Object.entries(updates))fs.writeFileSync(path.join(tmp,p),JSON.stringify(d,null,2)+'\n');
 const outputs=fs.readdirSync('data').filter(p=>/^fellas-central-.*-v1\.json$/.test(p)).map(p=>'data/'+p).concat('assets/fellas-trade-museum-data.js');
 const installed='data/fellas-next-major-website-bundle-v1.json';
 const hasResearch=fs.existsSync(path.join(root,installed));
 if(hasResearch)outputs.push(installed);
 assert.equal(outputs.length,hasResearch?25:24);
 assert(outputs.includes('data/fellas-central-owner-v1.json'),'Missing shared owner projection');
 assert(outputs.includes('data/fellas-central-player-starts-v1.json'),'Player starts must participate in replay parity');
 if(hasResearch)assert(fs.existsSync(path.join(tmp,installed)),'Installed bundle missing from replay fixture');
 assert(outputs.includes('data/fellas-central-certified-matchup-records-v1.json'),'Certified records must participate in real weekly replay parity');
 assert(outputs.includes('data/fellas-central-trade-grades-v1.json'),'Trade grades must participate in real weekly replay parity');
 execFileSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs'],{cwd:tmp,env:{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'YES'},stdio:'inherit'});
 for(const p of outputs)assert(fs.readFileSync(path.join(tmp,p)).equals(fs.readFileSync(path.join(root,p))),'Week 11 replay projection mismatch '+p);
 if(process.env.FELLAS_TEST_NEXT_MAJOR_PREVIEW==='YES'){
  const reference=path.join(tmp,'next-major-reference'),replayed=path.join(tmp,'next-major-replayed');
  execFileSync(process.execPath,['platform/build-fellas-central-db.mjs'],{cwd:root,stdio:'inherit'});
  execFileSync(process.execPath,['platform/build-next-major-preview.mjs',reference],{cwd:root,stdio:'inherit'});
  execFileSync(process.execPath,['platform/build-next-major-preview.mjs',replayed],{cwd:tmp,stdio:'inherit'});
  for(const file of fs.readdirSync(reference))assert(fs.readFileSync(path.join(reference,file)).equals(fs.readFileSync(path.join(replayed,file))),'Research replay mismatch '+file);
  console.log('PASS: real Week 11 receipt replay preserves all four next-major projections and manifest');
 }
 console.log('PASS: real Week 11 supporting receipt replay, '+outputs.length+'/'+outputs.length+' published projections byte-identical');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
