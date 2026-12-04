// Add reviewed playoff acquisitions to the central evidence layer, never to waiver spend.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const hash=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const ids=a=>JSON.stringify(a.map(String).sort());
export function loadReviewedPlayoffAcquisitions({identity,receipts,recoveredTransactions}){
 const path='data-integrity/reviewed-playoff-acquisitions-2023-2025.json';
 const bytes=fs.readFileSync(path),doc=JSON.parse(bytes);
 assert.equal(doc.schema,'fellas-reviewed-playoff-acquisition-evidence-v1');
 assert.equal(doc.status,'reviewed-not-published');
 const checkpoint='data-integrity/historical-transaction-audit-checkpoint-2026-12-04.json';
 const cb=fs.readFileSync(checkpoint);assert.equal(hash(cb),doc.auditCheckpointSha);
 const audit=JSON.parse(cb);assert.equal(audit.run,doc.auditRun);
 const key=x=>x.year+':'+x.id;
 const expected=new Set(audit.reviews.flatMap(v=>v.extraAcquisitions.map(id=>v.year+':'+id)));
 const base=new Set(receipts.acquisitions.map(key));
 const claims=new Map(receipts.claims.map(x=>[key(x),x]));
 const observations=new Map(recoveredTransactions.observations.map(x=>[key(x),x]));
 const owners=new Map(identity.map(x=>[x.year+':'+x.roster,x.manager]));
 const rows=[];
 for(const x of doc.rows){
  const k=key(x);assert(expected.delete(k),'Unexpected or duplicate '+k);assert(!base.has(k),'Duplicate base acquisition '+k);
  const o=observations.get(k);assert(o&&o.status==='complete',k);
  assert.equal(o.source,x.source,k);assert.equal(recoveredTransactions.sources[x.source],x.sourceSha,k);
  const t=o.payload;assert.equal(t.week,x.week);assert(x.week>=15&&x.week<=17);
  assert.equal(t.type,x.type);assert.deepEqual(t.teamIds.map(String),[x.roster]);assert.deepEqual(t.added,x.players);assert.deepEqual(t.dropped,x.drops);
  const manager=owners.get(x.year+':'+x.roster);assert(manager,k);
  const c=claims.get(k);
  if(x.type==='waiver'){
   assert(c&&c.status==='complete',k);assert.equal(x.waiverReceiptId,c.id);assert.equal(x.bid,c.bid);assert.equal(x.bid,t.faabBid);
   assert.equal(c.week,x.week);assert.deepEqual(c.managers,[manager]);assert.equal(ids(c.payload.playerIds),ids(x.players.map(p=>p.id)));
  }else{assert.equal(x.type,'add');assert(!c);assert.equal(x.bid,null);assert.equal(x.waiverReceiptId,null);}
  rows.push({...x,manager,scope:'reviewed_playoff_extension'});
 }
 assert.equal(expected.size,0);
 return {sources:{[path]:hash(bytes),[checkpoint]:hash(cb)},rows};
}
