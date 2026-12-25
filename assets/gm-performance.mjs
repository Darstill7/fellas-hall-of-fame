import {draftLossLimit} from './draft-loss-limit.mjs';
import {supplementalAdds} from './gm-supplement.mjs';
// A start is assigned once, using the most recent recorded acquisition by its starter.
function prepare({teams,draft,trades,adds,ledger,schedule,year=2026,weeks=year<=2021?13:14}){
 const ensure=ok=>{if(!ok)throw Error('GM evidence does not reconcile')};
 ensure(year<2026?ledger.coverage.years.includes(year):ledger.coverage.year===year&&ledger.coverage.throughWeek===weeks&&ledger.coverage.currentComplete);
 const coverage=adds.coverage.find(x=>x.year===year);
 const pickups=adds.rows.filter(x=>x.year===year);
 ensure(coverage?.throughWeek>=weeks&&coverage.count===pickups.length);
 for(const row of supplementalAdds)if(row.year===year&&row.receipt.week<=weeks&&!pickups.some(r=>r.receipt.id===row.receipt.id))pickups.push(row);
 const events=new Map(),people=new Map(),slots=new Map(),seen=new Set(),starts=[];
 const record=(id,owner,source,week,date,trade,tx=trade)=>{
  const key=owner+'/'+id;
  if(!events.has(key))events.set(key,[]);
  events.get(key).push({source,week,date,trade,order:date+String(tx||"").padStart(20,"0")});
 };
 const picks=draft.rows.filter(p=>p.year===year&&p.provider==='sleeper');
 ensure(picks.length===150&&new Set(picks.map(p=>p.overall)).size===150);
 for(const p of picks){
  if(!p.playerId)continue;
  people.set(p.playerId,{name:p.receipt.playerName||p.receipt.player,position:p.receipt.position});
  record(p.playerId,p.manager,p.keeper?'Keepers':'Draft',0,'');
 }
 for(const a of pickups)for(const p of a.receipt.players){
  if(!people.has(p.id))people.set(p.id,p);
  record(p.id,a.manager,'Pickups',a.receipt.week,a.receipt.date,null,a.receipt.id);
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
  const routes=(events.get(owner+'/'+id)||[]).filter(e=>e.week<week||(e.week===week&&e.source!=='Unassigned')).sort((a,b)=>b.week-a.week||b.order.localeCompare(a.order));
  const last=routes[0],ambiguous=last&&routes.some(e=>e.week===last.week&&e.order===last.order&&e.source!==last.source);
  const person=people.get(id);
  const source=!last||ambiguous?'Unassigned':last.source;
  starts.push({owner,week,id,points,source,trade:source==='Trades'?last.trade:null,name:person?.name||id,position:person?.position,count:1});
 }
 for(const s of slots.values()){
  ensure(s.count<=9);
  if(s.count===9)ensure(s.points===s.total);
  else if(s.total!==s.points)starts.push({owner:s.owner,week:s.week,source:'Unassigned',points:s.total-s.points,count:9-s.count,name:'Week '+s.week+' · lineup balance'});
 }
 // Trace each start back to its acquisition. Every trade credit has an
 // equal debit, including intermediate owners when a player moves twice.
 const decisions=[];
 const add=d=>{decisions.push({...d,earned:0,sent:0,used:0});return decisions.at(-1)};
 for(const p of picks)add({source:p.keeper?'Keepers':'Draft',owner:p.manager,id:p.playerId,
  name:p.receipt.playerName||p.receipt.player,position:p.receipt.position,round:p.round,overall:p.overall,
  unresolved:!p.playerId&&p.reg_starts>0});
 for(const a of pickups)if(a.receipt.week<=weeks)for(const p of a.receipt.players)
  add({source:'Pickups',owner:a.manager,id:p.id,name:p.name,position:p.position,week:a.receipt.week,
   date:a.receipt.date,bid:a.bid??0,remaining:weeks-a.receipt.week+1});
 const deals=trades.filter(t=>t.year===year&&t.week<=weeks);
 const sold=new Set(deals.flatMap(t=>t.sides.flatMap(side=>side.outgoing.map(p=>side.manager+'/'+p.id))));
 for(const d of decisions)if(d.source==='Draft')d.sold=sold.has(d.owner+'/'+d.id);
 for(const t of deals)for(const side of t.sides)if(side.incoming.length||side.outgoing.length)
  add({source:'Trades',owner:side.manager,trade:t.id,week:t.week,name:'With '+t.sides.filter(b=>b!==side).map(b=>b.manager).join(' & ')});
 for(const s of starts){
  if(s.source==='Unassigned')continue;
  let owner=s.owner,week=s.week,cutoff=null;
  const visited=new Set();
  while(true){
   const path=(events.get(owner+'/'+s.id)||[]).filter(e=>e.week<=week&&(!cutoff||e.order<cutoff)&&e.source!=='Unassigned')
    .sort((a,b)=>b.week-a.week||b.order.localeCompare(a.order));
   const last=path[0];
   if(!last)break;
   if(last.source!=='Trades'){
    const item=decisions.find(d=>d.owner===owner&&d.source===last.source&&d.id===s.id&&(!d.date||d.date===last.date));
    if(item){
     item.earned+=s.points;item.used++;
     if(!visited.size)item.direct=(item.direct||0)+s.points;
    }
    break;
   }
   const t=deals.find(d=>d.id===last.trade);
   if(!t||visited.has(t.id))break;
   visited.add(t.id);
   const sender=t.sides.find(v=>v.outgoing.some(a=>a.id===s.id))?.manager;
   const received=decisions.find(d=>d.trade===t.id&&d.owner===owner);
   const given=decisions.find(d=>d.trade===t.id&&d.owner===sender);
   ensure(received&&given);
   received.earned+=s.points;received.used++;given.sent+=s.points;
   if(visited.size===1)received.direct=(received.direct||0)+s.points;
   const side=t.sides.find(v=>v.manager===sender);
   if(side){
    given.incoming=side.incoming.map(v=>v.name);
    given.outgoing=side.outgoing.map(v=>v.name);
   }
   owner=sender;week=t.week;cutoff=last.order;
  }
 }
 ensure(decisions.filter(d=>d.source!=='Trades').reduce((n,d)=>n+d.earned,0)===starts.filter(s=>s.source!=='Unassigned').reduce((n,s)=>n+s.points,0));
 return {year,weeks,teams,starts,decisions};
}

