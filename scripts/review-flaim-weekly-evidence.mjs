// Review-only adapter. Never write to canonical paths or claim direct Sleeper provenance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
import {rosterNames,prepareWeeklyEvidence,paths} from './prepare-weekly-domain-evidence.mjs';
export function adaptFlaim(o, nextWeekEvidence){
 assert.equal(o.schema,'fellas-independent-flaim-weekly-observation-v1');
 assert.equal(o.status,'REVIEW_REQUIRED');
 const {year,week}=o,league=o.matchups.leagueId;
 assert.equal(league,'1340027406009761792');assert.equal(year,2026);
 assert.equal(o.matchups.week,week);assert.equal(o.transactions.league_id,league);
 assert.equal(o.transactions.season_year,year);
 assert.equal(o.transactions.window.mode,'explicit_week');assert.deepEqual(o.transactions.window.weeks,[week]);
 assert.equal(o.transactions.count,o.transactions.transactions.length);
 assert.equal(o.transactions.window.returned_rows,o.transactions.count);
 assert(!o.transactions.limitations,'Transaction coverage limitations require review');
 // A subsequent observed provider week is required; never infer progression from the calendar.
 assert.equal(nextWeekEvidence.leagueId,league);assert.equal(nextWeekEvidence.week,week+1);
 assert.equal(nextWeekEvidence.matchups.length,5);
 const matchups=[],players={},ids=new Set(),games=[];
 const put=p=>{assert(p.id&&p.name&&p.position);players[p.id]??={full_name:p.name,position:p.position};};
 for(const g of o.matchups.matchups){
  assert.equal(g.status,'final');assert(!ids.has(g.matchupId));ids.add(g.matchupId);
  const sides=[g.home,g.away];for(const t of sides){
   t.starters.forEach(put);
   matchups.push({roster_id:t.rosterId,points:t.points,starters:t.starters.map(p=>p.id),starters_points:t.starters.map(p=>p.points)});
  }
  const [h,a]=sides;const winner=h.points>a.points?'HOME':h.points<a.points?'AWAY':'TIE';
  assert.equal(g.winner,winner.toLowerCase());
  games.push({year,week,stage:'regular',era:'Sleeper',source:'flaim_normalized_sleeper_week_'+week,home:rosterNames.get(h.rosterId),away:rosterNames.get(a.rosterId),homeScore:h.points,awayScore:a.points,winner,margin:Math.round(Math.abs(h.points-a.points)*100)/100});
 }
 const transactions=o.transactions.transactions.map(t=>{
  assert.equal(t.week,week);assert.equal(t.team_ids.length,1,'Multi-party receipt requires explicit side allocations');
  assert.notEqual(t.type,'trade','Trade requires explicit side allocations');
  [...t.players_added,...t.players_dropped].forEach(put);
  const owner=Number(t.team_ids[0]),map=ps=>Object.fromEntries(ps.map(p=>[p.id,owner]));
  return {transaction_id:t.transaction_id,type:t.type,status:t.status,roster_ids:[owner],adds:map(t.players_added),drops:map(t.players_dropped),status_updated:t.timestamp,settings:t.type==='waiver'?{waiver_bid:t.faab_bid}:{}};
 });
 const candidate={year,week,league,status:'REVIEW_REQUIRED',matchupCount:games.length,games,source:'Flaim normalized Sleeper observations'};
 const domain=buildWeeklyEvidence({league,year,week,providerWeek:nextWeekEvidence.week,matchups,transactions,players,rosterNames,games});
 // Existing normalizer emits a direct API label. Explicitly correct that label before returning.
 domain.source='Flaim normalized Sleeper observations; reconstructed wire-compatible fields';
 return {status:'REVIEW_ONLY',candidate,domain};
}
if(process.argv[1]&&import.meta.url===new URL('file:'+process.argv[1]).href){
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const [observation,nextWeek]=process.argv.slice(2);
 assert(observation&&nextWeek,'Provide archived Flaim observation and subsequent-week provider receipt');
 const result=adaptFlaim(read(observation),read(nextWeek));
 // Existing historical consistency checks, without writing any files.
 const projections=prepareWeeklyEvidence(result.candidate,result.domain,read);
 console.log(JSON.stringify({status:'REVIEW_ONLY',games:result.candidate.games.length,teams:result.domain.starterWeek.teams.length,transactions:result.domain.transactionWindow.count,waivers:result.domain.waiverReceipts.length,validatedDomains:Object.keys(projections),productionWrites:0},null,2));
}
