// Player-owned records are deliberately separate from manager-owned records.
import assert from 'node:assert/strict';
const key=(n,p)=>n.trim().toLowerCase()+'|'+p;
const cents=n=>Math.round(n*100);
export function buildRecoveredPlayerChampionship(boxes,starts){
 const names=new Map(),display=new Map();
 for(const s of [...starts].sort((a,b)=>a.year-b.year||a.week-b.week||a.playerId.localeCompare(b.playerId))){
  const k=key(s.name,s.position);if(!names.has(k))names.set(k,new Set());names.get(k).add(s.playerId);display.set(s.playerId,s.name);
 }
 const rows=boxes.flatMap(b=>b.starters.map(p=>{
  const ids=names.get(key(p.name,p.position));
  return {playerId:ids?.size===1?[...ids][0]:null,name:p.name,position:p.position,manager:b.manager,year:b.year,week:b.week,round:b.round,matchupId:b.matchupId,points:cents(p.points),margin:cents(b.score)-cents(b.opponentScore)};
 }));
 const eligible=rows.filter(r=>r.playerId!==null),categories=[];
 const scope='Observed 2020–2025 championship-winning semifinal and final starters; exact unique name-position links to stable IDs in canonical starter facts; unresolved players excluded.';
 const group=(a,k)=>{const m=new Map();for(const r of a){const id=k(r);if(!m.has(id))m.set(id,[]);m.get(id).push(r)}return [...m.values()].map(v=>({playerId:v[0].playerId,year:v.every(r=>r.year===v[0].year)?v[0].year:null,points:v.reduce((n,r)=>n+r.points,0),starts:v.length,titles:new Set(v.filter(r=>r.round==='final').map(r=>r.year)).size,evidence:v}))};
 const add=(id,title,a,field,direction,unit)=>{
  const rankings=a.map(r=>({playerId:r.playerId,name:display.get(r.playerId),value:unit==='pts'?r[field]/100:r[field],evidence:r.evidence??[r]})).sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.playerId.localeCompare(b.playerId));
  let prior,rank;rankings.forEach((r,i)=>{assert(Number.isFinite(r.value),id);if(i===0||r.value!==prior)rank=i+1;prior=r.value;r.rank=rank});
  categories.push({id,title,ownerType:'player',direction,unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 for(const round of ['semifinal','final']){
  const a=eligible.filter(r=>r.round===round),label=round==='final'?'championship':round;
  for(const [direction,suffix] of [['high','max'],['low','min']])add('player-champion-'+label+'-score-'+suffix,(direction==='high'?'Highest':'Lowest')+' linked player score in champion '+label,a,'points',direction,'pts');
  for(const p of ['QB','RB','WR','TE','DEF'])add('player-champion-'+label+'-'+p.toLowerCase()+'-max','Highest linked '+p+' score in champion '+label,a.filter(r=>r.position===p),'points','high','pts');
 }
 const career=group(eligible,r=>r.playerId);
 add('player-champion-run-career-points','Most observed championship-run career points',career,'points','high','pts');
 add('player-champion-run-career-starts','Most observed championship-run career starts',career,'starts','high','starts');
 add('player-champion-title-starts','Most distinct championship-winning finals started',career,'titles','high','titles');
 add('player-champion-single-run-points','Most observed points in one championship run',group(eligible,r=>r.playerId+':'+r.year),'points','high','pts');
 add('player-champion-close-final-max','Highest linked player score in a championship win by five points or fewer',eligible.filter(r=>r.round==='final'&&r.margin<=500),'points','high','pts');
 assert.equal(categories.length,19);
 return {categories,coverage:{observed:rows.length,linked:eligible.length,unlinked:rows.filter(r=>!r.playerId)}};
}
