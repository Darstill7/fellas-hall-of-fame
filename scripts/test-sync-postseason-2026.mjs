import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plan} from './sync-postseason-2026.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

const opening=JSON.parse(readFileSync('data-integrity/postseason-editorial/2026-week15-preview.json'));
const league={league_id:opening.league,season:'2026',sport:'nfl',settings:{playoff_week_start:15,playoff_teams:6}};
const state={season:'2026',season_type:'regular',week:15};
const pairs={15:[[1,7],[2,10]],16:[[6,2],[4,1]],17:[[6,4]]};
const bracket=[],rows={};
for(const [week,games] of Object.entries(pairs)){
 for(const [t1,t2] of games)bracket.push({r:Number(week)-14,t1,t2,w:t1});
 rows[week]=[...rosterNames.keys()].map(roster_id=>{
  const i=games.findIndex(pair=>pair.includes(roster_id));
  const points=i<0?roster_id:games[i][0]===roster_id?99.33:93;
  return {roster_id,points,matchup_id:i<0?null:i+1,starters:Array.from({length:9},(_,j)=>roster_id+'-'+j),
   starters_points:[points,...Array(8).fill(0)]};
 });
}
const saved=new Map([['15preview',opening]]);
const get=async url=>url.endsWith('state/nfl')?state:url.endsWith('winners_bracket')?bracket:
 url.includes('/matchups/')?rows[url.split('/').pop()]:league;
const run=()=>plan(get,(week,status)=>saved.get(week+status),'2027-01-10T00:00:00Z');
const save=batch=>batch.changes.forEach(d=>saved.set(d.week+d.status,d));
assert.deepEqual(await run(),{status:'NOT_FINAL',changes:[]});
state.week=16;
const delayed=rows[16];rows[16]=[];
const first=await run();
assert.equal(first.status,'PAIRINGS_PENDING');
assert.equal(first.changes.length,1);
save(first);
assert.equal((await run()).changes.length,0);
rows[16]=delayed;
rows[16][5].matchup_id=5;
await assert.rejects(run,/disagrees/);
rows[16][5].matchup_id=1;
const semi=await run();
assert.deepEqual(semi.changes.map(d=>[d.week,d.status]),[[16,'preview']]);
save(semi);
rows[15][0].points=rows[15][0].starters_points[0]=100;
await assert.rejects(run,/Prior result changed/);
rows[15][0].points=rows[15][0].starters_points[0]=99.33;
state.week=17;
const semiGame=bracket.find(g=>g.r===2);
semiGame.w=null;
const pending=await run();
assert.equal(pending.status,'BRACKET_PENDING');
assert.equal(pending.week,16);
assert.deepEqual(pending.changes,[]);
semiGame.w=semiGame.t2;
await assert.rejects(run,/Unconfirmed bracket winner/);
semiGame.w=String(semiGame.t1);
semiGame.l=semiGame.t1;
await assert.rejects(run,/Contradictory bracket loser/);
semiGame.l=semiGame.t2;
const next=await run();
assert.deepEqual(next.changes.map(d=>[d.week,d.status]),[[16,'final'],[17,'preview']]);
save(next);
state.week=18;
rows[17][4].points=rows[17][4].starters_points[0]=-1;
await assert.rejects(run,/Tied Shitter/);
rows[17][4].points=rows[17][4].starters_points[0]=5;
const last=await run();
assert.equal(last.changes[0].titleGames[0].winner,'Mitch');
save(last);
assert.deepEqual(await run(),{status:'POSTSEASON_COMPLETE',changes:[]});
saved.clear();saved.set('15preview',opening);
assert.equal((await run()).changes.length,5);
console.log('PASS rollover, delayed bracket, correction hold, cumulative tie, repeat and catch-up');
