// Unified candidate ownership, intentionally excluding unrecomputed incumbent-only records.
import assert from 'node:assert/strict';
export function buildUnifiedCandidateOwnership(taxonomy,managerCategories,playerCategories){
 const definitions=new Map(taxonomy.definitions.map(d=>[d.id,d]));
 const resolve=id=>taxonomy.aliases[id]??id;
 const records=new Map(),seen=new Set();
 for(const [type,categories] of [['manager',managerCategories],['player',playerCategories]])for(const c of categories){
  const id=resolve(c.id),def=definitions.get(id);assert(def&&def.ownerType===type,id);
  assert(!seen.has(id),'Multiple recovered calculations for canonical definition '+id);seen.add(id);
  assert(c.holders.length&&c.holders.every(h=>h.rank===1),id);
  const owners=new Map();
  for(const h of c.holders){
   const owner=type==='player'?String(h.playerId):h.manager==='Tom'?'Thommy':h.manager;
   assert(owner&&owner!=='undefined',id);
   if(!owners.has(owner))owners.set(owner,[]);
   owners.get(owner).push(h);
  }
  for(const [owner,occurrences] of owners){
   const key=type+':'+owner;
   if(!records.has(key))records.set(key,{ownerType:type,owner,records:[]});
   records.get(key).records.push({id,sourceCategoryId:c.id,family:def.family,value:occurrences[0].value,unit:c.unit,occurrences:occurrences.length,shared:owners.size>1});
  }
 }
 const portfolios=[...records.values()].map(o=>{
  assert.equal(new Set(o.records.map(r=>r.id)).size,o.records.length,o.owner);
  return {...o,owned:o.records.length,sole:o.records.filter(r=>!r.shared).length,shared:o.records.filter(r=>r.shared).length,records:o.records.sort((a,b)=>a.id.localeCompare(b.id))};
 }).sort((a,b)=>a.ownerType.localeCompare(b.ownerType)||b.owned-a.owned||a.owner.localeCompare(b.owner));
 for(const type of ['manager','player']){let prev,rank;portfolios.filter(p=>p.ownerType===type).forEach((p,i)=>{if(p.owned!==prev)rank=i+1;prev=p.owned;p.rank=rank})}
 return {portfolios,coverage:{calculatedDefinitions:seen.size,incumbentOnlyDefinitions:taxonomy.definitions.filter(d=>!seen.has(d.id)).map(d=>d.id),status:'partial-candidate-ownership-not-published'}};
}
