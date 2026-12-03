// Explicit semantic review; equal holders alone never establish duplicate definitions.
import assert from 'node:assert/strict';
const aliases={
 'turnaround-deepest-hole-playoff':'deepest-playoff-qualifier-hole',
 'turnaround-deepest-hole-champion':'deepest-champion-hole'
};
const related={
 'turnaround-deepest-hole-finalist':['finalist-opening-losses'],
 'collapse-strongest-season-no-final':['best-record-no-title','season-wins'],
 'playoff-upset-largest-seed-gap':['biggest-final-seed-upset'],
 'playoff-elimination-narrowest':['closest-opening-playoff-loss','closest-semifinal-loss','closest-championship-final'],
 'playoff-elimination-biggest-margin':['largest-championship-margin'],
 'collapse-last-four-losses-playoff':['turnaround-last-four-losses-finalist'],
 'turnaround-win-streak-finalist':['winning-streak']
};
export function reviewRecoveredRegistry(categories){
 const ids=new Set(categories.map(c=>c.id));assert.equal(ids.size,categories.length);
 for(const id of [...Object.keys(aliases),...Object.keys(related)])assert(ids.has(id),id);
 return categories.map(c=>({id:c.id,title:c.title,disposition:aliases[c.id]?'alias-existing-definition':'candidate-distinct-scope',canonicalId:aliases[c.id]??c.id,relatedIds:related[c.id]??[],publication:'held-pending-full-registry-certification',reason:aliases[c.id]?'Same population, cumulative deficit metric and season scope as existing Legendary definition. Recompute existing holder; never count twice.':related[c.id]?'Different population, event scope or metric; review alongside related definitions.':'No exact equivalent identified in the initial 44-category and Legendary review; further cross-registry review required.'}));
}

 // Candidate ownership is separate from published ownership. One category per
 // manager, even when multiple performances tie for the same record.
export function buildRecoveredOwnership(categories,registry=reviewRecoveredRegistry(categories)){
 const definitions=new Map(registry.map(r=>[r.id,r]));
 const managers=new Map();
 for(const category of categories){
  const def=definitions.get(category.id);assert(def,category.id);
  if(def.disposition==='alias-existing-definition')continue;
  const best=new Map();
  for(const row of category.rankings){
   const manager=row.manager==='Tom'?'Thommy':row.manager;
   assert(typeof manager==='string'&&manager.length,category.id);
   if(!best.has(manager))best.set(manager,row);
   else assert(best.get(manager).rank<=row.rank,category.id);
  }
  for(const [manager,row] of best){
   if(!managers.has(manager))managers.set(manager,[]);
   managers.get(manager).push({categoryId:def.canonicalId,rank:row.rank,value:row.value,unit:category.unit??null,ownsCandidate:row.rank===1,publication:def.publication});
  }
 }
 return [...managers].sort(([a],[b])=>a.localeCompare(b)).map(([manager,records])=>{
  records.sort((a,b)=>a.categoryId.localeCompare(b.categoryId));
  assert.equal(new Set(records.map(r=>r.categoryId)).size,records.length,manager);
  return {manager,status:'candidate-index-not-published',candidateCategoryCount:records.length,candidateOwnedCount:records.filter(r=>r.ownsCandidate).length,records};
 });
}
