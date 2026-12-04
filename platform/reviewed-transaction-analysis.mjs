// Analytical inventory only. Never replace the locked transaction/ownership facts.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const key=x=>x.year+':'+x.id;
const sorted=a=>a.map(String).sort();
const hash=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
export function buildReviewedTransactionAnalysis({identity,transactions,coverage,recovered,receipts,reviewedPlayoff}){
 const sources={};
 const read=p=>{const b=fs.readFileSync(p);sources[p]=hash(b);return JSON.parse(b)};
 const audit=read('data-integrity/historical-transaction-audit-checkpoint-2026-12-04.json');
 const locked=read('data/trade_receipts_locked_2020_2026_v1.json');
 const owners=new Set(identity.map(x=>x.year+':'+x.roster));
 const trades=new Map(locked.rows.map(x=>[key(x),x]));
 const cash=new Set(locked.cashOnlyTransfers.map(key));
 const acqs=new Map([...receipts.acquisitions,...reviewedPlayoff.rows].map(x=>[key(x),x]));
 const claims=new Map(receipts.claims.map(x=>[key(x),x]));
 const original=transactions.filter(x=>x.year>=2020&&x.year<=2022);
 const analytical=original.filter(x=>x.type!=='trade'||trades.has(key(x)));
 for(const t of original.filter(x=>x.type==='trade'))assert(trades.has(key(t))||cash.has(key(t)),key(t)+' unclassified trade');
 const outCoverage=coverage.filter(x=>x.year>=2020&&x.year<=2022);
 const summaries=[];
 for(const v of audit.reviews){
  const year=v.year;
  assert([2023,2024,2025].includes(year));
  for(const x of [v.waiverReview,v.acquisitionReview,v.tradeReview])assert(!x.missing.length&&!x.mismatch.length);
  assert(!v.extraWaivers.length&&!v.extraTrades.length&&!v.countMismatches.length);
  const windows=recovered.coverage.filter(x=>x.year===year).sort((a,b)=>a.week-b.week);
  assert.equal(windows.length,v.windows);
  assert(windows.every((w,i)=>w.week===i+1&&w.reportedRows===w.normalizedRows));
  const obs=recovered.observations.filter(x=>x.year===year);
  assert.equal(obs.length,v.observations);
  assert.equal(obs.filter(x=>x.status==='complete').length,v.completed);
  const seen=new Set(),admitted=[],excludedCash=[];
  for(const x of obs){
   const k=key(x),p=x.payload;
   assert(!seen.has(k),k);seen.add(k);
   if(p.type==='waiver'&&['complete','failed'].includes(x.status)){
    const c=claims.get(k);assert(c,k);assert.equal(c.status,x.status);assert.equal(c.week,p.week);assert.equal(c.bid,p.faabBid);
    assert.deepEqual(sorted(c.payload.rosterIds),sorted(p.teamIds));assert.deepEqual(sorted(c.payload.playerIds),sorted(p.added.map(y=>y.id)));
   }
   if(x.status!=='complete')continue;
   assert(Number.isFinite(p.timestamp)&&Number.isInteger(p.week),k);
   assert(p.teamIds.every(id=>owners.has(year+':'+id)),k);
   if(p.type==='trade'){
    if(cash.has(k)){excludedCash.push(x.id);continue}
    const t=trades.get(k);assert(t,k+' unknown player trade');
    assert.deepEqual(sorted(t.sides.map(s=>s.rosterId)),sorted(p.teamIds));
    assert.deepEqual(sorted(t.sides.flatMap(s=>s.incoming.map(y=>y.id))),sorted(p.added.map(y=>y.id)));
    assert.deepEqual(sorted(t.sides.flatMap(s=>s.outgoing.map(y=>y.id))),sorted(p.dropped.map(y=>y.id)));
    // Locked receipt is authoritative for trade timestamp, week and allocation.
    admitted.push({year,id:x.id,type:'trade',week:t.providerWeek,timestamp:Date.parse(t.completedAt),teamIds:t.sides.map(s=>String(s.rosterId)),adds:t.sides.flatMap(s=>s.incoming.map(y=>String(y.id))),drops:t.sides.flatMap(s=>s.outgoing.map(y=>String(y.id))),faabBid:null,sourceStatus:'locked_trade_receipt',source:x.source});
    continue;
   }
   assert(['waiver','add','free_agent','drop'].includes(p.type),k+' unsupported completed type');
   assert.equal(p.teamIds.length,1,k);
   if(p.added.length){const a=acqs.get(k);assert(a,k+' unreviewed acquisition');assert.equal(a.week,p.week);assert.equal(a.roster,String(p.teamIds[0]));assert.deepEqual(sorted((a.players??a.payload.players).map(y=>y.id)),sorted(p.added.map(y=>y.id)))}
   admitted.push({year,id:x.id,type:p.type,week:p.week,timestamp:p.timestamp,teamIds:p.teamIds.map(String),adds:p.added.map(y=>String(y.id)),drops:p.dropped.map(y=>String(y.id)),faabBid:p.faabBid??null,sourceStatus:'cross_receipt_reviewed_provider_observation',source:x.source});
  }
  assert.equal(admitted.length+excludedCash.length,v.completed);
  for(const a of acqs.values())if(a.year===year)assert(seen.has(key(a)),key(a));
  for(const c of claims.values())if(c.year===year)assert(seen.has(key(c)),key(c));
  for(const t of trades.values())if(t.year===year)assert(admitted.some(x=>x.id===t.id),key(t));
  analytical.push(...admitted);
  outCoverage.push({year,kind:'cross_receipt_reviewed_observations',weeks:windows.map(w=>({week:w.week,success:true,source:w.source})),limitation:'Archive cross-receipt parity; independent provider completeness not established.'});
  summaries.push({year,observations:obs.length,admitted:admitted.length,excludedCash,coverage:'cross_receipt_reviewed_observations',publication:'held'});
 }
 assert.equal(new Set(analytical.map(key)).size,analytical.length);
 return {sources,transactions:analytical,coverage:outCoverage,summaries};
}
