// First reconciled ownership scope: expanded archive + certified matchup definitions.
// Other collections remain excluded until their semantic mappings are reviewed.
export function buildCombinedOwnership(archive,certified,names=[]){
 if(archive?.categoryCount!==44||archive.categories?.length!==44||certified?.categoryCount!==70||certified.categories?.length!==70)throw Error('Incomplete ownership collections');
 const normalize=n=>n==='Tom'?'Thommy':n;
 const seen=new Set(),owners=new Map(names.map(n=>[normalize(n),[]]));
 const categories=[...archive.categories.map(c=>({id:c.key,title:c.label,source:'archive',holders:c.leaders.filter(r=>r.rank===1).map(r=>r.manager)})),...certified.categories.map(c=>({id:c.id,title:c.title,source:'recovered',holders:c.holders}))];
 for(const c of categories){
  if(!c.id||seen.has(c.id)||!c.holders.length||c.holders.some(n=>typeof n!=='string'||!n.trim()))throw Error('Unreconciled ownership definition: '+c.id);
  seen.add(c.id);c.holders=[...new Set(c.holders.map(normalize))].sort();
  for(const name of c.holders){
   if(!owners.has(name))owners.set(name,[]);
   owners.get(name).push({id:c.id,title:c.title,source:c.source,shared:c.holders.length>1});
  }
 }
 const rows=[...owners].map(([manager,records])=>({manager,total:records.length,archive:records.filter(r=>r.source==='archive').length,recovered:records.filter(r=>r.source==='recovered').length,sole:records.filter(r=>!r.shared).length,shared:records.filter(r=>r.shared).length,records})).sort((a,b)=>b.total-a.total||a.manager.localeCompare(b.manager));
 let rank=0,prev;
 for(const [i,r] of rows.entries()){if(i===0||r.total!==prev)rank=i+1;r.rank=rank;prev=r.total}
 return {scope:'expanded-and-certified-matchup-only',categoryCount:categories.length,coverage:certified.coverage,categories,rows};
}

// Explicit Legendary dispositions. Historical coverage is retained in the
// source collection; a shorter snapshot of the same metric is not a new record.
export const legendaryOwnershipReview=Object.freeze({
 'worst-championship-start':'distinct',
 'deepest-champion-hole':'distinct',
 'lowest-champion-seed':'distinct',
 'champion-most-losses':'distinct',
 'champion-loss-streak':'distinct',
 'finalist-opening-losses':'distinct',
 'worst-finalist-record':'distinct',
 'worst-playoff-record':'distinct',
 'undefeated-six-week-champs':'achievement-review',
 'highest-score-in-loss':'alias:highest-score-loss',
 'best-record-no-title':'distinct',
 'deepest-playoff-qualifier-hole':'distinct',
 'biggest-final-seed-upset':'distinct',
 'lowest-seed-runner-up':'distinct',
 'closest-opening-playoff-loss':'distinct',
 'closest-semifinal-loss':'distinct',
 'closest-championship-final':'distinct',
 'largest-championship-margin':'distinct',
 'most-title-game-losses-without-ring':'membership-scope-review'
});
export function reviewLegendaryOwnership(legendary,combined){
 if(legendary?.categories?.length!==Object.keys(legendaryOwnershipReview).length)throw Error('Legendary inventory mismatch');
 const ids=new Set(),existing=new Set(combined.categories.map(c=>c.id));
 return legendary.categories.map(c=>{
  const disposition=legendaryOwnershipReview[c.id];
  if(!disposition||ids.has(c.id)||!Array.isArray(c.holder)||!c.holder.length||!c.rule)throw Error('Unreviewed Legendary definition '+c.id);
  ids.add(c.id);
  const canonicalId=disposition.startsWith('alias:')?disposition.slice(6):c.id;
  if(disposition.startsWith('alias:')?!existing.has(canonicalId):existing.has(canonicalId))throw Error('Legendary canonical ID mismatch '+c.id);
  return {id:c.id,canonicalId,title:c.label,rule:c.rule,disposition,holders:[...new Set(c.holder.map(r=>r.manager==='Tom'?'Thommy':r.manager))].sort()};
 });
}
