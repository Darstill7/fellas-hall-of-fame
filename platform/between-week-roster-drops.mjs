// Preserve between-week roster drops without treating them as acquisitions or FAAB claims.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
export function mergeBetweenWeekDrops({year,existing=[],observed,rosterIds}){
 const rows=new Map();
 for(const r of existing){assert(!rows.has(r.id),'Duplicate archived drop');rows.set(r.id,r)}
 const added=[];
 for(const item of observed){
  const t=item.receipt;
  assert.equal(t.transaction_id,item.id);
  assert.equal(t.type,'free_agent');assert.equal(t.status,'complete');
  assert.equal(Object.keys(t.adds??{}).length,0);
  assert.equal(item.beforeWeek,item.afterWeek+1);
  assert(Number.isFinite(item.processedAt));
  assert.equal(t.status_updated??t.created,item.processedAt);
  const drops=Object.entries(t.drops??{}).map(([playerId,rosterId])=>({playerId,rosterId:Number(rosterId)})).sort((a,b)=>a.playerId.localeCompare(b.playerId));
  assert(drops.length&&drops.every(d=>rosterIds.includes(d.rosterId)&&t.roster_ids.includes(d.rosterId)),'Invalid roster drop ownership');
  const row={id:item.id,year,afterWeek:item.afterWeek,beforeWeek:item.beforeWeek,timestamp:item.processedAt,providerWeeks:[...new Set(item.providerWeeks)].sort((a,b)=>a-b),drops};
  if(rows.has(row.id)){
   const prior=rows.get(row.id);
   assert(isDeepStrictEqual({...prior,providerWeeks:[]},{...row,providerWeeks:[]}),'Previously archived drop changed');
   row.providerWeeks=[...new Set([...prior.providerWeeks,...row.providerWeeks])].sort((a,b)=>a-b);
  }else added.push(row.id);
  rows.set(row.id,row);
 }
 return {schema:'fellas-between-week-roster-drops-v1',year,rows:[...rows.values()].sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id)),added};
}
