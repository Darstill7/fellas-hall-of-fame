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
