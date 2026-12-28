import {draftLossLimit} from './draft-loss-limit.mjs';
import {supplementalAdds} from './gm-supplement.mjs';

const sum=(rows,value)=>rows.reduce((s,r)=>s+value(r),0);
const check=(ok,message)=>{if(!ok) throw Error('GM preview: '+message)};
const round=x=>Math.round(x*100)/100;
const scale=z=>Math.min(100,Math.max(0,80+10*z));
const byThreshold=['A+','A','A−','B+','B','B−','C+','C','C−','D+','D','D−','F'];
function grade(score){
 check(Number.isFinite(score),'invalid category score');
 const i=[97,93,90,87,83,80,77,73,70,67,63,60,0].findIndex(n=>Math.round(score)>=n);
 return {score:round(score),letter:byThreshold[i]};
}

// Compare only players at the same position in the same scoring week.
function benchmark(points,position){
 points.sort((a,b)=>a-b);
 if(position==='DEF'){
  // V1 averages the fifth and sixth scores even in a nine-defense week.
  const middle=Math.ceil(points.length/2);
  return (points[middle-1]+(points[middle]??points[middle-1]))/2;
 }
 const count=Math.ceil(points.length/3);
 return sum(points.slice(0,count),x=>x)/count;
}

function assemble(year,{draftReceipts,acquisitionReceipts,trades,playerStarts,completeFeed},evidence,through){
 const {firstTuesday:date,teams}=evidence.rules;
 const firstTuesday=Date.parse(date);
 const fromDate=date=>Math.max(1,1+Math.floor((Date.parse(date)-firstTuesday)/604800000));
 const events=new Map(),routes=new Map(),weeks=new Map(),used=new Set();
 function add(source,tx,manager,player,extra={}){
  const id=player.id,key=tx+'/'+id;
  check(id&&manager&&!events.has(key),'duplicate or missing acquisition '+key);
  const [end,sale]=evidence.closed[key]??[through,null];
  check(Number.isInteger(end)&&end>=0&&end<=through,'invalid ownership week');
  const row={source,tx,manager,id,name:player.name,begin:1,end,sale,starts:[],...extra};
  events.set(key,row);
  const route=manager+'/'+id;
  if(!routes.has(route)) routes.set(route,[]);
  routes.get(route).push(row);
  return row;
 }
 const picks=draftReceipts.rows.filter(p=>p.year===year&&p.provider==='sleeper');
 check(picks.length===teams*evidence.rules.rounds&&new Set(picks.map(p=>p.overall)).size===picks.length,'incomplete draft');
 for(const p of picks){
  check(p.round===Math.ceil(p.overall/teams)&&p.overall>=1&&p.overall<=picks.length,'invalid pick');
  const adp=evidence.market[p.playerId];
  check((!p.keeper&&adp===null)||(Number.isFinite(adp)&&adp>0),'missing market record');
  add(p.keeper?'keeper':'draft','draft',p.manager,
   {id:p.playerId,name:p.receipt.playerName||p.receipt.player},
   {pick:p.overall,round:p.round,adp:evidence.market[p.playerId]});
 }
 const adds=acquisitionReceipts.rows.filter(a=>a.year===year);
 if(!completeFeed) for(const a of supplementalAdds) if(a.year===year&&!adds.some(b=>b.receipt.id===a.receipt.id)) adds.push(a);
 for(const a of adds){
  if(evidence.excluded.includes(a.receipt.id)) continue;
  const bid=a.bid??0;
  check(Number.isInteger(bid)&&bid>=0&&a.receipt.players.length===1,'invalid acquisition');
  add('pickup',a.receipt.id,a.manager,a.receipt.players[0],{bid,begin:fromDate(a.receipt.date),acquisitionType:a.receipt.type,acquired:a.receipt.recordedDate??(a.receipt.type?a.receipt.date:null)});
 }
 const deals=trades.filter(t=>t.year===year);
 for(const t of deals) for(const side of t.sides) for(const p of side.incoming){
  const quote=evidence.trades[t.id+'/'+p.id];
  check(quote&&(quote[0]===null||quote[0]>0),'missing trade record '+t.id);
  add('trade',t.id,side.manager,p,{price:quote[0],begin:fromDate(t.date)});
 }
 for(const key of Object.keys(evidence.closed)) check(events.has(key),'unknown ownership record '+key);
 const rows=[...events.values()];
 for(const e of rows.filter(e=>e.sale)){
  const key=e.sale+'/'+e.id;
  check(events.has(key)&&!used.has(key)&&events.get(key).manager!==e.manager,'invalid sale '+key);
  used.add(key);
  [e.exitPrice,e.exitAdp]=evidence.trades[key];
 }
 check(used.size===rows.filter(e=>e.source==='trade').length,'unmatched trade');
 // The first ownership interval ending on or after the start owns it.
 // A later reacquisition never receives starts from the original stint.
 for(const route of routes.values()) route.sort((a,b)=>a.end-b.end||
  (a.tx==='draft'?-1:b.tx==='draft'?1:a.tx.localeCompare(b.tx)));
 const seen=new Set();
 for(const [id,log] of Object.entries(playerStarts.starts)) for(const [y,w,m,,cents] of log){
  if(y!==year) continue;
  const position=evidence.positions[id],manager=playerStarts.managers[m];
  const e=routes.get(manager+'/'+id)?.find(r=>r.begin<=w&&r.end>=w);
  check(e&&position&&!seen.has(id+'/'+w)&&Number.isInteger(cents)&&w>=1&&w<=through,'unassigned or repeated start '+[year,id,w]);
  seen.add(id+'/'+w);
  const key=w+'/'+position;
  if(!weeks.has(key)) weeks.set(key,[]);
  weeks.get(key).push(cents/100);
  e.starts.push({week:w,points:cents/100});
 }
 const baselines=new Map([...weeks].map(([key,values])=>[key,benchmark(values,key.split('/')[1])]));
 for(const e of rows){
  const base=w=>baselines.get(w+'/'+evidence.positions[e.id]);
  e.lineup=sum(e.starts,s=>s.points-base(s.week));
  if(e.source==='keeper'){
   const games=evidence.keeperGames[e.id];
   check(games?.length===e.end&&games.every(Number.isFinite),'missing keeper performance '+e.id);
   e.performance=games.reduce((v,p,i)=>v+(p?p-base(i+1):0),0);
  }
 }
 return {rows,deals,picks,starts:seen.size};
}

