// Read-only. Run with node scripts/stage-2026-playoff-results.mjs 15
// after rollover. Output is a review packet, never a published result.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
import {validatePostseasonEvidence} from './postseason-editorial-evidence.mjs';

const id='1340027406009761792';
const root='https://api.sleeper.app/v1/';
const url=root+'league/'+id;
const cents=n=>{
 assert(Number.isFinite(n)&&Math.abs(Math.round(n*100)-n*100)<1e-6,'Missing or invalid score');
 return Math.round(n*100);
};

export function stage({week,state,league,matchups,bracket,preview,observedAt}){
 assert([15,16,17].includes(week));
 assert.equal(league.league_id,id);
 assert.equal(league.season,'2026');
 assert.equal(league.sport,'nfl');
 assert.equal(league.settings.playoff_week_start,15);
 assert.equal(league.settings.playoff_teams,6);
 assert.equal(state.season,'2026');
 assert.equal(state.season_type,'regular');
 assert(Number.isInteger(state.week)&&state.week>week&&state.week<=18,'NOT_FINAL');
 validatePostseasonEvidence(preview);
 assert.equal(preview.status,'preview');
 assert.equal(preview.week,week);
 const ranks=JSON.parse(readFileSync('data-integrity/season-close/2026-week14.json','utf8')).teams;
 for(const entry of preview.seeds){
  const slot=ranks.find(t=>t.rank===entry.seed);
  assert.equal(rosterNames.get(slot?.roster),entry.manager,'Seed does not match season close');
 }
 assert(Date.parse(observedAt)>=Date.parse(preview.observedAt),'Stale observation');
 const rows=new Map();
 for(const row of matchups){
  const name=rosterNames.get(row.roster_id);
  assert(name&&!rows.has(name),'Unknown or repeated roster');
  rows.set(name,row);
 }
 const starters=new Set();
 const points=name=>{
  const row=rows.get(name);
  assert(row&&row.custom_points==null,'Missing score or commissioner adjustment');
  assert.equal(row.starters.length,9,'Incomplete starters');
  assert.equal(row.starters_points.length,9,'Incomplete starter scores');
  for(const player of row.starters){
   assert(typeof player==='string'&&player&&player!=='0'&&!starters.has(player),'Empty or duplicate starter');
   starters.add(player);
  }
  assert.equal(row.starters_points.reduce((n,p)=>n+cents(p),0),cents(row.points),'Starter total differs');
  return row.points;
 };
 const d=structuredClone(preview);
 d.provider='Sleeper';
 d.observedAt=observedAt;
 d.status='final';
 d.evidence=[{label:'NFL week',url:root+'state/nfl'},{label:'Completed scoring window',url:url+'/matchups/'+week},
  {label:'Winners bracket',url:url+'/winners_bracket'},...preview.evidence];
 for(const name of d.byes)assert(rows.get(name)?.matchup_id==null,'Bye team has a matchup');
 const pending=[];
 for(const game of d.titleGames){
  const a=rows.get(game.home),b=rows.get(game.away);
  assert(a&&b&&Number.isInteger(a.matchup_id)&&a.matchup_id===b.matchup_id,'Pairing differs from preview');
  assert.equal(matchups.filter(r=>r.matchup_id===a.matchup_id).length,2);
  game.homeScore=points(game.home);
  game.awayScore=points(game.away);
  assert(cents(game.homeScore)!==cents(game.awayScore),'Tied title game requires review');
  game.winner=game.homeScore>game.awayScore?game.home:game.away;
  const matches=bracket.filter(r=>r.r===week-14&&
    [r.t1,r.t2].includes(a.roster_id)&&[r.t1,r.t2].includes(b.roster_id));
  assert.equal(matches.length,1,'Missing or ambiguous bracket pairing');
  const {w,l}=matches[0];
  const winner=game.winner===game.home?a.roster_id:b.roster_id;
  const loser=winner===a.roster_id?b.roster_id:a.roster_id;
  if(l!=null)assert.equal(String(l),String(loser),'Contradictory bracket loser');
  if(w==null)pending.push(game.home+' vs '+game.away);
  else assert.equal(String(w),String(winner),'Unconfirmed bracket winner');
 }
 for(const row of d.shitterBowl){
  row.weeks.push({week,points:points(row.manager)});
  row.cumulativePoints=row.weeks.reduce((sum,w)=>sum+cents(w.points),0)/100;
 }
 validatePostseasonEvidence(d);
 if(pending.length)throw Object.assign(Error('Unconfirmed bracket winner, Week '+week+' '+pending.join(', ')),{code:'PENDING_WINNER'});
 return {status:'REVIEW_REQUIRED',observedProviderWeek:state.week,candidate:d};
}

export async function collect(week,request=fetch){
 assert([15,16,17].includes(week),'Select Week 15, 16 or 17');
 const prefix='data-integrity/postseason-editorial/2026-week'+week;
 assert(!existsSync(prefix+'-final.json'),'Final already exists');
 const preview=JSON.parse(readFileSync(prefix+'-preview.json','utf8'));
 const get=async endpoint=>{
  const res=await request(endpoint,{signal:AbortSignal.timeout(20000)});
  assert(res.ok,'Provider error '+res.status);
  return res.json();
 };
 const state=await get(root+'state/nfl');
 if(state.season==='2026'&&state.season_type==='regular'&&Number.isInteger(state.week)&&state.week>=1&&state.week<=week)
  return {status:'NOT_FINAL',week,observedProviderWeek:state.week};
 const [league,matchups,bracket]=await Promise.all([url,url+'/matchups/'+week,url+'/winners_bracket'].map(get));
 return stage({week,state,league,matchups,bracket,preview,observedAt:new Date().toISOString()});
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const packet=await collect(Number(process.argv[2]));
 console.log(JSON.stringify(packet,null,2));
}
