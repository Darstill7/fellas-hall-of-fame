// Normalize provider postseason evidence, preserving source bracket IDs and every roster score.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectPostseason} from './autonomous-postseason.mjs';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
export function certifyPostseason({policy,qualifiers,throughWeek,observations}){
 assert.equal(observations.length,2);
 const [a,b]=observations;
 const start=policy.regularSeasonWeeks+1;
 assert(Number.isInteger(throughWeek)&&throughWeek>=start&&throughWeek<start+policy.postseasonWeeks);
 for(const o of observations){
  assert.equal(o.year,policy.year);assert.equal(o.league,policy.league);assert.equal(o.throughWeek,throughWeek);
  assert(o.providerWeek>throughWeek,'Provider has not advanced beyond postseason cutoff');
  assert(Number.isFinite(Date.parse(o.observedAt)));
 }
 assert(Date.parse(b.observedAt)-Date.parse(a.observedAt)>=policy.minObservationGapMs,'Observations too close together');
 const normalize=o=>{
  assert(Array.isArray(o.bracket)&&Array.isArray(o.weeks));
  const rounds=o.bracket.filter(g=>g.r>=1&&g.r<=throughWeek-start+1&&(g.p==null||g.p===1)).map(g=>{
   assert(Number.isInteger(g.m)&&Number.isInteger(g.t1)&&Number.isInteger(g.t2)&&Number.isInteger(g.w)&&Number.isInteger(g.l));
   assert([g.t1,g.t2].includes(g.w)&&[g.t1,g.t2].includes(g.l)&&g.w!==g.l,'Incomplete winners bracket receipt');
   return {id:'sleeper-'+policy.year+'-winners-'+g.m,week:start+g.r-1,round:['opening','semifinal','final'][g.r-1],home:g.t1,away:g.t2,winner:g.w};
  }).sort((x,y)=>x.week-y.week||x.id.localeCompare(y.id));
  assert.equal(o.weeks.length,throughWeek-start+1);
  const weeklyScores=[],lineups=[];
  for(const [i,w] of [...o.weeks].sort((x,y)=>x.week-y.week).entries()){
   assert.equal(w.week,start+i);assert.equal(w.matchups.length,policy.rosterIds.length);
   for(const r of w.matchups){
    assert(policy.rosterIds.includes(r.roster_id));assert(Number.isFinite(r.points));
    assert.equal(r.starters?.length,policy.starterSlots);assert.equal(r.starters_points?.length,policy.starterSlots);
    assert(r.starters_points.every(Number.isFinite));
    assert(Math.abs(r.starters_points.reduce((s,p)=>s+p,0)-r.points)<=0.011,'Starter scores disagree with team score');
    const game=rounds.find(g=>g.week===w.week&&[g.home,g.away].includes(r.roster_id));
    if(game){const opponent=w.matchups.find(x=>x.roster_id===(game.home===r.roster_id?game.away:game.home));assert(r.matchup_id!=null&&opponent?.matchup_id===r.matchup_id,'Bracket pairing differs from matchup receipt')}
    weeklyScores.push({week:w.week,roster:r.roster_id,points:r.points});
    lineups.push({week:w.week,roster:r.roster_id,starters:r.starters.map(String),points:r.starters_points,matchupId:r.matchup_id??null});
   }
  }
  weeklyScores.sort((x,y)=>x.week-y.week||x.roster-y.roster);
  lineups.sort((x,y)=>x.week-y.week||x.roster-y.roster);
  return {projection:projectPostseason({policy,qualifiers,rounds,weeklyScores,throughWeek}),weeklyScores,lineups};
 };
 const first=normalize(a),second=normalize(b);
 assert.equal(digest(first),digest(second),'Postseason evidence changed between observations');
 return {schema:'fellas-certified-postseason-v1',status:'CERTIFIED_POSTSEASON',year:policy.year,league:policy.league,throughWeek,qualifiers:[...qualifiers],evidenceHash:digest(second),...second};
}
export async function observePostseason({provider,policy,throughWeek}){
 const start=policy.regularSeasonWeeks+1;
 assert(throughWeek>=start&&throughWeek<start+policy.postseasonWeeks);
 // Reuse regular provider adapter identity, settings and finality checks.
 const latest=await provider.observe(policy,throughWeek);
 if(latest.status==='NOT_FINAL')return latest;
 const league=await provider.get('league/'+policy.league);
 assert.equal(league.settings.playoff_teams,policy.playoffTeams,'Playoff field changed');
 const [bracket,...weeks]=await Promise.all([provider.get('league/'+policy.league+'/winners_bracket'),...Array.from({length:throughWeek-start+1},(_,i)=>start+i).map(async week=>({week,matchups:week===throughWeek?latest.matchups:await provider.get('league/'+policy.league+'/matchups/'+week)}))]);
 return {year:policy.year,league:policy.league,throughWeek,providerWeek:latest.providerWeek,observedAt:latest.observedAt,bracket,weeks};
}
