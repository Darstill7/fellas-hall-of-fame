// Review-only end-of-season receipt. Never write public or historical datasets.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
import {yearEndReadiness} from './season-2026-year-end-readiness.mjs';
const leagueId='1340027406009761792',controlId='1181421235163095040';
const root='https://api.sleeper.app/v1/';
const receiptPath='data-integrity/season-close/2026-final-archive-review.json';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const cents=n=>{assert(Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<1e-6,'Invalid score');return Math.round(n*100)};
const pair=(a,b)=>[a,b].sort((x,y)=>x-y).join(':');
const name=id=>{assert(rosterNames.has(id),'Unknown roster '+id);return rosterNames.get(id)};
const roster=name=>{const id=[...rosterNames].find(([,n])=>n===name)?.[0];assert(id,'Unknown manager '+name);return id};
const group=(games,week,a,b)=>{const rows=games[week];assert(Array.isArray(rows));const x=rows.find(r=>r.roster_id===a),y=rows.find(r=>r.roster_id===b);assert(x&&y&&Number.isInteger(x.matchup_id)&&x.matchup_id===y.matchup_id&&rows.filter(r=>r.matchup_id===x.matchup_id).length===2,'Placement matchup identity mismatch W'+week);return [x,y]};
function score(row){
 assert(row.custom_points==null,'Commissioner adjustment requires review');
 assert(Array.isArray(row.starters)&&Array.isArray(row.starters_points)&&row.starters.length===9&&row.starters_points.length===9,'Incomplete starter evidence');
 const active=row.starters.filter(id=>id!=='0');
 assert(active.every(id=>typeof id==='string'&&id)&&new Set(active).size===active.length,'Invalid starters');
 row.starters.forEach((id,i)=>{if(id==='0')assert.equal(row.starters_points[i],0,'Empty slot has points')});
 assert.equal(row.starters_points.reduce((s,p)=>s+cents(p),0),cents(row.points),'Starter total mismatch');
 return row.points;
}
function validateWeek(rows){
 assert(Array.isArray(rows)&&rows.length===10&&new Set(rows.map(r=>r.roster_id)).size===10);
 rows.forEach(r=>name(r.roster_id));
 const seen=new Set();
 for(const r of rows){
  if(r.matchup_id==null)continue;
  score(r);
  for(const id of r.starters.filter(id=>id!=='0')){assert(!seen.has(id),'Duplicate starter across rosters');seen.add(id)}
 }
 for(const id of new Set(rows.map(r=>r.matchup_id).filter(id=>id!=null)))assert.equal(rows.filter(r=>r.matchup_id===id).length,2,'Unpaired matchup');
}
function bracketGames(brackets,games){
 const results=[];
 for(const [bracket,rounds] of Object.entries(brackets)){
  assert(Array.isArray(rounds)&&new Set(rounds.map(r=>r.m)).size===rounds.length,'Duplicate bracket game');
  for(const r of rounds){
   assert(Number.isInteger(r.r)&&r.r>=1&&r.r<=3&&Number.isInteger(r.t1)&&Number.isInteger(r.t2)&&r.t1!==r.t2,'Incomplete bracket');
   assert([r.t1,r.t2].includes(r.w)&&[r.t1,r.t2].includes(r.l)&&r.w!==r.l,'Unknown bracket result');
   const week=14+r.r,[a,b]=group(games,week,r.t1,r.t2);
   const homeScore=score(a),awayScore=score(b);
   assert(cents(homeScore)!==cents(awayScore),'Tied placement game requires review');
   const winner=homeScore>awayScore?r.t1:r.t2,loser=winner===r.t1?r.t2:r.t1;
   assert.equal(r.w,bracket==='losers'?loser:winner,'Bracket progression differs from calibrated score orientation');
   results.push({bracket,week,matchId:r.m,placementCode:r.p??null,home:name(r.t1),away:name(r.t2),homeScore,awayScore,winner:name(winner),loser:name(loser)});
  }
 }
 return results;
}
// 2025 signed-off placements independently calibrate provider placement codes,
// including the relative losers-bracket positions and scoring orientation.
export function calibrate(control,prior){
 assert.equal(prior.year,2025);assert.equal(prior.placementsComplete,true);
 assert.equal(prior.finalPlacements.length,10);
 const ranks=new Map(prior.finalPlacements.map(p=>[p.manager,p.place]));
 const codes={winners:{},losers:{}};
 for(const r of prior.placementGames){
  const candidates=control.filter(g=>g.week===r.week&&pair(roster(g.winner),roster(g.loser))===pair(roster(r.winner),roster(r.loser)));
  assert.equal(candidates.length,1,'Control placement missing '+r.label);
  const g=candidates[0];assert.equal(g.winner,r.winner);assert.equal(g.loser,r.loser);
  assert.equal(cents(g.home===g.winner?g.homeScore:g.awayScore),cents(r.winnerScore));
  assert.equal(cents(g.home===g.loser?g.homeScore:g.awayScore),cents(r.loserScore));
  assert(Number.isInteger(g.placementCode),'Missing placement code');
  assert(!codes[g.bracket][g.placementCode],'Duplicate placement code');
  codes[g.bracket][g.placementCode]={winnerRank:ranks.get(g.winner),loserRank:ranks.get(g.loser)};
 }
 assert.equal(Object.keys(codes.winners).length,3);assert.equal(Object.keys(codes.losers).length,2);
 assert.deepEqual(Object.values(codes).flatMap(Object.values).flatMap(x=>[x.winnerRank,x.loserRank]).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
 return codes;
}
export function buildArchive({snapshot,regular,awards,board,codes,regularLedger}){
 const readiness=yearEndReadiness({board,regular,awards});
 assert.equal(readiness.finalizedRounds,3,'Awaiting verified postseason finals');
 assert(readiness.champion&&readiness.runnerUp&&readiness.shitter,'Unresolved postseason outcome');
 const {league,state,games,brackets}=snapshot;
 assert.equal(league.league_id,leagueId);assert.equal(league.season,'2026');assert.equal(league.sport,'nfl');
 assert.equal(league.settings.playoff_week_start,15);assert.equal(league.settings.playoff_teams,6);assert.equal(league.total_rosters,10);
 assert.equal(state.season,'2026');assert((state.season_type==='regular'&&state.week===18)||(state.season_type==='post'&&league.status==='complete'),'Provider week has not completed or needs review');
 for(const w of [15,16,17])validateWeek(games[w]);
 const all=bracketGames(brackets,games);
 const ranks=[];
 for(const g of all.filter(g=>g.placementCode!==null)){
  const code=codes[g.bracket]?.[g.placementCode];assert(code,'Unrecognized placement code');
  ranks.push({rank:code.winnerRank,manager:g.winner,week:g.week,score:g.winner===g.home?g.homeScore:g.awayScore,opponent:g.loser,scoreVerified:true},
   {rank:code.loserRank,manager:g.loser,week:g.week,score:g.loser===g.home?g.homeScore:g.awayScore,opponent:g.winner,scoreVerified:true});
 }
 ranks.sort((a,b)=>a.rank-b.rank);
 assert.deepEqual(ranks.map(r=>r.rank),[1,2,3,4,5,6,7,8,9,10]);
 assert.equal(new Set(ranks.map(r=>r.manager)).size,10);
 assert.equal(ranks[0].manager,readiness.champion);assert.equal(ranks[1].manager,readiness.runnerUp);
 const seeded=[...regular.teams].sort((a,b)=>a.rank-b.rank).map(t=>name(t.roster));
 assert(ranks.slice(0,6).every(r=>seeded.slice(0,6).includes(r.manager))&&ranks.slice(6).every(r=>seeded.slice(6).includes(r.manager)),'Placement field changed');
 const titleMatches=[];
 for(const round of board.rounds){
  for(const g of round.games){
   const x=all.filter(y=>y.bracket==='winners'&&y.week===round.week&&pair(roster(y.home),roster(y.away))===pair(roster(g.home),roster(g.away)));
   assert.equal(x.length,1,'Published title matchup absent');
   assert.equal(x[0].winner,g.winner);
   assert.equal(cents(x[0].home===g.home?x[0].homeScore:x[0].awayScore),cents(g.homeScore));
   assert.equal(cents(x[0].away===g.away?x[0].awayScore:x[0].homeScore),cents(g.awayScore));
   titleMatches.push({year:2026,round:['opening','semifinal','final'][round.week-15],week:round.week,weeksCovered:[round.week],home:g.home,away:g.away,homeSeed:seeded.indexOf(g.home)+1,awaySeed:seeded.indexOf(g.away)+1,homeScore:g.homeScore,awayScore:g.awayScore,winner:g.winner,loser:g.winner===g.home?g.away:g.home,margin:Math.abs(cents(g.homeScore)-cents(g.awayScore))/100,aggregate:false,seedUpset:seeded.indexOf(g.winner)>seeded.indexOf(g.winner===g.home?g.away:g.home),matchupId:'2026:'+round.week+':'+[g.home,g.away].sort().join(':')});
  }
 }
 assert.equal(titleMatches.length,5);
 assert.equal(board.rows.length,4);assert.equal(new Set(board.rows.map(r=>r.manager)).size,4);
 assert(board.rows.every(r=>seeded.slice(6).includes(r.manager)));
 for(const r of board.rows){assert.equal(r.scores.length,3);assert.equal(cents(r.total),r.scores.reduce((sum,p)=>sum+cents(p),0),'Cumulative bowl total mismatch')}
 assert.deepEqual(board.rows.filter(r=>cents(r.total)===Math.min(...board.rows.map(x=>cents(x.total)))).map(r=>r.manager),[readiness.shitter]);
 for(const r of board.rows)for(const [i,p] of r.scores.entries()){
  const row=games[i+15].find(x=>x.roster_id===roster(r.manager));assert(row);
  assert.equal(cents(score(row)),cents(p),'Published cumulative bowl score changed');
 }
 assert.equal(regularLedger.length,70);
 const actualPoints=new Map();
 for(const g of regularLedger)for(const [m,p] of [[g.home,g.homeScore],[g.away,g.awayScore]])actualPoints.set(m,(actualPoints.get(m)??0)+cents(p));
 for(const t of regular.teams)assert.equal(actualPoints.get(name(t.roster)),cents(t.pointsFor));
 const careerDelta=seeded.map(manager=>{
  const played=titleMatches.filter(g=>[g.home,g.away].includes(manager));
  return {manager,championships:Number(manager===readiness.champion),runnerUp:Number(manager===readiness.runnerUp),playoffAppearances:Number(seeded.indexOf(manager)<6),titleBracketWins:played.filter(g=>g.winner===manager).length,titleBracketLosses:played.filter(g=>g.loser===manager).length,shitterAwards:Number(manager===readiness.shitter),finish:ranks.find(r=>r.manager===manager).rank};
 });
 return {schema:'fellas-2026-final-archive-review-v1',season:2026,status:'REVIEW_REQUIRED',leagueId,providerFinality:'2026 Week 17 closed',
  sources:['Sleeper winners_bracket and losers_bracket','Sleeper explicit matchups 15–17','2025 signed-off placement-code control','Verified 2026 regular season and published postseason board'],
  placementCodes:codes,finishers:ranks,champion:readiness.champion,runnerUp:readiness.runnerUp,shitterOfTheYear:readiness.shitter,
  championshipMatches:titleMatches,placementGames:all.filter(g=>g.placementCode!==null),bracketGames:all,
  bowl:board.rows,regularSeasonAwards:{...awards,status:'complete',champion:readiness.champion},careerDelta,
  rawEvidence:{league:{league_id:league.league_id,season:league.season,sport:league.sport,total_rosters:league.total_rosters,settings:league.settings},games,brackets},archivePublication:'REVIEW_REQUIRED',remaining:['Review final placements and award outcomes','Apply reviewed receipt to historical source archives and regenerate existing date-scoped public projections with full CI']};
}
async function get(path){const r=await fetch(root+path,{signal:AbortSignal.timeout(20000)});assert(r.ok,path+' HTTP '+r.status);return r.json()}
async function sample(id,withState=true){
 const base='league/'+id;
 const [league,winners,losers,...weeks]=await Promise.all([base,base+'/winners_bracket',base+'/losers_bracket',...([15,16,17].map(w=>base+'/matchups/'+w))].map(get));
 // Preserve only scores, participants and starter evidence used in certification.
 const games=Object.fromEntries(weeks.map((rows,i)=>[i+15,rows.map(({roster_id,matchup_id,points,custom_points,starters,starters_points})=>({roster_id,matchup_id,points,custom_points:custom_points??null,starters,starters_points})).sort((a,b)=>a.roster_id-b.roster_id)]));
 const normalize=rows=>rows.map(({r,m,t1,t2,w,l,p})=>({r,m,t1,t2,w,l,p:p??null})).sort((a,b)=>a.m-b.m);
 const state=withState?await get('state/nfl'):null;
 return {league:{status:league.status,league_id:league.league_id,season:league.season,sport:league.sport,total_rosters:league.total_rosters,settings:{playoff_week_start:league.settings.playoff_week_start,playoff_teams:league.settings.playoff_teams,playoff_type:league.settings.playoff_type}},state:state?{season:state.season,season_type:state.season_type,week:state.week}:null,brackets:{winners:normalize(winners),losers:normalize(losers)},games};
}
const summarize=report=>{
 console.log('VERIFIED_ARCHIVE_CANDIDATE',JSON.stringify({champion:report.champion,runnerUp:report.runnerUp,shitterOfTheYear:report.shitterOfTheYear,finishers:report.finishers.map(r=>[r.rank,r.manager]),titleGames:report.championshipMatches.length,placementGames:report.placementGames.length}));
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'status=VERIFIED_ARCHIVE_CANDIDATE\n');
};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const mode=process.argv[2];assert(['--probe','--stage','--check'].includes(mode));
 const board=read('data/fellas-central-shitter-bowl-2026.json'),regular=read('data-integrity/season-close/2026-week14.json'),awards=read('data/fellas-central-statistical-awards-v1.json').seasons.find(r=>r.year===2026);
 const prior=read('data/sleeper_postseason_placement_receipts_2020_2025.json').seasons.find(r=>r.year===2025);
 if(board.throughWeek!==17&&mode==='--stage'){console.log('AWAITING_VERIFIED_FINALS');if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'status=AWAITING_VERIFIED_FINALS\n');process.exit(0)}
 // Historical control is read-only and exercises provider code interpretation before Week 17.
 const control=await sample(controlId,false);
 const codes=calibrate(bracketGames(control.brackets,control.games),prior);
 console.log('Verified 2025 placement control',JSON.stringify(codes));
 if(board.throughWeek!==17){assert.notEqual(mode,'--check');console.log('AWAITING_VERIFIED_FINALS');if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'status=AWAITING_VERIFIED_FINALS\n');}
 else{
  const first=await sample(leagueId);await new Promise(r=>setTimeout(r,30000));const second=await sample(leagueId);
  assert.deepEqual(first,second,'Provider changed during two reads');
  assert.equal(first.league.settings.playoff_type,control.league.settings.playoff_type,'Placement bracket settings changed');
  const regularLedger=read('data/fellas-central-matchups-v1.json').games.filter(g=>g.year===2026&&g.stage==='regular');
  const report=buildArchive({snapshot:first,regular,awards,board,codes,regularLedger});
  const bytes=JSON.stringify(report,null,2)+'\n';
  if(mode==='--check'){assert.equal(readFileSync(receiptPath,'utf8'),bytes,'Archive differs from refreshed evidence');summarize(report)}
  else if(mode==='--stage'){
   if(existsSync(receiptPath)){assert.equal(readFileSync(receiptPath,'utf8'),bytes,'Previously reviewed archive differs');console.log('ARCHIVE_ALREADY_STAGED')}
   else{writeFileSync(receiptPath,bytes);summarize(report)}
  }else console.log('VERIFIED_ARCHIVE_PROBE',report.finishers.length);
 }
}
