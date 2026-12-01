// Common evidence recount, not a certified grade. Consume normalized central facts only.
import assert from 'node:assert/strict';
export const regularEnd=year=>year<=2021?13:14;
const round=n=>Math.round(n*100)/100;
export function recountTradeEvidence({trades,starts,ownership,coverage,games,transactions,keepers}){
 const cutoff=new Map();
 for(const g of games.filter(g=>g.stage==='regular'))cutoff.set(g.year,Math.max(cutoff.get(g.year)??0,g.week));
 const tx=new Map(transactions.map(t=>[t.year+':'+t.id,t]));
 const spells=new Map(ownership.map(s=>[[s.year,s.tradeId,s.roster,s.playerId].join(':'),s]));
 const byWeek=new Map(),byPlayer=new Map();
 for(const p of starts){
  if(p.week>regularEnd(p.year)||p.playerId==='0')continue;
  const k=[p.year,p.week,p.position].join(':');if(!byWeek.has(k))byWeek.set(k,[]);byWeek.get(k).push(p.points);
  const a=[p.year,p.roster,p.playerId].join(':');if(!byPlayer.has(a))byPlayer.set(a,[]);byPlayer.get(a).push(p);
 }
 const baseline=new Map([...byWeek].filter(([,a])=>a.length>=8).map(([k,a])=>[k,a.sort((a,b)=>a-b)[Math.floor((a.length-1)*.25)]]));
 const rows=[],credited=new Set();
 for(const t of trades){
  const through=Math.min(regularEnd(t.year),cutoff.get(t.year)??0);
  const covered=new Set(coverage.filter(c=>c.year===t.year&&c.teams===10).map(c=>c.week));
  for(const s of t.sides){
   const assets=[],issues=new Set();
   for(const a of s.incoming){
    const spell=spells.get([t.year,t.id,s.rosterId,a.id].join(':'));assert(spell,'Missing ownership '+t.id+'/'+a.id);
    // Provider transaction windows are not kickoff timestamps. Exclude both
    // boundary weeks consistently; report excluded starts explicitly.
    const exit=spell.firstExit;
    const exitWeek=exit?(exit.week??tx.get(t.year+':'+exit.id)?.week??null):null;
    if(exit&&exitWeek===null)issues.add('Unresolved exit week: '+a.id);
    const last=exit?exitWeek===null?null:Math.min(through,exitWeek-1):through;
    const candidates=(byPlayer.get([t.year,s.rosterId,a.id].join(':'))??[]).filter(p=>p.week>=t.providerWeek&&p.week<=through);
    const included=last===null?[]:candidates.filter(p=>p.week>t.providerWeek&&p.week<=last);
    const boundaries=candidates.filter(p=>p.week===t.providerWeek||p.week===exitWeek);
    const exposure=last===null?null:Math.max(0,last-t.providerWeek);
    if(last!==null)for(let w=t.providerWeek+1;w<=last;w++)if(!covered.has(w))issues.add('Missing starter coverage W'+w);
    const observed=included.map(p=>{
     const key=[p.year,p.week,p.roster,p.playerId].join(':');assert(!credited.has(key),'Double credited starter '+key);credited.add(key);
     const ref=baseline.get([p.year,p.week,p.position].join(':'))??null;
     if(ref===null)issues.add('Missing position baseline W'+p.week+' '+p.position);
     return {week:p.week,position:p.position,points:p.points,baseline:ref};
    });
    const retained=t.year>=2025&&t.year<2026&&!exit?keepers.filter(k=>k.year===t.year+1&&k.manager===s.manager&&k.player_id===a.id).map(k=>({playerId:a.id,round:k.round})):[]; 
    assets.push({playerId:a.id,name:a.name,exitWeek,exposure,observed,boundaries:boundaries.map(p=>({week:p.week,points:p.points})),retained});
   }
   const observed=assets.flatMap(a=>a.observed);
   const utility=observed.every(p=>p.baseline!==null)?round(observed.reduce((n,p)=>n+p.points-p.baseline,0)):null;
   const exposure=assets.every(a=>a.exposure!==null)?assets.reduce((n,a)=>n+a.exposure,0):null;
   const cashExchange=t.sides.some(p=>p.incoming.length===0||p.outgoing.length===0);
   const kind=cashExchange?'player-for-FAAB':'player-trade';
   const voidedPicks=t.year===2023?s.picksIn.length+s.picksOut.length:0;
   if(t.year!==2023&&(s.picksIn.length||s.picksOut.length))issues.add('Unadjudicated pick compensation');
   rows.push({year:t.year,id:t.id,manager:s.manager,roster:s.rosterId,kind,throughWeek:through,provisional:t.year===2026,incoming:s.incoming,outgoing:s.outgoing,netFaab:s.faabIn-s.faabOut,voidedPicks,assets,starts:observed.length,points:round(observed.reduce((n,p)=>n+p.points,0)),utility,exposure,boundaryStarts:assets.reduce((n,a)=>n+a.boundaries.length,0),keeperRetention:assets.flatMap(a=>a.retained),issues:[...issues],officialGrade:null});
  }
 }
 return rows;
}
