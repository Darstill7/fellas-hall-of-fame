import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {reconcileLiveTransactions} from './reconcile-live-transactions.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
import {fellasLeague} from '../assets/league-config.mjs';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const proof=read('data-integrity/roster-faab-observation-2026.json');
const current=read('data/current-rosters-v1.json');
const original=read('data/keeper_ownership_snapshot_2026_v1.json');
assert.equal(current.leagueId,proof.leagueId);
assert.equal(current.collectedAt,proof.collectedAt);
assert.equal(current.season,2026);
const transactions=read('data-integrity/keeper-2026-transaction-source-v1.json').rows;
const waivers=read('data-integrity/faab-provider-receipts-2026.json').receipts;
const acquisitions=read('data/acquisitions_2026.json').weeks.flatMap(w=>w.tx);
const dir='data-integrity/reviewed-live-transaction-evidence/';
const observations=readdirSync(dir).sort().map(name=>read(dir+name));
const cutoff=Date.parse(proof.collectedAt);
assert(Number.isFinite(cutoff));
assert.equal(original.observedOn,proof.collectedAt.slice(0,10));
assert.equal(original.providerSnapshot.startersWeek,proof.counts.length);
assert.equal(proof.balances.length,10);
assert.equal(new Set(proof.trades.map(t=>t.id)).size,proof.trades.length);
for(const o of observations){
 assert(o.week<=proof.counts.length&&Date.parse(o.observedAt)<=cutoff,'Refresh roster and FAAB evidence before adding newer transactions');
 assert.equal(o.pendingRowCount,0,'Pending transactions require review');
}
const extra=reconcileLiveTransactions({finalizedWeek:14,transactions,waivers,acquisitions,observations});
const moves=[...transactions,...extra.newTransactions].sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id));
const claims=new Map([...waivers,...extra.newWaivers].map(r=>[r.id,r]));
const supplement=read('data/keeper-live-acquisition-evidence-v1.json');
for(const {receipt:r,bid,roster} of supplement.rows){
 if(r.type!=='waiver')continue;
 const w=claims.get(r.id);
 if(w){
  assert.equal(w.status,'complete');
  assert.equal(w.bid,bid);
  assert.deepEqual(w.rosterIds,[roster]);
 }else claims.set(r.id,{id:r.id,week:r.week,rosterIds:[roster],playerIds:r.players.map(p=>p.id),bid,status:'complete'});
}
const ids=new Map(moves.map(r=>[r.id,r]));
assert.equal(ids.size,moves.length);
for(const c of claims.values()){
 assert(['complete','failed'].includes(c.status)&&Number.isSafeInteger(c.bid)&&c.bid>=0);
 assert.equal(c.rosterIds.length,1);
 assert(rosterNames.has(+c.rosterIds[0]));
 if(c.status==='complete'){
  const move=ids.get(c.id);
  assert.equal(move?.type,'waiver');
  assert.equal(move.week,c.week);
  assert.deepEqual(move.teamIds,c.rosterIds);
  assert.deepEqual([...move.adds].sort(),[...c.playerIds].sort());
 }else{
  assert(!ids.has(c.id));ids.set(c.id,c);
 }
}
for(const m of moves.filter(r=>r.type==='waiver'))assert(claims.has(m.id));
assert.equal(ids.size,proof.counts.reduce((a,b)=>a+b,0));
proof.counts.forEach((n,i)=>assert.equal([...ids.values()].filter(t=>t.week===i+1).length,n));

const owners=new Map();
for(const p of read('data/fellas-central-draft-receipts-v1.json').rows.filter(p=>p.year===2026)){
 assert(!owners.has(p.playerId)&&rosterNames.get(+p.roster)===p.manager);
 owners.set(p.playerId,+p.roster);
}
assert.equal(owners.size,proof.draft.rounds*proof.draft.teams);
for(const m of moves){
 assert(Number.isSafeInteger(m.timestamp)&&m.timestamp<=cutoff);
 if(m.timestamp<proof.draft.startTime)continue;
 const sides=m.sides??[{teamId:m.teamIds[0],adds:m.adds,drops:m.drops}];
 for(const s of sides)for(const id of s.drops){
  assert.equal(owners.get(id),+s.teamId,'Incorrect drop '+id+' in '+m.id);owners.delete(id);
 }
 for(const s of sides)for(const id of s.adds){
  assert(!owners.has(id)&&rosterNames.has(+s.teamId),'Conflicting add '+id);owners.set(id,+s.teamId);
 }
}
const seen=new Set();
assert.equal(current.teams.length,10);
assert.equal(new Set(current.teams.map(t=>t.rosterId)).size,10);
for(const t of current.teams){
 assert.equal(t.manager,rosterNames.get(t.rosterId));
 assert.equal(t.startersWeek,proof.counts.length);
 assert.equal(t.starters.length,9);
 for(const p of [...t.starters.filter(player=>player.id!=='0'),...t.bench,...t.reserve,...t.taxi]){
  assert(!seen.has(p.id));seen.add(p.id);
  assert.equal(owners.get(p.id),t.rosterId,'Ownership mismatch for '+p.id);
 }
}
assert.equal(owners.size,seen.size);
assert.equal(original.rows.length,20);
assert.equal(new Set(original.rows.map(k=>k.playerId)).size,20);
for(const k of original.rows){
 assert.equal(owners.get(k.playerId),k.rosterId,'Recheck keeper '+k.player);
 assert.equal(rosterNames.get(k.rosterId),k.rosterManagerAtSnapshot);
 assert.equal(k.eligibilityAtLock,null);
}
const transfers=new Map();
for(const trade of proof.trades){
 const receipt=ids.get(trade.id);
 assert.equal(receipt?.type,'trade');
 assert.deepEqual(trade.sides.map(s=>s.roster).sort(),receipt.teamIds.map(Number).sort());
 let net=0;
 for(const s of trade.sides){
  assert([s.received,s.sent].every(n=>Number.isSafeInteger(n)&&n>=0));
  net+=s.received-s.sent;
  transfers.set(s.roster,(transfers.get(s.roster)||0)+s.received-s.sent);
 }
 assert.equal(net,0);
}
const rows=[...rosterNames].map(([rosterId,manager])=>{
 const bids=[...claims.values()].filter(c=>+c.rosterIds[0]===rosterId);
 const wins=bids.filter(c=>c.status==='complete');
 const spent=wins.reduce((n,c)=>n+c.bid,0),netTrade=transfers.get(rosterId)||0;
 const remaining=fellasLeague.faabBudget+netTrade-spent;
 assert.equal(remaining,proof.balances.find(r=>r.roster===rosterId)?.remaining,'FAAB mismatch for '+manager);
 return {manager,rosterId,spent,netTrade,remaining,won:wins.length,failed:bids.length-wins.length};
});
const additions=extra.newAcquisitions.map(r=>({year:2026,roster:r.teamIds[0],manager:rosterNames.get(+r.teamIds[0]),bid:claims.get(r.id)?.bid??null,receipt:r}));
const report={season:2026,observedAt:proof.collectedAt,throughWeek:proof.counts.length,
 budget:fellasLeague.faabBudget,players:owners.size,transactions:ids.size,rows,additions};
const out='data/fellas-central-roster-budget-2026.json',bytes=JSON.stringify(report,null,2)+'\n';
if(process.argv.includes('--check'))assert.equal(readFileSync(out,'utf8'),bytes);
else writeFileSync(out,bytes);
console.log('Verified',ids.size,'transactions,',owners.size,'players, 20 keeper owners and 10 FAAB balances');
