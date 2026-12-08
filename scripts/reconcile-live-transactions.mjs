// Pure review overlay: never mutates canonical receipts or certifies scores.
import assert from 'node:assert/strict';
const set=a=>JSON.stringify([...a].map(String).sort());
const unique=(rows,label)=>{const m=new Map();for(const r of rows){assert(/^\d+$/.test(r.id)&&!m.has(r.id),label+' duplicate/invalid ID '+r.id);m.set(r.id,r)}return m};
function parity(a,b,fields,arrays){for(const k of fields)assert.equal(a[k],b[k],'Changed '+k+' '+a.id);for(const k of arrays)assert.equal(set(a[k]),set(b[k]),'Changed '+k+' '+a.id)}
export function reconcileLiveTransactions({finalizedWeek,transactions,waivers,acquisitions,observations,officialWeeks=new Map()}){
 assert(Number.isInteger(finalizedWeek)&&finalizedWeek>=0&&finalizedWeek<=14);
 const tx=unique(transactions,'canonical transaction'),claims=unique(waivers,'canonical waiver'),adds=unique(acquisitions,'canonical acquisition');
 const newTransactions=[],newWaivers=[],newAcquisitions=[],windows=[],seenWeeks=new Set();
 let matchedTransactions=0,matchedWaivers=0,matchedAcquisitions=0;
 const observedIds=new Map();
 for(const o of [...observations].sort((a,b)=>a.week-b.week)){
  assert.equal(o.schema,'fellas-live-transaction-observation-v1');assert.equal(o.year,2026);assert.equal(o.league,'1340027406009761792');
  assert(Number.isInteger(o.week)&&o.week>=1&&o.week<=18&&!seenWeeks.has(o.week),'Invalid or duplicate observed week');seenWeeks.add(o.week);
  assert(Number.isFinite(Date.parse(o.observedAt))&&Number.isInteger(o.finalizedScoringThroughWeek)&&o.finalizedScoringThroughWeek<=finalizedWeek,'Invalid observation cutoff');
  assert.equal(o.transactionWindow.week,o.week);assert.equal(o.transactionWindow.ok,true);assert.equal(o.acquisitionWeek.week,o.week);
  const raw=new Map();for(const r of o.rawTransactions){const id=String(r.transaction_id);assert(/^\d+$/.test(id)&&!raw.has(id),'Duplicate raw ID');assert(['complete','failed'].includes(r.status));raw.set(id,r)}
  assert.equal(raw.size,o.transactionWindow.count);assert.equal(o.providerRowCount,raw.size+o.pendingRowCount);assert(Number.isInteger(o.pendingRowCount)&&o.pendingRowCount>=0);
  const ct=unique(o.completedTransactions,'observed transaction'),cw=unique(o.waiverReceipts,'observed waiver'),ca=unique(o.acquisitionWeek.tx,'observed acquisition');
  for(const [id,r] of raw){
   assert(!observedIds.has(id),'Cross-window duplicate '+id);observedIds.set(id,o.week);
   const type=r.type==='free_agent'?'add':r.type;
   const officialWeek=officialWeeks.get(id)??o.week;
   assert.equal(ct.has(id),r.status==='complete','Completed receipt coverage '+id);
   assert.equal(cw.has(id),r.type==='waiver','Waiver coverage '+id);
   assert.equal(ca.has(id),r.status==='complete'&&['add','waiver'].includes(type)&&Object.keys(r.adds??{}).length>0,'Acquisition coverage '+id);
   if(ct.has(id)){const t=ct.get(id);parity(t,{id,type,week:o.week,teamIds:r.roster_ids,adds:Object.keys(r.adds??{}),drops:Object.keys(r.drops??{})},['type','week'],['teamIds','adds','drops']);assert.equal(t.timestamp,r.status_updated??r.created);assert.equal(t.date,new Date(t.timestamp).toISOString().slice(0,10));if(tx.has(id)){parity({...t,week:officialWeek},tx.get(id),['type','week'],['teamIds','adds','drops']);matchedTransactions++}else{assert.notEqual(t.type,'trade','Unexpected completed trade requires separate approval');newTransactions.push({...t,week:officialWeek})}}
   if(cw.has(id)){const w=cw.get(id);assert(Number.isSafeInteger(w.bid)&&w.bid>=0);parity(w,{id,type:'waiver',week:o.week,status:r.status,bid:r.settings?.waiver_bid,rosterIds:r.roster_ids,playerIds:Object.keys(r.adds??{})},['type','week','status','bid'],['rosterIds','playerIds']);if(claims.has(id)){parity({...w,week:officialWeek},claims.get(id),['type','week','status','bid'],['rosterIds','playerIds']);matchedWaivers++}else newWaivers.push({...w,week:officialWeek})}
   if(ca.has(id)){const a=ca.get(id);parity(a,{id,type,week:o.week,teamIds:r.roster_ids},['type','week'],['teamIds']);assert.equal(set(a.players.map(p=>p.id)),set(Object.keys(r.adds??{})));if(adds.has(id)){const b=adds.get(id);parity({...a,week:officialWeek},b,['type','week'],['teamIds']);assert.equal(set(a.players.map(p=>p.id)),set(b.players.map(p=>p.id)));matchedAcquisitions++}else newAcquisitions.push({...a,week:officialWeek})}
  }
  for(const m of [ct,cw,ca])for(const id of m.keys())assert(raw.has(id),'Unbacked normalized receipt '+id);
  windows.push({week:o.week,observedAt:o.observedAt,terminalRows:raw.size,pendingRows:o.pendingRowCount,coverage:'observed-not-finalized'});
 }
 return {schema:'fellas-live-transaction-reconciliation-v1',status:'REVIEW_ONLY_NOT_PUBLISHED',finalizedScoringThroughWeek:finalizedWeek,windows,matchedTransactions,matchedWaivers,matchedAcquisitions,newTransactions,newWaivers,newAcquisitions,additionalCompletedSpend:newWaivers.filter(r=>r.status==='complete').reduce((n,r)=>n+r.bid,0),additionalFailedAttemptedSpend:newWaivers.filter(r=>r.status==='failed').reduce((n,r)=>n+r.bid,0)};
}
