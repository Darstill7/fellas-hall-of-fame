import assert from 'node:assert/strict';
import {certifyWeeklyObservations as certify} from '../platform/autonomous-weekly-certification.mjs';
const policy={league:'fixture',year:2026,regularSeasonWeeks:14,rosterIds:[1,2,3,4],starterSlots:2,minObservationGapMs:60000};
const matchups=[1,2,3,4].map(id=>({roster_id:id,matchup_id:Math.ceil(id/2),points:id+1,starters:['p'+id,'q'+id],starters_points:[id,1]}));
const fixture={policy,previousWeek:13,observations:[{league:'fixture',year:2026,week:14,providerWeek:15,observedAt:'2026-12-15T10:00:00Z',matchups,transactions:[{transaction_id:'x',status:'complete',adds:{p:1}}]},{league:'fixture',year:2026,week:14,providerWeek:15,observedAt:'2026-12-15T10:02:00Z',matchups:structuredClone(matchups),transactions:[{transaction_id:'x',status:'complete',adds:{p:1}}]}]};
const run=mutate=>{const x=structuredClone(fixture);mutate(x);return certify(x)};
assert.equal(certify(fixture).status,'CERTIFIED_INPUT');
assert.equal(run(x=>x.previousWeek=14).status,'POSTSEASON_REQUIRED');
assert.equal(run(x=>x.observations[1].matchups.reverse()).evidenceHash,certify(fixture).evidenceHash);
for(const mutate of [
 x=>x.observations[1].providerWeek=14,
 x=>x.observations[1].observedAt=x.observations[0].observedAt,
 x=>x.observations[1].league='wrong',
 x=>x.observations[1].matchups.pop(),
 x=>x.observations[1].matchups[1].roster_id=1,
 x=>x.observations[1].matchups[1].matchup_id=2,
 x=>x.observations[1].matchups[1].points=99,
 x=>{x.observations[1].matchups[1].points=4;x.observations[1].matchups[1].starters_points=[3,1]},
 x=>x.observations[1].transactions[0].adds.p=2,
 x=>x.observations[1].transactions.push(x.observations[1].transactions[0]),
 x=>delete x.observations[1].transactions,
 x=>x.observations[1].matchups[1].starters[1]='0'
])assert.throws(()=>run(mutate));
console.log('PASS: autonomous input certification, stable observations, fail-closed discrepancies and postseason boundary');
