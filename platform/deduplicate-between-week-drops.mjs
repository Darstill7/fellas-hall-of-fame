// A standalone drop must appear in exactly one archive. Legacy labels
// differ, but immutable receipt identity, timestamp and ownership cannot.
import assert from 'node:assert/strict';
export function excludeWeeklyArchivedDrops({weeklyRows,observed,existing=[]}){
 const byId=new Map(weeklyRows.map(r=>[r.id,r]));
 assert.equal(byId.size,weeklyRows.length,'Duplicate weekly receipt');
 assert(existing.every(r=>!byId.has(r.id)),'Previously archived between-week drop collides with weekly receipt');
 return observed.filter(item=>{
  const weekly=byId.get(item.id);
  if(!weekly)return true;
  const raw=item.receipt;
  assert.equal(raw.transaction_id,item.id);
  assert.equal(raw.type,'free_agent');assert.equal(raw.status,'complete');
  assert.equal(Object.keys(raw.adds??{}).length,0);
  assert.equal(raw.status_updated??raw.created,item.processedAt);
  assert.equal(weekly.timestamp,item.processedAt,'Drop timestamp mismatch '+item.id);
  assert(['add','drop'].includes(weekly.type),'Unexpected archived drop type '+item.id);
  assert.equal(weekly.adds.length,0);
  assert.deepEqual([...weekly.drops].sort(),Object.keys(raw.drops??{}).sort());
  assert.deepEqual([...weekly.teamIds].map(String).sort(),raw.roster_ids.map(String).sort());
  assert(raw.roster_ids.length===1&&Object.values(raw.drops??{}).every(r=>String(r)===String(raw.roster_ids[0])),'Ambiguous standalone drop ownership');
  return false;
 });
}
