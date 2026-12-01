// Common evidence recount, not a certified grade. Consume normalized central facts only.
import assert from 'node:assert/strict';
export const regularEnd=year=>year<=2021?13:14;
const round=n=>Math.round(n*100)/100;
export function recountTradeEvidence({trades,starts,ownership,coverage,games,transactions,keepers,timing={}}){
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
 // Calendar-week fallback for archived dated departures with no provider week.
 // This is a conservative Thursday-to-Wednesday convention, not kickoff proof.
 const calendarWeek=(year,date)=>{const opening={2023:'2023-09-07',2024:'2024-09-05',2025:'2025-09-04'}[year];if(!opening||!date)return null;const n=(Date.parse(date.slice(0,10))-Date.parse(opening))/86400000;return Number.isFinite(n)?Math.max(1,Math.floor(n/7)+1):null;};
 const localDate=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));
 const localClock=ms=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;};
 const firstDates={2020:'2020-09-10',2021:'2021-09-09',2022:'2022-09-08',2023:'2023-09-07',2024:'2024-09-05',2025:'2025-09-04',2026:'2026-09-09'};
 const order=(year,week,id,date)=>{if(!date)return 'UNKNOWN';const day=localDate(date);const bounds=timing.historical_kickoff_bounds?.[year]?.[week];if(bounds){const clock=localClock(date);if(clock<bounds.first)return 'BEFORE';if(clock>bounds.last)return 'AFTER';}const first=week===1?firstDates[year]:year===2026?timing.week_first_game_date?.[week]:timing.historical_first_game_dates?.[year]?.[week]??(year===2023&&week===14?'2023-12-07':null);const game=year===2026?timing.individual_game_dates?.find(g=>g.week===week&&g.player_id===id)?.date:timing.historical_player_game_dates?.[year]?.[week]?.[id]??null;if(game&&day!==game)return day<game?'BEFORE':'AFTER';if(first&&day<first)return 'BEFORE';return 'UNKNOWN';};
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
    const exitWeek=exit?(exit.week??tx.get(t.year+':'+exit.id)?.week??calendarWeek(t.year,exit.date)??null):null;
    if(exit&&exitWeek===null)issues.add('Unresolved exit week: '+a.id);
    const last=exit?exitWeek===null?null:Math.min(through,exitWeek-1):through;
    const candidates=(byPlayer.get([t.year,s.rosterId,a.id].join(':'))??[]).filter(p=>p.week>=t.providerWeek&&p.week<=through);
    const incomingOrder=order(t.year,t.providerWeek,a.id,t.completedAt);
    const exitDate=exit?.utc??(exit?.timestamp?new Date(exit.timestamp).toISOString():null);
    const outgoingOrder=exitWeek===null?'UNKNOWN':order(t.year,exitWeek,a.id,exitDate);
    const first=t.providerWeek+(incomingOrder==='BEFORE'?0:1);
    const end=last===null?null:Math.min(through,last+(exit&&outgoingOrder==='AFTER'?1:0));
    const included=end===null?[]:candidates.filter(p=>p.week>=first&&p.week<=end);
    const boundaries=candidates.filter(p=>p.week===t.providerWeek||p.week===exitWeek);
    const exposure=end===null?null:Math.max(0,end-first+1);
    if(end!==null)for(let w=first;w<=end;w++)if(!covered.has(w))issues.add('Missing starter coverage W'+w);
    const observed=included.map(p=>{
     const key=[p.year,p.week,p.roster,p.playerId].join(':');assert(!credited.has(key),'Double credited starter '+key);credited.add(key);
     const ref=baseline.get([p.year,p.week,p.position].join(':'))??null;
     if(ref===null)issues.add('Missing position baseline W'+p.week+' '+p.position);
     return {week:p.week,position:p.position,points:p.points,baseline:ref};
    });
    const retained=t.year>=2024&&t.year<2026&&!exit?keepers.filter(k=>k.year===t.year+1&&k.manager===s.manager&&k.player_id===a.id).map(k=>({playerId:a.id,round:k.round})):[]; 
    assets.push({playerId:a.id,name:a.name,exitWeek,exitWeekBasis:!exit?'NO_RECORDED_EXIT':exit.week!=null||tx.get(t.year+':'+exit.id)?.week!=null?'PROVIDER_WEEK':'CALENDAR_ESTIMATE',exposure,observed,boundaries:boundaries.map(p=>({week:p.week,points:p.points,position:p.position,baseline:baseline.get([p.year,p.week,p.position].join(':'))??null,disposition:included.includes(p)?'SUPPORTED_INCLUDED':p.week===t.providerWeek&&incomingOrder==='AFTER'||p.week===exitWeek&&outgoingOrder==='BEFORE'?'SUPPORTED_EXCLUDED':'UNRESOLVED'})),retained});
   }
   const observed=assets.flatMap(a=>a.observed);
   const utility=observed.every(p=>p.baseline!==null)?round(observed.reduce((n,p)=>n+p.points-p.baseline,0)):null;
   const exposure=assets.every(a=>a.exposure!==null)?assets.reduce((n,a)=>n+a.exposure,0):null;
   const cashExchange=t.sides.some(p=>p.incoming.length===0||p.outgoing.length===0);
   const kind=cashExchange?'player-for-FAAB':'player-trade';
   const voidedPicks=t.year===2023?s.picksIn.length+s.picksOut.length:0;
   if(t.year!==2023&&(s.picksIn.length||s.picksOut.length))issues.add('Unadjudicated pick compensation');
   rows.push({year:t.year,id:t.id,manager:s.manager,roster:s.rosterId,kind,throughWeek:through,transactionWeek:t.providerWeek,provisional:t.year===2026,incoming:s.incoming,outgoing:s.outgoing,netFaab:s.faabIn-s.faabOut,voidedPicks,assets,starts:observed.length,points:round(observed.reduce((n,p)=>n+p.points,0)),utility,exposure,boundaryStarts:assets.reduce((n,a)=>n+a.boundaries.length,0),keeperRetention:assets.flatMap(a=>a.retained),unresolvedBoundaryStarts:assets.flatMap(a=>a.boundaries).filter(b=>b.disposition==='UNRESOLVED').length,issues:[...issues],officialGrade:null});
  }
 }
 return rows;
}
