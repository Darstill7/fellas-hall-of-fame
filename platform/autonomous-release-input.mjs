// Recompute certification from raw observations; never trust a supplied status flag.
import assert from 'node:assert/strict';
import {certifyWeeklyObservations} from './autonomous-weekly-certification.mjs';
export function candidateFromObservations({policy,previousWeek,observations,rosterNames}){
 const receipt=certifyWeeklyObservations({policy,previousWeek,observations});
 assert.equal(receipt.status,'CERTIFIED_INPUT');
 const {year,week,league}=receipt,groups=new Map();
 const latest=observations.at(-1);
 for(const r of latest.matchups){const pair=groups.get(r.matchup_id)||[];pair.push(r);groups.set(r.matchup_id,pair)}
 const round=n=>Math.round(n*100)/100;
 const games=[...groups.entries()].sort((a,b)=>a[0]-b[0]).map(([,pair])=>{
  const [a,b]=[...pair].sort((x,y)=>x.roster_id-y.roster_id);
  const home=rosterNames.get(a.roster_id),away=rosterNames.get(b.roster_id);
  assert(home&&away&&home!==away,'Unknown normalized owner');
  const homeScore=round(a.points),awayScore=round(b.points);
  return {year,week,home,away,homeScore,awayScore,winner:homeScore>awayScore?'HOME':homeScore<awayScore?'AWAY':'TIE',margin:round(Math.abs(homeScore-awayScore)),stage:'regular',era:'Sleeper',source:'sleeper_api_staged_week_'+week};
 });
 return {receipt,candidate:{status:'REVIEW_REQUIRED',league,year,week,source:'Sleeper public API',matchupCount:games.length,games},latest};
}
const gameKey=g=>JSON.stringify([[g.home,Math.round(g.homeScore*100)],[g.away,Math.round(g.awayScore*100)]].sort((a,b)=>a[0].localeCompare(b[0])));
const startersKey=teams=>teams.map(t=>[Number(t.roster),t.players.map(p=>[String(p[0]),Math.round(p[3]*100)]).sort((a,b)=>a[0].localeCompare(b[0]))]).sort((a,b)=>a[0]-b[0]);
const txKey=rows=>rows.map(t=>[t.id,t.type,t.timestamp,[...t.teamIds].sort(),[...t.adds].sort(),[...t.drops].sort(),t.sides?.map(s=>[s.teamId,[...s.adds].sort(),[...s.drops].sort()]).sort((a,b)=>a[0].localeCompare(b[0]))??null]).sort((a,b)=>a[0].localeCompare(b[0]));
export function verifyPublishedReplay({candidate,evidence,ledger,starterWeeks,transactionArchive}){
 const {year,week}=candidate;
 const games=ledger.games.filter(g=>g.year===year&&g.week===week&&g.stage==='regular');
 assert.deepEqual(games.map(gameKey).sort(),candidate.games.map(gameKey).sort(),'Published matchup correction detected');
 const starters=starterWeeks.filter(w=>w.week===week);
 assert.equal(starters.length,1,'Missing or duplicated published starter week');
 assert.deepEqual(startersKey(starters[0].teams),startersKey(evidence.starterWeek.teams),'Published starter correction detected');
 const coverage=transactionArchive.coverage.filter(w=>w.week===week);
 assert.equal(coverage.length,1,'Published transaction window missing');
 assert.equal(coverage[0].count,evidence.transactionWindow.count,'Published transaction count changed');
 assert.deepEqual(txKey(transactionArchive.rows.filter(t=>t.week===week)),txKey(evidence.completedTransactions),'Published transaction correction detected');
 return {status:'PUBLISHED_REPLAY_MATCH',year,week,games:games.length,teams:starters[0].teams.length,completedTransactions:evidence.completedTransactions.length};
}
