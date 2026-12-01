// An append-only observation layer, separate from approved scoring and historical receipts.
import assert from 'node:assert/strict';
const sorted=a=>[...a].sort();
const same=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
export function mergeTransactionObservation(previous,next){
 assert.equal(next.schema,'fellas-live-transaction-observation-v1');
 assert.equal(next.league,'1340027406009761792');assert.equal(next.year,2026);
 assert(Number.isInteger(next.week)&&next.week>=1&&next.week<=18);
 assert(Number.isFinite(Date.parse(next.observedAt)),'Missing collection timestamp');
 assert.equal(next.transactionWindow.week,next.week);
 assert.equal(next.transactionWindow.ok,true);
 const keys=['completedTransactions','waiverReceipts'];
 const all=[...next.completedTransactions,...next.waiverReceipts.filter(x=>x.status==='failed')];
 assert.equal(new Set(all.map(x=>x.id)).size,all.length,'Duplicate terminal transaction');
 assert(all.length<=next.transactionWindow.count,'Invalid observation count');
 if(previous){
  assert.equal(previous.week,next.week);assert.equal(previous.league,next.league);assert.equal(previous.year,next.year);
  assert(Date.parse(next.observedAt)>=Date.parse(previous.observedAt),'Older observation cannot replace newer observation');
  for(const key of keys)for(const old of previous[key]){
   const row=next[key].find(x=>x.id===old.id);
   assert(row&&old.type===row.type,'Missing or changed terminal receipt '+old.id);
   if(key==='waiverReceipts')assert(old.status===row.status&&old.bid===row.bid&&same(old.rosterIds,row.rosterIds)&&same(old.playerIds,row.playerIds),'Changed waiver receipt '+old.id);
   else assert(same(old.teamIds,row.teamIds)&&same(old.adds,row.adds)&&same(old.drops,row.drops),'Changed completed transaction '+old.id);
  }
  for(const old of previous.acquisitionWeek.tx){
   const row=next.acquisitionWeek.tx.find(x=>x.id===old.id);
   assert(row&&row.type===old.type&&same(row.teamIds,old.teamIds)&&same(row.players.map(p=>p.id),old.players.map(p=>p.id)),'Changed acquisition '+old.id);
  }
 }
 return structuredClone(next);
}
