import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {stage,collect} from './stage-2026-playoff-results.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
const preview=JSON.parse(readFileSync('data-integrity/postseason-editorial/2026-week15-preview.json','utf8'));
const league={league_id:preview.league,season:'2026',sport:'nfl',settings:{playoff_week_start:15,playoff_teams:6}};
const roster=name=>[...rosterNames].find(([,n])=>n===name)[0];
const clock={season:'2026',season_type:'regular',week:15};
let calls=0;
// Keep the live-week test independent of previously published finals.
const cwd=process.cwd(),temp=mkdtempSync(join(tmpdir(),'week15-replay-'));
try{
 const dir='data-integrity/postseason-editorial';
 mkdirSync(join(temp,dir),{recursive:true});
 copyFileSync(dir+'/2026-week15-preview.json',join(temp,dir,'2026-week15-preview.json'));
 process.chdir(temp);
 const live=await collect(15,async endpoint=>{
 assert(endpoint.endsWith('/state/nfl'));
 calls++;return {ok:true,json:async()=>clock};
});
assert.equal(live.status,'NOT_FINAL');
assert.equal(calls,1);
}finally{process.chdir(cwd);rmSync(temp,{recursive:true,force:true})}
const reject=(base,change,pattern)=>{
 const copy=structuredClone(base);
 change(copy);
 assert.throws(()=>stage(copy),pattern);
};
for(const week of [15,16,17]){
 const pairs=week===15?[['Stilly','Tony'],['JMid','Birch']]:week===16?[['Mitch','Stilly'],['Stew','JMid']]:[['Mitch','Stew']];
 preview.week=week;
 preview.round=['opening','semifinal','final'][week-15];
 if(week>15)preview.byes=[];
 preview.titleGames=pairs.map(([home,away])=>({home,away}));
 const bracket=pairs.map(([a,b])=>({r:week-14,t1:roster(a),t2:roster(b),w:roster(a)}));
 const matchups=[...rosterNames].map(([roster_id,name])=>{
  const i=pairs.findIndex(p=>p.includes(name));
  const points=i<0?0:pairs[i][0]===name?108.02:101;
  return {roster_id,matchup_id:i<0?null:i+1,points,
   starters:Array.from({length:9},(_,j)=>roster_id+'-'+j),starters_points:[points,...Array(8).fill(0)]};
 });
 const base={week,state:{...clock,week:week+1},league,matchups,bracket,preview,observedAt:'2027-01-20T00:00:00Z'};
 const result=stage(base);
 assert.equal(result.status,'REVIEW_REQUIRED');
 assert.deepEqual(result.candidate.titleGames.map(g=>g.winner),pairs.map(p=>p[0]));
 assert(result.candidate.shitterBowl.every(row=>row.weeks.length===week-14&&row.cumulativePoints===0));
 assert.equal(preview.status,'preview');
 reject(base,b=>b.state.week=week,/NOT_FINAL/);
 reject(base,b=>b.league.league_id='other',assert.AssertionError);
 reject(base,b=>b.bracket[0].w=null,/Unconfirmed/);
 reject(base,b=>b.bracket=[],/ambiguous/);
 reject(base,b=>b.matchups.push(b.matchups[0]),/repeated/);
 reject(base,b=>b.matchups.find(x=>x.roster_id===8).points=1,/Starter total/);
 reject(base,b=>b.matchups.find(x=>x.roster_id===8).custom_points=0,/adjustment/);
 reject(base,b=>b.matchups=b.matchups.filter(x=>x.roster_id!==8),/Missing score/);
 reject(base,b=>{const row=b.matchups.find(x=>x.roster_id===bracket[0].t1);row.points=row.starters_points[0]=101},/Tied/);
 preview.priorRounds.push({week,games:result.candidate.titleGames});
 preview.shitterBowl=result.candidate.shitterBowl;
}
console.log('PASS live cutoff, all three rounds, review-only output and invalid inputs');