function market(slot,cost,teams){
 if(slot>cost.length*teams) return 0;
 const x=Math.max(0,(slot-(teams+1)/2)/teams),i=Math.floor(x);
 return i>=cost.length-1?cost.at(-1):cost[i]+(cost[i+1]-cost[i])*(x-i);
}

function pickValue(e,keepers,evidence,cost){
 const {teams,weeks}=evidence.rules;
 const keeper=e.source==='keeper',capital=cost[e.round-1],w=e.end,share=w/weeks;
 const confidence=[0,.4,.6,.75,.85,.95,.95][w]??1;
 const marketWeight=keeper ? .35 : .10;
 const price=e.adp&&evidence.positions[e.id]!=='DEF'?market(e.adp,cost,teams):capital;
 const remaining=e.sale?(e.exitAdp?market(e.exitAdp,cost,teams)-capital:0)*(keeper?1:.5):
  evidence.closed['draft/'+e.id]?-capital:0;
 e.target=capital*share;
 e.capital=capital;
 e.marketValue=marketWeight*(price-capital);
 e.ownedValue=(1-marketWeight)*confidence*(e.lineup-capital*share);
 e.exitValue=(1-marketWeight)*(1-share)*remaining;
 let value=e.marketValue+e.ownedValue+e.exitValue;
 if(!w&&e.sale&&!e.exitAdp) value=0;
 if(keeper){
  const others=keepers.filter(p=>p!==e);
  let slot=e.adp-others.filter(p=>p.adp<e.adp).length;
  for(const pick of others.map(p=>p.pick).sort((a,b)=>a-b)) if(pick<=slot) slot++;
  e.adjustedAdp=slot;
  e.slotFee=Math.min(10,Math.max(0,(slot-e.pick-teams)*.5));
  return value+.4*(e.performance-e.lineup)-e.slotFee;
 }
 if(e.round>=11)value=Math.max(value,0-draftLossLimit(e.round,e.starts.length,e.sale));
 if(e.round>=13&&!e.starts.length&&!e.sale) value=0;
 const injury=evidence.injuries[e.id];
 e.relief=injury&&injury<=w&&value<0?-.10*value:0;
 return value+e.relief;
}

