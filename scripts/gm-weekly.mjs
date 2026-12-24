import assert from 'node:assert/strict';
import {gradeSeason} from '../assets/gm-grades-v1.mjs';

const eastern=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const weekMs=7*86400000;
export function weekOf(rules,ms){
 const parts=Object.fromEntries(eastern.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
 const date=Date.UTC(+parts.year,+parts.month-1,+parts.day);
 return Math.floor((date-Date.parse(rules.firstTuesday))/weekMs)+1;
}
export function confidence(week,weeks){
 if(week===weeks)return 'Final';
 return week<=3?'Early projection':week<=6?'Developing':week<=10?'Established':'High confidence';
}
export function completedWeek(config,state,now){
 const {year,rules}=config;
 assert.equal(String(state.season),String(year),'NFL season mismatch');
 const elapsed=weekOf(rules,now)-1;
 const closed=state.season_type==='regular'?state.week-1:state.season_type==='post'?rules.weeks:0;
 return Math.max(0,Math.min(elapsed,closed,rules.weeks));
}

// Strip provider metadata and unsuccessful claims. The completion time, not
// the transaction feed's week number, determines inclusion in the snapshot.
export function normalizeWeek(matchups,transactions){
 assert(Array.isArray(transactions)&&Array.isArray(matchups));
 return {
  games:matchups.map(m=>({team:m.roster_id,roster:m.players,pair:m.matchup_id,score:m.points,starters:m.starters,
   points:m.starters_points,playerPoints:m.players_points})).sort((a,b)=>a.team-b.team),
  events:transactions.filter(t=>t.status==='complete').map(t=>({
   id:t.transaction_id,time:t.status_updated,type:t.type,adds:t.adds??{},drops:t.drops??{},
   bid:t.settings?.waiver_bid??0
  }))
 };
}
export function configFor(inputs,year){
 const rules=inputs.gmEvidenceV1.seasons[year]?.rules;
 assert(rules,'Missing GM season settings for '+year);
 const picks=inputs.draftReceipts.rows.filter(p=>p.year===year&&p.provider==='sleeper');
 const names=new Map();
 for(const p of picks){
  const id=Number(p.roster);
  assert(!names.has(id)||names.get(id)===p.manager,'Roster identity changed');
  names.set(id,p.manager);
 }
 assert.equal(names.size,rules.teams,'Draft roster mapping incomplete');
 return {year,rules,picks,names};
}
export function weeklyInputs(inputs,year,weeks,through){
 const {rules,picks,names}=configFor(inputs,year);
 assert(Number.isInteger(through)&&through>0&&through<=rules.weeks&&through<=weeks.length);
 assert(Number.isSafeInteger(rules.draftEnd),'Missing draft completion timestamp');
 const original=inputs.gmEvidenceV1.seasons[year];
 const evidence={rules,positions:{...original.positions},market:original.market,keeperGames:{},excluded:[],
  injuries:Object.fromEntries(Object.entries(original.injuries).filter(([,w])=>w<=through)),closed:{},trades:{}};
 const managers=[...names.values()].sort();
 const starts={},adds=[],deals=[],events=new Map(),owners=new Map(),scores=new Map();
 let count=0;
 for(const p of picks)owners.set(p.playerId,{team:Number(p.roster),key:'draft/'+p.playerId});
 for(let w=1;w<=through;w++){
  const {games,events:batch}=weeks[w-1];
  assert.equal(games.length,rules.teams,'Missing lineup week '+w);
  const teams=new Set(),pairs=new Map(),players=new Set();
  for(const g of games){
   assert(names.has(g.team)&&!teams.has(g.team)&&g.pair!=null,'Invalid lineup identity');
   teams.add(g.team);
   pairs.set(g.pair,(pairs.get(g.pair)||0)+1);
   assert.equal(g.starters.length,rules.starterSlots);
   assert.equal(g.points.length,g.starters.length);
   assert(Number.isFinite(g.score)&&g.points.every(Number.isFinite));
   assert.equal(Math.round(g.score*100),g.points.reduce((a,x)=>a+Math.round(x*100),0),'Lineup mismatch week '+w);
   scores.set(w+'/'+g.team,g.playerPoints);
   for(const [i,id] of g.starters.entries()){
    if(id==='0'){assert.equal(g.points[i],0);continue}
    assert(id&&!players.has(id),'Duplicate player start');
    players.add(id);
    const cents=Math.round(100*g.points[i]);
    assert.equal(Math.round(100*g.playerPoints[id]),cents,'Player points mismatch');
    (starts[id]??=[]).push([year,w,managers.indexOf(names.get(g.team)),null,cents]);
    count++;
   }
  }
  assert([...pairs.values()].every(n=>n===2),'Incomplete pairings');
  for(const event of batch){
   assert(Number.isSafeInteger(event.time)&&event.id,'Missing transaction timestamp');
   if(event.time<rules.draftEnd||weekOf(rules,event.time)>through)continue;
   if(events.has(event.id))assert.deepEqual(events.get(event.id),event);
   events.set(event.id,event);
  }
 }
 const ordered=[...events.values()].sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
 for(const [index,t] of ordered.entries()){
  const traded=t.type==='trade',w=weekOf(rules,t.time);
  const day=new Date(Date.parse(rules.firstTuesday)+(Math.max(1,w)-1)*weekMs).toISOString().slice(0,10);
  const sides=new Map();
  function side(team){
   assert(names.has(team),'Unknown roster');
   if(!sides.has(team))sides.set(team,{manager:names.get(team),incoming:[],outgoing:[]});
   return sides.get(team);
  }
  for(const [id,team] of Object.entries(t.drops)){
   const prev=owners.get(id);
   assert.equal(prev?.team,team,'Missing prior ownership '+t.id+'/'+id);
   // A later pickup by the same team within this week owns that start.
   const readded=ordered.slice(index+1).some(x=>x.adds[id]===team&&weekOf(rules,x.time)===w);
   const played=!readded&&starts[id]?.some(([,week,m])=>week===w&&managers[m]===names.get(team));
   evidence.closed[prev.key]=[Math.max(0,w-(played?0:1)),traded?t.id:null];
   owners.delete(id);
   if(traded)side(team).outgoing.push({id});
  }
  for(const [id,team] of Object.entries(t.adds)){
   assert(!owners.has(id)&&names.has(team),'Duplicate ownership '+id);
   const key=t.id+'/'+id;
   owners.set(id,{team,key});
   if(traded){
    side(team).incoming.push({id});
    evidence.trades[key]=original.trades[key]??[null,null];
   }else{
    assert.equal(Object.keys(t.adds).length,1,'Multiple players on one claim');
    adds.push({year,manager:names.get(team),bid:t.bid,receipt:{id:t.id,date:day,players:[{id}]}});
   }
  }
  if(traded&&sides.size)deals.push({year,id:t.id,date:day,sides:[...sides.values()]});
 }
 for(const game of weeks[through-1].games){
  const roster=[...owners].filter(([,x])=>x.team===game.team).map(([id])=>id).sort();
  // Sleeper can remove a bench player from the archived roster on Tuesday
  // before it rolls the feed forward. Reconcile only a documented next-week
  // drop. Ownership and scoring above still use the original cutoff.
  const archived=new Set(game.roster);
  for(const e of weeks[through-1].events){
   if(weekOf(rules,e.time)!==through+1)continue;
   for(const [id,team] of Object.entries(e.drops)){
    if(team===game.team&&roster.includes(id)&&!game.starters.includes(id))archived.add(id);
   }
  }
  // Older Sleeper snapshots sometimes retain locked starters after a
  // Monday move, or include bench additions from the next waiver run.
  // These adjustments affect only roster comparison, never the ledger.
  if(year>=2020&&year<=2024){
   for(const event of weeks[through-1].events){
    const when=weekOf(rules,event.time);
    if(when===through+1){
     for(const [id,team] of Object.entries(event.adds)){
      if(team===game.team&&!roster.includes(id)&&!game.starters.includes(id))archived.delete(id);
     }
    }
    if(when!==through)continue;
    const lockedTrade=event.type==='trade'&&Object.entries(event.drops).some(([id,team])=>
     weeks[through-1].games.some(g=>g.team===team&&g.starters.includes(id)));
    for(const [id,team] of Object.entries(event.drops)){
     if(team===game.team&&!roster.includes(id)&&(game.starters.includes(id)||lockedTrade))archived.delete(id);
    }
    if(lockedTrade)for(const [id,team] of Object.entries(event.adds)){
     if(team===game.team&&roster.includes(id)&&!game.starters.includes(id))archived.add(id);
    }
   }
  }
  assert.equal(game.roster.length,new Set(game.roster).size,'Duplicate roster player');
  assert.deepEqual(roster,[...archived].sort(),'Roster mismatch in week '+through+', roster '+game.team);
 }
 for(const p of picks.filter(x=>x.keeper)){
  const id=p.playerId,end=evidence.closed['draft/'+id]?.[0]??through;
  evidence.keeperGames[id]=Array.from({length:end},(_,i)=>{
   const points=scores.get((i+1)+'/'+p.roster)?.[id];
   assert(Number.isFinite(points),'Missing keeper performance '+id+' week '+(i+1));
   return points;
  });
 }
 evidence.expected={starts:count,pickups:adds.length,trades:deals.length};
 const gmEvidenceV1={...inputs.gmEvidenceV1,seasons:{[year]:evidence}};
 return {draftReceipts:{rows:picks},playerStarts:{starts,managers},trades:deals,
  acquisitionReceipts:{rows:adds},completeFeed:true,gmEvidenceV1};
}

export function replay(inputs,year,weeks){
 const {rules}=configFor(inputs,year);
 assert(weeks.length>0&&weeks.length<=rules.weeks);
 return weeks.map((_,i)=>{
  const through=i+1;
  const state=weeklyInputs(inputs,year,weeks,through);
  const result=gradeSeason(state,year,through);
  const reports=result.reports.map(r=>{
   const ranks={};
   for(const key of ['overall','draft','trade','keeper','pickup'])
    ranks[key]=r[key]?1+result.reports.filter(t=>t[key]?.score>r[key].score).length:null;
   return {...r,ranks};
  });
  return {year,week:through,confidence:confidence(through,rules.weeks),coverage:result.coverage,reports};
 });
}
