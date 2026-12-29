import {loadLeagueData} from './league-data.mjs';
import {fellasLeague} from './league-config.mjs';

export async function franchiseResearch(){
 const [career,index,gm,matrix,trades]=await Promise.all(
  ['playerCareerPreview','playerStartIndex','gmGradesPreview','tradeGrades','trades'].map(loadLeagueData));
 const {coverage}=career;
 const active=gm.seasons.find(s=>s.year===coverage.year);
 if(active?.through!==coverage.throughWeek||index.size!==career.players.length)
  throw Error('Inconsistent start and GM coverage');
 const players=new Map(),pickups=[],deals=[];
 let count=0;
 for(const player of career.players){
  const owners=new Map();
  for(const game of index.get(player.playerId)){
   if(!owners.has(game.manager))owners.set(game.manager,new Map());
   const seasons=owners.get(game.manager);
   if(!seasons.has(game.year))seasons.set(game.year,{year:game.year,starts:0,cents:0});
   const season=seasons.get(game.year);
   season.starts++;
   season.cents+=Math.round(game.points*100);
   count++;
  }
  for(const [manager,years] of owners){
   const seasons=[...years.values()].sort((a,b)=>a.year-b.year);
   if(!players.has(manager))players.set(manager,[]);
   players.get(manager).push({id:player.playerId,name:player.name,position:player.position,seasons,
    starts:seasons.reduce((s,g)=>s+g.starts,0),starterPoints:seasons.reduce((s,g)=>s+g.cents,0)/100});
  }
 }
 if(count!==coverage.starterObservations)throw Error('Incomplete career history');
 for(const season of gm.seasons)for(const row of season.receipts){
  if(row.source==='pickup'&&row.starts.length&&Number.isFinite(row.lineup))
   pickups.push({...row,year:season.year});
 }
 for(const side of matrix.rows){
  if(!side.candidate)continue;
  const trade=trades.find(t=>t.id===side.id&&t.year===side.year);
  const receipt=trade?.sides.find(r=>r.manager===side.manager);
  if(!receipt||!Number.isFinite(side.candidate.score))throw Error('Missing trade evidence');
  deals.push({...side,received:receipt.assets,sent:receipt.outgoingAssets});
 }
 const managers={};
 for(const name of fellasLeague.managers){
  const all=players.get(name).sort((a,b)=>b.starterPoints-a.starterPoints||b.starts-a.starts||a.name.localeCompare(b.name));
  const playerHistory=all.slice(0,10).map((p)=>({...p,rank:all.findIndex(r=>r.starterPoints===p.starterPoints)+1}));
  const ranked=deals.filter(r=>r.manager===name).sort((a,b)=>b.candidate.score-a.candidate.score);
  managers[name]={playerHistory,mountRushmore:playerHistory.slice(0,4),playerCount:all.length,
   bestWaiverCandidate:pickups.filter(r=>r.manager===name).sort((a,b)=>b.lineup-a.lineup)[0],
   bestTradeCandidate:ranked[0],worstTradeCandidate:ranked.length>1?ranked.at(-1):null};
 }
 return {managers,coverage};
}