const avg=rows=>rows.reduce((n,x)=>n+x,0)/rows.length;
// Pool neighboring rounds that invert in a small sample. Shrink each
// position toward its round with ten picks of prior weight.
export function costCurve(samples,position,weeks){
 const blocks=[],curve=[];
 for(let round=1;round<=15;round++){
  const picks=samples.filter(p=>p.round===round);
  const peers=picks.filter(p=>p.position===position);
  const mean=avg(picks.map(p=>p.rate))*weeks;
  const expected=(10*mean+peers.reduce((n,p)=>n+p.rate*weeks,0))/(10+peers.length);
  curve.push({mean,count:picks.length});
  blocks.push({sum:expected*picks.length,size:picks.length,length:1});
  while(blocks.length>1){
   const b=blocks.at(-1),a=blocks.at(-2);
   if(a.sum/a.size>=b.sum/b.size)break;
   a.sum+=b.sum;a.size+=b.size;a.length+=b.length;blocks.pop();
  }
 }
 let i=0;
 for(const b of blocks)for(let j=0;j<b.length;j++)curve[i++].cost=b.sum/b.size;
 return curve;
}

function gradeSeason({year,weeks,teams,starts,decisions},archive){
 const sample=archive.filter(a=>a.year!==year&&a.year<=2025).flatMap(a=>a.decisions
  .filter(d=>d.source==='Draft'&&!d.unresolved).map(d=>({...d,rate:d.earned/100/a.weeks})));
 const curves=new Map();
 const adds=decisions.filter(d=>d.source==='Pickups');
 for(const d of decisions){
  if(d.round){
   if(!curves.has(d.position))curves.set(d.position,costCurve(sample,d.position,weeks));
   d.curve=curves.get(d.position);
   d.cost=d.curve[d.round-1].cost;
  }else if(d.source==='Pickups'){
   const peers=adds.filter(a=>a.position===d.position);
   const rate=rows=>rows.reduce((n,a)=>n+a.earned/100,0)/rows.reduce((n,a)=>n+a.remaining,0);
   const tier=peers.filter(a=>(a.bid>0)===(d.bid>0));
   d.cost=d.remaining*rate(tier.length>=10?tier:peers);
  }else d.cost=d.sent/100;
  const raw=(d.round?Math.max(0,d.earned):d.earned)/100-d.cost;
  if(d.round)d.maxLoss=d.source==='Draft'?Math.min(d.cost,draftLossLimit(d.round,d.used,d.sold)):d.cost;
  d.delta=d.unresolved?0:d.round?Math.max(raw,0-d.maxLoss):raw;
 }
 const output=teams.map(owner=>{
  const groups=['Draft','Keepers','Trades','Pickups','Unassigned'].map(source=>{
   const rows=starts.filter(s=>s.owner===owner&&s.source===source);
   const items=decisions.filter(d=>d.owner===owner&&d.source===source);
   const points=rows.reduce((n,r)=>n+r.points,0),count=rows.reduce((n,r)=>n+r.count,0);
   const delta=items.reduce((n,d)=>n+d.delta,0);
   return {source,rows,items,count,points,delta};
  });
  const draftNet=groups.filter(g=>g.source==='Draft'||g.source==='Keepers').reduce((n,g)=>n+g.delta,0);
  return {owner,groups,draftNet,total:groups.reduce((n,g)=>n+g.points,0)/100,delta:groups.reduce((n,g)=>n+g.delta,0)};
 }).sort((a,b)=>b.delta-a.delta);
 for(const team of output)for(const group of team.groups){
  if(!group.items.length||group.source==='Unassigned')continue;
  const peers=output.flatMap(r=>r.groups).filter(g=>g.source===group.source&&g.items.length);
  const score=g=>Math.round(g.delta*100);
  group.rank=1+peers.filter(g=>score(g)>score(group)).length;
  group.tied=peers.some(g=>g!==group&&score(g)===score(group));
 }
 const center=avg(output.map(r=>r.draftNet));
 const spread=Math.sqrt(avg(output.map(r=>(r.draftNet-center)**2)));
 for(const r of output){
  const z=spread?(r.draftNet-center)/spread:0;
  r.draftGrade=z>=1?'A':z>=0.35?'B':z>=-0.35?'C':z>=-1?'D':'F';
  r.draftRank=1+output.filter(o=>Math.round(o.draftNet*100)>Math.round(r.draftNet*100)).length;
 }
 const mean=output.reduce((n,r)=>n+r.delta,0)/output.length;
 const sd=Math.sqrt(output.reduce((n,r)=>n+(r.delta-mean)**2,0)/output.length);
 return output.map(r=>{
  const z=sd?(r.delta-mean)/sd:0;
  return {...r,rank:output.findIndex(t=>t.delta===r.delta)+1,grade:z>=1?'A':z>=0.35?'B':z>=-0.35?'C':z>=-1?'D':'F'};
 });
}