function tradeReceipts(deals,rows){
 const receipts=[];
 for(const deal of deals){
  const moved=rows.filter(e=>e.tx===deal.id);
  const priced=moved.every(e=>e.price>0);
  for(const side of deal.sides){
   const incoming=moved.filter(e=>e.manager===side.manager);
   const outgoing=moved.filter(e=>side.outgoing.some(p=>p.id===e.id));
   check(outgoing.length===side.outgoing.length&&outgoing.every(o=>
    rows.some(e=>e.manager===side.manager&&e.sale===deal.id&&e.id===o.id)),'invalid trade side');
   const x=sum(incoming,e=>e.lineup),y=sum(outgoing,e=>e.lineup);
   const a=sum(incoming,e=>e.price),b=sum(outgoing,e=>e.price);
   receipts.push({manager:side.manager,id:deal.id,production:(x-y)/(Math.abs(x)+Math.abs(y)+20),
    market:priced?(a-b)/(a+b):null});
  }
 }
 return receipts;
}

function report(manager,rows,receipts,reference,elapsed,matrix){
 const own=rows.filter(e=>e.manager===manager),sides=receipts.filter(t=>t.manager===manager);
 const priced=sides.filter(t=>t.market!==null);
 const resales=own.filter(e=>e.source==='trade'&&e.exitPrice&&e.price);
 const resale=sum(resales,e=>(e.exitPrice-e.price)/(e.exitPrice+e.price));
 const evaluated=sides.filter(s=>Number.isFinite(s.matrixScore));
 const trading=matrix?(evaluated.length?sum(evaluated,t=>t.matrixScore)/evaluated.length:null):sides.length?scale(.7*sum(sides,t=>t.production)/(sides.length+2)/.2+
  .3*(sum(priced,t=>t.market)+resale)/(priced.length+2)/.15):null;
 function category(source,{mean,sd}){
  return scale((sum(own.filter(e=>e.source===source),e=>e.value)-elapsed*mean)/sd);
 }
 const draft=category('draft',reference.D),keeper=own.some(e=>e.source==='keeper')?category('keeper',reference.K):null;
 const pickup=category('pickup',reference.P);
 return {manager,...(matrix?{matrixCount:evaluated.length}:{}),draft:grade(draft),keeper:keeper===null?null:grade(keeper),pickup:grade(pickup),
  trade:trading===null?null:grade(trading),pricedTrades:priced.length,trades:sides.length,
  overall:grade((2*draft+(keeper??0)+pickup+(trading??0))/(3+Number(keeper!==null)+Number(trading!==null)))};
}

