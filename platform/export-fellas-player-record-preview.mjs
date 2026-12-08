// Development-only player-owned championship record projection.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
try{
 const evidence=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(domain).map(r=>JSON.parse(r.payload));
 const source=evidence('recoveredPlayerRecord'),coverage=evidence('recoveredPlayerCoverage')[0];
 assert.equal(source.length,19);assert(coverage&&coverage.linked+coverage.unlinked.length===coverage.observed);
 const portfolios=new Map();
 const categories=source.map(c=>{
  assert.equal(c.ownerType,'player');assert(c.scope&&c.entries===c.rankings.length&&c.holders.length);
  const best=new Map();
  for(const r of c.rankings){
   assert(typeof r.playerId==='string'&&r.playerId&&r.name&&Number.isFinite(r.value));
   const previous=best.get(r.playerId);
   if(!previous||(c.direction==='low'?r.value<previous.value:r.value>previous.value))best.set(r.playerId,{playerId:r.playerId,name:r.name,value:r.value,evidence:r.evidence.map(e=>({year:e.year,week:e.week,round:e.round,manager:e.manager,matchupId:e.matchupId,points:e.points/100}))});
  }
  const rankings=[...best.values()].sort((a,b)=>(c.direction==='low'?1:-1)*(a.value-b.value)||a.playerId.localeCompare(b.playerId));
  let prior,rank;
  for(const [i,r] of rankings.entries()){
   if(i===0||r.value!==prior)rank=i+1;r.rank=rank;prior=r.value;
   if(!portfolios.has(r.playerId))portfolios.set(r.playerId,{playerId:r.playerId,name:r.name,records:[]});
   portfolios.get(r.playerId).records.push({id:c.id,title:c.title,rank:r.rank,value:r.value,unit:c.unit,holder:r.rank===1});
  }
  const holders=[...new Set(c.holders.map(r=>r.playerId))].sort();
  assert.deepEqual(rankings.filter(r=>r.rank===1).map(r=>r.playerId).sort(),holders);
  return {id:c.id,title:c.title,ownerType:'player',scope:c.scope,direction:c.direction,unit:c.unit,entries:c.entries,value:rankings[0].value,holders,rankings,managerOwnershipEligible:false};
 }).sort((a,b)=>a.id.localeCompare(b.id));
 const players=[...portfolios.values()].map(p=>({...p,recordCount:p.records.filter(r=>r.holder).length,records:p.records.sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id))})).sort((a,b)=>b.recordCount-a.recordCount||a.playerId.localeCompare(b.playerId));
 assert.equal(new Set(categories.map(c=>c.id)).size,19);
 assert.equal(players.reduce((n,p)=>n+p.recordCount,0),categories.reduce((n,c)=>n+c.holders.length,0));
 const latest=db.prepare('SELECT year,week FROM regular_matchup ORDER BY year DESC,week DESC LIMIT 1').get();
 const years=[...new Set(categories.flatMap(c=>c.rankings.flatMap(r=>r.evidence.map(e=>e.year))))].sort();
 process.stdout.write(JSON.stringify({schema:'fellas-central-player-record-preview-v1',status:'development-preview-not-published',categoryCount:categories.length,managerOwnershipCreditsAdded:0,coverage:{ledgerYear:latest.year,ledgerWeek:latest.week,years,observed:coverage.observed,linked:coverage.linked,unresolved:coverage.unlinked.length},categories,players},null,2)+'\n');
}finally{db.close()}
