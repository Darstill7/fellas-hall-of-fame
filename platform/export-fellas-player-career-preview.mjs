// Observed regular-season player history; never infer unobserved starts or ownership.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {fellasLeague} from '../assets/league-config.mjs';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
try{
 const latest=db.prepare('SELECT year,week FROM regular_matchup ORDER BY year DESC,week DESC LIMIT 1').get();
 const official=new Map(),opponents=new Map();
 for(const {payload} of db.prepare("SELECT payload FROM matchup WHERE json_extract(payload,'$.stage')='regular'").all()){
  const g=JSON.parse(payload);
  opponents.set([g.year,g.week,norm(g.home)].join(':'),norm(g.away));
  opponents.set([g.year,g.week,norm(g.away)].join(':'),norm(g.home));
  for(const [manager,score] of [[g.home,g.homeScore],[g.away,g.awayScore]])official.set([g.year,g.week,norm(manager)].join(':'),Math.round(score*100));
 }
 const receipts=db.prepare(`SELECT s.year,s.week,s.roster,s.player_id,s.points,i.manager,json_extract(s.payload,'$.name') AS name,json_extract(s.payload,'$.position') AS position FROM starter s JOIN identity i USING(year,roster) ORDER BY s.year,s.week,s.roster,s.player_id`).all();
 const lineups=new Map();for(const r of receipts){const k=[r.year,r.week,norm(r.manager)].join(':');if(!lineups.has(k))lineups.set(k,[]);lineups.get(k).push(r)}
 const accepted=[...lineups].filter(([k])=>official.has(k));
 for(const [key,rows] of accepted){
  assert(rows.length>0&&rows.length<=9,key);
  assert(rows.every(r=>r.player_id&&r.player_id!=='0'&&Number.isFinite(r.points)&&r.name&&r.position),key);
  assert.equal(rows.reduce((sum,r)=>sum+Math.round(r.points*100),0),official.get(key),key);
 }
 const observed=accepted.reduce((sum,[,rows])=>sum+rows.length,0);
 const emptySlots=accepted.length*9-observed;
 for(const key of official.keys()){
  const [year,week]=key.split(':').map(Number);
  if(year>=2020&&year<=2026&&week<=(year<=2021?13:14)&&lineups.size&&year<latest.year)
   assert(lineups.has(key),'Missing starter evidence '+key);
 }
 const players=new Map(),seen=new Set();
 for(const [,a] of accepted)for(const r of a){
  const key=[r.year,r.week,r.player_id].join(':');assert(!seen.has(key),key);seen.add(key);
  if(!players.has(r.player_id))players.set(r.player_id,{playerId:r.player_id,name:r.name,position:r.position,starts:[]});
  const p=players.get(r.player_id);p.name=r.name;p.position=r.position;p.starts.push({year:r.year,week:r.week,manager:norm(r.manager),points:Math.round(r.points*100)});
 }
 const rankings=new Map();
 for(const {payload} of db.prepare("SELECT payload FROM evidence WHERE domain='nflSeasonRanking' ORDER BY ordinal").all()){
  const r=JSON.parse(payload);if(r.year>latest.year||(!r.complete&&(r.year!==latest.year||r.throughWeek!==latest.week)))continue;
  const id=r.playerId==='OAK'?'LV':r.playerId;
  if(!rankings.has(id))rankings.set(id,[]);
  rankings.get(id).push(r);
 }
 const out=[...players.values()].map(p=>{
  const seasons=new Map(),managers=new Map();
  for(const r of p.starts){for(const [map,key] of [[seasons,r.year],[managers,r.manager]]){if(!map.has(key))map.set(key,{starts:0,points:0});const x=map.get(key);x.starts++;x.points+=r.points}}
  const seasonRankings=rankings.get(p.playerId==='OAK'?'LV':p.playerId)??[];
  return {playerId:p.playerId,name:p.name,position:p.position,...(seasonRankings.length?{seasonRankings:[...seasonRankings].sort((a,b)=>a.year-b.year)}:{}),starts:p.starts.length,points:p.starts.reduce((n,r)=>n+r.points,0)/100,seasons:[...seasons].map(([year,x])=>({year,starts:x.starts,points:x.points/100})),managerProduction:[...managers].map(([manager,x])=>({manager,starts:x.starts,points:x.points/100})),recent:p.starts.filter(r=>r.year===latest.year).map(r=>({...r,points:r.points/100}))};
 }).sort((a,b)=>a.playerId.localeCompare(b.playerId));
 assert.equal(out.reduce((n,p)=>n+p.starts,0),observed);
 const currentComplete=accepted.filter(([k])=>k.startsWith(latest.year+':'+latest.week+':')).length===10;
 // Remaining regular-season opportunities are a ceiling, never a forecast.
 const remaining=latest.year===fellasLeague.season?Math.max(0,fellasLeague.regularSeasonWeeks-latest.week):0;
 if(process.argv.includes('--start-log')){
  const managers=[...new Set(out.flatMap(p=>p.managerProduction.map(r=>r.manager)))].sort();
  const starts={};
  for(const p of out)starts[p.playerId]=players.get(p.playerId).starts.map(r=>{
   const opponent=opponents.get([r.year,r.week,r.manager].join(':'));
   assert(managers.includes(opponent)&&opponent!==r.manager);
   return [r.year,r.week,managers.indexOf(r.manager),managers.indexOf(opponent),r.points];
  });
  const coverage={year:latest.year,throughWeek:latest.week,acceptedLineups:accepted.length,starterObservations:observed,emptySlots,years:[...new Set(accepted.flatMap(([,a])=>a.map(r=>r.year)))].sort(),currentComplete,remainingRegularWeeks:remaining};
  process.stdout.write(JSON.stringify({schema:'fellas-central-player-starts-v1',coverage,managers,starts})+'\n');
 }else process.stdout.write(JSON.stringify({schema:'fellas-central-player-career-preview-v1',status:'development-preview-not-published',coverage:{year:latest.year,throughWeek:latest.week,acceptedLineups:accepted.length,starterObservations:observed,emptySlots,years:[...new Set(accepted.flatMap(([,a])=>a.map(r=>r.year)))].sort(),currentComplete,remainingRegularWeeks:remaining},scope:'Observed score-reconciled regular-season starters only; incomplete historical coverage; manager production is not continuous ownership.',players:out},null,2)+'\n');
}finally{db.close()}
