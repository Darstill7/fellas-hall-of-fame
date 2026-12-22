// A start is assigned once, using the most recent recorded acquisition by its starter.
export function gmSeason({teams,draft,trades,adds,ledger,schedule,year=2026,weeks=14}){
 const ensure=ok=>{if(!ok)throw Error('GM evidence does not reconcile')};
 ensure(ledger.coverage.year===year&&ledger.coverage.throughWeek===weeks&&ledger.coverage.currentComplete);
 const coverage=adds.coverage.find(x=>x.year===year);
 const pickups=adds.rows.filter(x=>x.year===year);
 ensure(coverage?.throughWeek===weeks&&coverage.count===pickups.length);
 const events=new Map(),people=new Map(),slots=new Map(),seen=new Set(),starts=[];
 const record=(id,owner,source,week,date,trade)=>{
  const key=owner+'/'+id;
  if(!events.has(key))events.set(key,[]);
  events.get(key).push({source,week,date,trade});
 };
 const picks=draft.rows.filter(p=>p.year===year&&p.provider==='sleeper');
 ensure(picks.length===150);
 for(const p of picks){
  people.set(p.playerId,{name:p.receipt.playerName||p.receipt.player,position:p.receipt.position});
  record(p.playerId,p.manager,p.keeper?'Keepers':'Draft',0,'');
 }
 for(const a of pickups)for(const p of a.receipt.players){
  if(!people.has(p.id))people.set(p.id,p);
  record(p.id,a.manager,'Pickups',a.receipt.week,a.receipt.date);
 }
 for(const t of trades.filter(t=>t.year===year))for(const s of t.sides){
  for(const p of s.incoming){
   if(!people.has(p.id))people.set(p.id,p);
   record(p.id,s.manager,'Trades',t.week,t.date,t.id);
  }
  for(const p of s.outgoing)record(p.id,s.manager,'Unassigned',t.week,t.date);
 }
 for(const g of schedule.games.filter(g=>g.year===year&&g.stage==='regular')){
  for(const k of ['home','away']){
   const key=g[k]+'/'+g.week;
   ensure(teams.includes(g[k])&&g.week>=1&&g.week<=weeks&&!slots.has(key)&&Number.isFinite(g[k+'Score']));
   slots.set(key,{owner:g[k],week:g.week,total:Math.round(g[k+'Score']*100),count:0,points:0});
  }
 }
 ensure(slots.size===teams.length*weeks);
 for(const [id,rows] of Object.entries(ledger.starts))for(const [y,week,m,,points] of rows){
  if(y!==year)continue;
  const owner=ledger.managers[m],slot=slots.get(owner+'/'+week),key=id+'/'+week;
  ensure(slot&&!seen.has(key)&&Number.isInteger(points));seen.add(key);
  slot.count++;slot.points+=points;
  const routes=(events.get(owner+'/'+id)||[]).filter(e=>e.week<=week).sort((a,b)=>b.week-a.week||b.date.localeCompare(a.date));
  const last=routes[0],ambiguous=last&&routes.some(e=>e.week===last.week&&e.date===last.date&&e.source!==last.source);
  const person=people.get(id);
  const source=!last||ambiguous?'Unassigned':last.source;
  starts.push({owner,week,id,points,source,trade:source==='Trades'?last.trade:null,name:person?.name||id,position:person?.position,count:1});
 }
 for(const s of slots.values()){
  ensure(s.count<=9);
  if(s.count===9)ensure(s.points===s.total);
  else starts.push({owner:s.owner,week:s.week,source:'Unassigned',points:s.total-s.points,count:9-s.count,name:'Week '+s.week+' · lineup balance'});
 }
 const pool=new Map();
 for(const s of starts)for(const key of ['all',s.position,s.position+'/'+s.source]){
  const group=pool.get(key)||{count:0,points:0};
  group.count+=s.count;group.points+=s.points;pool.set(key,group);
 }
 const output=teams.map(owner=>{
  const groups=['Draft','Keepers','Trades','Pickups','Unassigned'].map(source=>{
   const rows=starts.filter(s=>s.owner===owner&&s.source===source);
   let points=0,expected=0,count=0;
   for(const s of rows){
    const peers=pool.get(s.position+'/'+source);
    const baseline=!s.position?pool.get('all'):peers.count>=20?peers:pool.get(s.position);
    points+=s.points;count+=s.count;expected+=s.count*baseline.points/baseline.count;
   }
   return {source,rows,count,points,delta:(points-expected)/100};
  });
  return {owner,groups,total:groups.reduce((n,g)=>n+g.points,0)/100,delta:groups.reduce((n,g)=>n+g.delta,0)};
 }).sort((a,b)=>b.delta-a.delta);
 for(const team of output)for(const group of team.groups){
  if(!group.count||group.source==='Unassigned')continue;
  const peers=output.flatMap(r=>r.groups).filter(g=>g.source===group.source&&g.count);
  const score=g=>Math.round(g.delta*100);
  group.rank=1+peers.filter(g=>score(g)>score(group)).length;
  group.tied=peers.some(g=>g!==group&&score(g)===score(group));
 }
 const mean=output.reduce((n,r)=>n+r.delta,0)/output.length;
 const sd=Math.sqrt(output.reduce((n,r)=>n+(r.delta-mean)**2,0)/output.length);
 return output.map(r=>{
  const z=sd?(r.delta-mean)/sd:0;
  return {...r,rank:output.findIndex(t=>t.delta===r.delta)+1,grade:z>=1?'A':z>=0.35?'B':z>=-0.35?'C':z>=-1?'D':'F'};
 });
}
