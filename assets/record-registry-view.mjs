// Browser-facing record adapter: rendering and selection only, never recompute standings.
const canonical=name=>name==='Tom'?'Thommy':name;
const kinds=['positive','shame','neutral'];
export function createRecordRegistryView(registry,{allowPreview=false}={}){
 if(registry?.schema!=='fellas-central-record-registry-v1'||!(registry.status==='published'||(allowPreview&&registry.status==='preview-not-published')))throw Error('Record registry is not approved for this view');
 if(!Array.isArray(registry.categories)||registry.categoryCount!==registry.categories.length||!registry.ownership||typeof registry.asOf!=='string')throw Error('Invalid record registry');
 const byId=new Map();
 for(const c of registry.categories){
  if(!c.id||byId.has(c.id)||!kinds.includes(c.classification)||!Array.isArray(c.holders)||!Array.isArray(c.leaders))throw Error('Invalid category '+c.id);
  if(new Set(c.holders).size!==c.holders.length||c.holders.some(n=>!Object.hasOwn(registry.ownership,n)||!c.leaders.some(r=>r.rank===1&&r.owners.includes(n))))throw Error('Invalid holders '+c.id);
  byId.set(c.id,c);
 }
 for(const [name,o] of Object.entries(registry.ownership)){
  const ids=kinds.flatMap(k=>{if(!Array.isArray(o[k]))throw Error('Invalid ownership group '+name);return o[k]});
  if(o.total!==ids.length||new Set(ids).size!==ids.length||ids.some(id=>!byId.has(id)))throw Error('Invalid ownership '+name);
  for(const c of registry.categories)if(o[c.classification].includes(c.id)!==c.holders.includes(name))throw Error('Ownership mismatch '+name+' '+c.id);
 }
 const owned=name=>{
  const o=registry.ownership[canonical(name)];if(!o)return [];
  return kinds.flatMap(kind=>o[kind].map(id=>{
   const c=byId.get(id),rows=c.leaders.filter(r=>r.rank===1&&r.owners.includes(canonical(name))),r=rows[0];
   const e=Array.isArray(r.evidence)?r.evidence[0]:r.evidence;
   const year=r.year??e?.year,week=r.week??e?.week;
   const context=[year?'Season '+year:'',week?'Week '+week:'',r.opponent||e?.opponent?'vs '+(r.opponent||e.opponent):''].filter(Boolean).join(' · ');
   return {id,label:c.label,classification:kind,family:c.family,value:r.value,unit:c.unit,shared:c.holders.length>1,
    context:context||'Verified historical results',scope:c.qualifier||'Central registry through '+registry.asOf,holders:c.holders,receipt:r};
  }));
 };
 const compare=(a,b)=>{
  const left=owned(a),right=owned(b),la=new Set(left.map(r=>r.id)),rb=new Set(right.map(r=>r.id));
  return {leftOnly:left.filter(r=>!rb.has(r.id)),rightOnly:right.filter(r=>!la.has(r.id)),shared:left.filter(r=>rb.has(r.id)),leftTotal:left.length,rightTotal:right.length};
 };
 const leaderboard=()=>Object.entries(registry.ownership).map(([manager,o])=>({manager,total:o.total,positive:o.positive.length,shame:o.shame.length,neutral:o.neutral.length})).sort((a,b)=>b.total-a.total||a.manager.localeCompare(b.manager));
 return {categoryCount:registry.categoryCount,asOf:registry.asOf,category:id=>byId.get(id)??null,owned,compare,leaderboard};
}
