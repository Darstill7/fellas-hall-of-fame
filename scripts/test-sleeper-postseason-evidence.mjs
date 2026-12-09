import assert from 'node:assert/strict';
import {certifyPostseason,observePostseason} from '../platform/sleeper-postseason-evidence.mjs';
const policy={year:2026,league:'1340027406009761792',regularSeasonWeeks:14,postseasonWeeks:3,playoffTeams:6,rosterIds:[1,2,3,4,5,6,7,8,9,10],starterSlots:9,minObservationGapMs:60000};
const qualifiers=[1,2,3,4,5,6];
const bracket=[{r:1,m:1,t1:3,t2:6,w:3,l:6},{r:1,m:2,t1:4,t2:5,w:4,l:5},{r:2,m:3,t1:1,t2:4,w:1,l:4},{r:2,m:4,t1:2,t2:3,w:2,l:3},{r:3,m:5,t1:1,t2:2,w:1,l:2,p:1},{r:3,m:6,t1:3,t2:4,w:3,l:4,p:3}];
const makeWeek=week=>({week,matchups:policy.rosterIds.map(roster_id=>{
 const points=200-roster_id*10;
 const game=bracket.find(g=>g.r===week-14&&[g.t1,g.t2].includes(roster_id));
 return {roster_id,points,matchup_id:game?.m??null,starters:Array.from({length:9},(_,i)=>String(roster_id*100+i)),starters_points:[points,...Array(8).fill(0)]};
})});
const first={year:2026,league:policy.league,throughWeek:17,providerWeek:18,observedAt:'2026-12-30T12:00:00Z',bracket,weeks:[15,16,17].map(makeWeek)};
const second={...structuredClone(first),observedAt:'2026-12-30T12:01:01Z'};
const input={policy,qualifiers,throughWeek:17,observations:[first,second]};
const result=certifyPostseason(input);
assert.equal(result.status,'CERTIFIED_POSTSEASON');assert.equal(result.projection.champion,1);assert.deepEqual(result.projection.consolation.lowest,[10]);assert.equal(result.lineups.length,30);
const run=mutate=>{const x=structuredClone(input);mutate(x);return certifyPostseason(x)};
for(const mutate of [x=>x.observations[1].providerWeek=17,x=>x.observations[1].observedAt=first.observedAt,x=>x.observations[1].weeks[0].matchups.pop(),x=>x.observations[1].weeks[0].matchups[2].matchup_id=99,x=>x.observations[1].weeks[0].matchups[2].points+=1,x=>x.observations[1].bracket[0].w=6,x=>x.observations[1].bracket.splice(1,1),x=>x.observations[1].weeks[0].matchups[0].starters[0]='99999'])assert.throws(()=>run(mutate));
const partial=structuredClone(input);partial.throughWeek=15;for(const o of partial.observations){o.throughWeek=15;o.weeks=o.weeks.slice(0,1);o.bracket=o.bracket.filter(g=>g.r===1);}
assert.equal(certifyPostseason(partial).projection.champion,null);
const notFinal=await observePostseason({provider:{observe:async()=>({status:'NOT_FINAL',week:15})},policy,throughWeek:15});assert.equal(notFinal.status,'NOT_FINAL');
console.log('PASS: postseason provider evidence, championship and placement separation, complete lineup coverage, stable observations, partial rounds and finality');
