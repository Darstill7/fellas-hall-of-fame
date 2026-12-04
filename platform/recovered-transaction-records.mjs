// Transaction activity from certified completed inventory and separately scoped observations.
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
export function buildRecoveredTransactionRecords(identity,transactions,coverage,playoffs){
 const finalWeeks=new Map(playoffs.filter(g=>g.round==='final').map(g=>[g.year,Math.max(g.week,...(g.weeksCovered??[]))]));
 const eligible=new Set(coverage.filter(c=>finalWeeks.has(c.year)&&['archived_all_completed','cross_receipt_reviewed_observations'].includes(c.kind)&&Array.isArray(c.weeks)&&c.weeks.length>=finalWeeks.get(c.year)&&c.weeks.every((w,i)=>w.week===i+1&&w.success===true)).map(c=>c.year));
 const windows=new Map(coverage.filter(c=>eligible.has(c.year)).map(c=>[c.year,c.weeks.length]));
 const scope='Observed completed transaction inventories through at least the championship week: '+[...windows].sort((a,b)=>a[0]-b[0]).map(([y,w])=>y+' weeks 1–'+w).join('; ')+'. Unequal observation windows; 2023–2025 cross-receipt reviewed observations, independent provider completeness unverified; excludes cash-only trades; not all-time coverage.';
 const owners=new Map(identity.map(r=>[r.year+':'+r.roster,norm(r.manager)]));
 const seasons=[],weeks=[],categories=[];
 const make=(manager,year,week)=>({manager,year,...(week?{week}:{}),events:0,adds:0,drops:0,freeAgents:0,trades:0,distinctPlayers:new Set(),activeWeeks:new Set(),partners:new Set(),evidence:[]});
 const sm=new Map(),wm=new Map();
 for(const r of identity.filter(r=>eligible.has(r.year))){
  const manager=norm(r.manager),key=r.year+':'+r.roster;
  sm.set(key,make(manager,r.year));for(let week=1;week<=windows.get(r.year);week++)wm.set(key+':'+week,make(manager,r.year,week));
 }
 const seen=new Set();
 for(const t of [...transactions].sort((a,b)=>a.year-b.year||a.week-b.week||a.id.localeCompare(b.id))){
  if(!eligible.has(t.year)||!['waiver','add','free_agent','drop','trade'].includes(t.type))continue;
  const k=t.year+':'+t.id;assert(!seen.has(k),k);seen.add(k);
  const teamIds=[...new Set(t.teamIds.map(String))],trade=t.type==='trade';
  if(!trade)assert.equal(teamIds.length,1,k);
  for(const roster of teamIds){
   const key=t.year+':'+roster,s=sm.get(key),w=wm.get(key+':'+t.week);
   assert(s&&w,k);
   for(const r of [s,w]){
    r.events++;r.activeWeeks.add(t.week);r.evidence.push({id:t.id,year:t.year,week:t.week,type:t.type});
    if(trade){r.trades++;for(const other of teamIds.filter(x=>x!==roster)){const name=owners.get(t.year+':'+other);assert(name,k);r.partners.add(name)}}
    else{const adds=[...new Set(t.adds.map(String))],drops=[...new Set(t.drops.map(String))];r.adds+=adds.length;r.drops+=drops.length;if(['add','free_agent'].includes(t.type))r.freeAgents+=adds.length;for(const id of adds)r.distinctPlayers.add(id)}
   }
  }
 }
 const finalize=r=>({...r,distinctPlayers:r.distinctPlayers.size,activeWeeks:r.activeWeeks.size,partners:r.partners.size,reacquisitions:r.adds-r.distinctPlayers.size});
 seasons.push(...[...sm.values()].map(finalize));weeks.push(...[...wm.values()].map(finalize));
 const add=(id,title,rows,field,direction,unit)=>{
  const rankings=rows.map(r=>({manager:r.manager,...(r.year?{year:r.year}:{}),...(r.week?{week:r.week}:{}),value:r[field],evidence:r.evidence})).sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0));
  let prior,rank;rankings.forEach((r,i)=>{assert(Number.isFinite(r.value),id);if(i===0||r.value!==prior)rank=i+1;prior=r.value;r.rank=rank});
  categories.push({id,title,direction,unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 const metrics=[['events','completed transaction participations','transactions'],['adds','nontrade player additions','players'],['drops','nontrade player drops','players'],['freeAgents','free-agent additions','players'],['trades','trade participations','trades'],['distinctPlayers','distinct nontrade acquisitions','players'],['activeWeeks','active transaction weeks','weeks'],['reacquisitions','repeat nontrade acquisitions','players']];
 for(const [field,title,unit] of metrics)for(const [dir,suffix] of [['high','max'],['low','min']])add('transaction-season-'+field+'-'+suffix,(dir==='high'?'Most':'Fewest')+' '+title+' in a completed season',seasons,field,dir,unit);
 for(const [field,title,unit] of metrics.slice(0,3))add('transaction-week-'+field+'-max','Most '+title+' in one provider week',weeks,field,'high',unit);
 add('transaction-season-partners-max','Most different trading partners in a season',seasons,'partners','high','managers');
 const career=new Map();for(const s of seasons){if(!career.has(s.manager))career.set(s.manager,[]);career.get(s.manager).push(s)}
 for(const [field,title,unit] of metrics.filter(m=>['events','adds','drops','trades'].includes(m[0])))add('transaction-career-'+field+'-max','Most observed career '+title,[...career].map(([manager,a])=>({manager,[field]:a.reduce((n,r)=>n+r[field],0),evidence:a.flatMap(r=>r.evidence)})),field,'high',unit);
 assert.equal(categories.length,24);return categories;
}