// Callers must supply an as-of ledger. No future starts or undated acquisitions.
export function gradeSeason(inputs,year,through){
 const model=inputs.gmEvidenceV1;
 const evidence=model.seasons[year];
 const {weeks,teams,rounds,keepersPerTeam,firstTuesday}=evidence.rules;
 check(Number.isInteger(weeks)&&weeks>0&&Number.isInteger(through)&&through>=1&&through<=weeks,'invalid cutoff');
 check(Number.isFinite(Date.parse(firstTuesday))&&new Date(firstTuesday).getUTCDay()===2,'invalid calendar');
 check(model.roundCost.length>=rounds&&model.roundCost.every(x=>Number.isFinite(x)&&x>0),'invalid cost curve');
 check(model.schema==='fellas-gm-evidence-v1','unknown evidence');

  const {rows,deals,picks,starts}=assemble(year,inputs,evidence,through);
  const keepers=rows.filter(e=>e.source==='keeper');
  const managers=[...new Set(picks.map(p=>p.manager))];
  const pickups=rows.filter(e=>e.source==='pickup');
  check(managers.length===teams&&managers.every(m=>keepers.filter(k=>k.manager===m).length===keepersPerTeam),'keeper coverage');
  check(rows.every(e=>managers.includes(e.manager)),'unknown manager');
  check(starts===evidence.expected.starts&&pickups.length===evidence.expected.pickups&&
   deals.length===evidence.expected.trades,'incomplete regular season');
  for(const e of rows){
   if(e.source==='pickup') e.value=e.lineup-.25*3725.94/3441*e.bid;
   if(e.pick) e.value=pickValue(e,keepers,evidence,model.roundCost.slice(0,rounds));
  }
  // Sum only starter points earned by the ownership cutoff. Ties share rank.
  for(const e of rows.filter(x=>x.pick)){
   const pos=evidence.positions[e.id];
   if(!pos)continue;
   e.position=pos;
   e.draftRank=1+picks.filter(p=>p.overall<e.pick&&evidence.positions[p.playerId]===pos).length;
   if(!e.starts.length)continue;
   const scores=new Map();
   for(const row of rows)if(evidence.positions[row.id]===pos)
    for(const start of row.starts)if(start.week<=e.end)
     scores.set(row.id,(scores.get(row.id)??0)+Math.round(start.points*100));
   e.starterRank=1+[...scores.values()].filter(v=>v>scores.get(e.id)).length;
  }
  const sides=tradeReceipts(deals,rows);
  // Only a completed season can use season-end Matrix evidence.
  const matrix=through===weeks&&inputs.tradeGrades;
  if(matrix){
   const records=matrix.rows.filter(r=>r.year===year);
   check(records.length===sides.length,'Trade Matrix coverage mismatch');
   for(const side of sides){
    const matches=records.filter(r=>r.manager===side.manager&&r.id===side.id);
    check(matches.length===1&&matches[0].throughWeek===through,'Trade Matrix side or cutoff mismatch');
    side.matrixScore=matches[0].candidate?.score??null;
   }
  }
  const reports=managers.map(m=>report(m,rows,sides,model.reference,through/weeks,matrix))
   .sort((a,b)=>b.overall.score-a.overall.score);
  const unpriced=[...new Set(sides.filter(s=>s.market===null).map(s=>s.id))];
  return {year,weeks,through,reports,receipts:rows,tradeSides:sides,coverage:{starts,pickups:pickups.length,
   trades:deals.length,unpriced,missingAdp:rows.filter(e=>e.pick&&!e.adp).map(e=>e.id),
   injuryCases:Object.keys(evidence.injuries).length}};
}

export function buildGMGrades(inputs){
 const configs=inputs.gmEvidenceV1.seasons;
 const seasons=Object.keys(configs).map(Number).sort((a,b)=>a-b)
  .filter(year=>configs[year].expected)
  .map(year=>gradeSeason(inputs,year,configs[year].rules.weeks));
 const archive=inputs.gmHistoryV1;
 if(archive){
  check(archive.schema==='fellas-gm-history-v1'&&archive.seasons.length===5,'invalid historical archive');
  for(const [index,{year,picks,adds,trades,evidence}] of archive.seasons.entries()){
   check(year===2020+index&&!configs[year]&&evidence.rules.keepersPerTeam===0,'invalid pre-keeper year');
   seasons.push(gradeSeason({
    draftReceipts:{rows:picks},acquisitionReceipts:{rows:adds.map(a=>{
     // Retain the engine's ownership dates. Use the original transaction for display.
     const archived=inputs.acquisitionReceipts.rows.find(b=>b.year===year&&b.manager===a.manager&&b.receipt.id===a.receipt.id&&b.receipt.players.some(p=>p.id===a.receipt.players[0].id));
     return archived?{...a,receipt:{...a.receipt,type:archived.receipt.type,recordedDate:archived.receipt.date}}:a;
    })},trades,completeFeed:true,
    playerStarts:inputs.playerStarts,tradeGrades:inputs.tradeGrades,gmEvidenceV1:{...inputs.gmEvidenceV1,seasons:{[year]:evidence}}
   },year,evidence.rules.weeks));
  }
  seasons.sort((a,b)=>a.year-b.year);
 }
 return {schema:'fellas-gm-grades-v1',status:'preview',seasons};
}