function archivedPicks(year,board,players,ledger){
 const aliases=new Map([['Washington Football Team','Washington Commanders'],['Will Fuller V','William Fuller'],['Robby Anderson','Robbie Chosen']]);
 const normalize=s=>(aliases.get(s)||s).toLowerCase().replace(/\s+(jr\.?|sr\.?|iii|ii|iv|v)$/,'').replace(/[^a-z0-9]/g,'');
 const index=new Map();
 for(const p of players){
  if(!ledger.starts[p.playerId]?.some(r=>r[0]===year))continue;
  const key=p.position+'/'+normalize(p.name);
  index.set(key,index.has(key)?null:String(p.playerId));
 }
 return board.filter(p=>p.year===year).map(p=>{
  const manager=p.manager==='Tom'?'Thommy':p.manager==='EvansBrandon'?'Evans':p.manager;
  let playerId=index.get(p.position+'/'+normalize(p.player));
  if(!playerId&&p.reg_starts){
   const matches=players.filter(x=>normalize(x.name)===normalize(p.player)&&ledger.starts[x.playerId]?.some(r=>r[0]===year&&ledger.managers[r[2]]===manager));
   if(matches.length===1)playerId=matches[0].playerId;
  }
  return {...p,manager,playerId,provider:'sleeper',receipt:p};
 });
}

export function gmHistory(inputs,board,players){
 const seasons=[];
 for(let year=2026;year>=2020;year--){
  const teams=[...new Set(inputs.schedule.games.filter(g=>g.year===year&&g.stage==='regular').flatMap(g=>[g.home,g.away]))];
  const draft=year>=2025?inputs.draft:{rows:archivedPicks(year,board,players,inputs.ledger)};
  if(teams.length!==10||draft.rows.some(p=>p.year===year&&!teams.includes(p.manager)))throw Error('Unknown GM roster '+year);
  seasons.push(prepare({...inputs,year,teams,draft}));
 }
 return seasons.map(s=>({year:s.year,weeks:s.weeks,league:gradeSeason(s,seasons)}));
}

export function gmCareers(seasons,source='Overall'){
 const owners=new Set(seasons.flatMap(s=>s.league.map(r=>r.owner)));
 const board=[];
 for(const owner of owners){
  let weeks=0,points=0,count=0,years=0;
  for(const season of seasons){
   const row=season.league.find(r=>r.owner===owner);
   if(!row)continue;
   const group=row.groups.find(g=>g.source===source);
   if(source!=='Overall'&&!season.league.some(r=>r.groups.some(g=>g.source===source&&g.items.length)))continue;
   weeks+=season.weeks;
   years++;
   points+=group?group.delta:row.delta;
   count+=group?group.items.length:1;
  }
  if(count)board.push({owner,years,rate:points/weeks});
 }
 board.sort((a,b)=>b.rate-a.rate);
 // Apply the season grade bands to career surplus per team game.
 const mean=board.reduce((sum,r)=>sum+r.rate,0)/board.length;
 const sd=Math.sqrt(board.reduce((sum,r)=>sum+(r.rate-mean)**2,0)/board.length);
 const letter=rate=>{
  const z=sd?(rate-mean)/sd:0;
  return z>=1?'A':z>=0.35?'B':z>=-0.35?'C':z>=-1?'D':'F';
 };
 return board.map(r=>({...r,grade:letter(r.rate),rank:1+board.filter(b=>Math.round(b.rate*100)>Math.round(r.rate*100)).length}));
}
