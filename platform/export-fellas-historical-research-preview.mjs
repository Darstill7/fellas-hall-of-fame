// Deterministic scoped preview; no official ownership credits or production writes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
const inventory=JSON.parse(execFileSync(process.execPath,['scripts/inventory-next-record-review.mjs'],{encoding:'utf8',maxBuffer:32*1024*1024}));
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
try{
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(({payload})=>{const c=JSON.parse(payload);return [c.id,c]}));
 const categories=inventory.eligibility.rows.filter(r=>['held-archive-scope','held-hindsight-scope'].includes(r.eligibility)).map(r=>{
  const c=candidates.get(r.id);assert(c&&c.entries===c.rankings.length&&c.holders.length,r.id);
  assert(!r.publicOwnership&&r.ownerType==='manager');
  const bestByManager=new Map();
  for(const mark of c.rankings){
   const manager=norm(mark.manager);assert(manager&&Number.isFinite(mark.value),r.id);
   const prior=bestByManager.get(manager);
   if(!prior||(c.direction==='low'?mark.value<prior.value:mark.value>prior.value))bestByManager.set(manager,{manager,value:mark.value,year:mark.year??null,week:mark.week??null});
  }
  const personalBests=[...bestByManager.values()].sort((a,b)=>(c.direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager));
  let previous,rank;
  for(const [i,m] of personalBests.entries()){if(i===0||m.value!==previous)rank=i+1;previous=m.value;m.rank=rank;}
  const holders=[...new Set(c.holders.map(h=>norm(h.manager)))].sort();
  assert.deepEqual(personalBests.filter(m=>m.rank===1).map(m=>m.manager).sort(),holders,r.id);
  const title=c.title;
  return {id:c.id,title,family:r.family,direction:c.direction,unit:c.unit,scope:c.scope,entries:c.entries,holders,value:personalBests[0].value,personalBests,ownershipEligible:false,publication:'historical-research-preview'};
 }).sort((a,b)=>a.id.localeCompare(b.id));
 assert.equal(categories.length,45);assert.equal(new Set(categories.map(c=>c.id)).size,45);
 const latest=db.prepare('SELECT year,week FROM regular_matchup ORDER BY year DESC,week DESC LIMIT 1').get();
 assert.equal(latest.year,inventory.coverage.year);assert.equal(latest.week,inventory.coverage.throughWeek);
 const output={schema:'fellas-central-historical-research-preview-v1',status:'development-preview-not-published',coverage:inventory.coverage,categoryCount:categories.length,officialOwnershipCredits:0,categories};
 const counts=Object.fromEntries(['transaction','waiver-production','lineup'].map(f=>[f,categories.filter(c=>c.family===f).length]));
 assert.deepEqual(counts,{'transaction':24,'waiver-production':5,'lineup':16});
 output.familyCounts=counts;
 process.stdout.write(JSON.stringify(output,null,2)+'\n');
}finally{db.close()}
