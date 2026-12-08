// Provider-neutral certification boundary. No filesystem writes or publication.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cents=x=>{assert(Number.isFinite(x),'Nonfinite score');return Math.round(x*100)};
export function certifyWeeklyObservations({policy,previousWeek,observations}){
 const {league,year,regularSeasonWeeks,rosterIds,starterSlots,minObservationGapMs}=policy;
 assert(Number.isInteger(previousWeek)&&previousWeek>=0&&previousWeek<=regularSeasonWeeks,'Invalid canonical cutoff');
 assert(Array.isArray(rosterIds)&&rosterIds.length%2===0&&new Set(rosterIds).size===rosterIds.length,'Invalid league roster configuration');
 assert(Number.isInteger(starterSlots)&&starterSlots>0,'Invalid starter configuration');
 assert(Number.isFinite(minObservationGapMs)&&minObservationGapMs>0,'Invalid observation interval');
 const week=previousWeek+1;
 if(week>regularSeasonWeeks)return {status:'POSTSEASON_REQUIRED',year,week};
 assert(Array.isArray(observations)&&observations.length===2,'Two observations required');
 function normalize(o){
  assert.equal(o.league,league);assert.equal(o.year,year);assert.equal(o.week,week);
  assert(Number.isInteger(o.providerWeek)&&o.providerWeek>week,'Provider has not advanced beyond target week');
  assert(Number.isFinite(Date.parse(o.observedAt)),'Missing observation timestamp');
  assert(Array.isArray(o.matchups)&&o.matchups.length===rosterIds.length,'Incomplete matchup window');
  assert(Array.isArray(o.transactions),'Missing transaction window');
  const seen=new Set(),groups=new Map();
  const teams=o.matchups.map(r=>{
   assert(rosterIds.includes(r.roster_id)&&!seen.has(r.roster_id),'Unknown or duplicate roster');seen.add(r.roster_id);
   assert(Number.isInteger(r.matchup_id)&&r.matchup_id>0,'Missing matchup pairing');
   groups.set(r.matchup_id,(groups.get(r.matchup_id)||0)+1);
   assert(Array.isArray(r.starters)&&Array.isArray(r.starters_points)&&r.starters.length===starterSlots&&r.starters_points.length===starterSlots,'Incomplete lineup');
   const starters=r.starters.map((id,i)=>[String(id),cents(r.starters_points[i])]);
   const active=starters.filter(([id])=>id!=='0');
   assert.equal(new Set(active.map(([id])=>id)).size,active.length,'Duplicate starter');
   assert(starters.every(([id,p])=>id!=='0'||p===0),'Nonzero empty slot');
   assert.equal(starters.reduce((sum,[,p])=>sum+p,0),cents(r.points),'Starter score mismatch');
   return {roster:r.roster_id,matchup:r.matchup_id,score:cents(r.points),starters};
  }).sort((a,b)=>a.roster-b.roster);
  assert.equal(groups.size,rosterIds.length/2,'Wrong matchup count');
  assert([...groups.values()].every(n=>n===2),'Invalid matchup pairing');
  const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
  const ids=new Set();
  const transactions=o.transactions.map(t=>{assert(typeof t.transaction_id==='string'&&t.transaction_id&&!ids.has(t.transaction_id),'Missing or duplicate transaction ID');ids.add(t.transaction_id);return stable(t)}).sort((a,b)=>a.transaction_id.localeCompare(b.transaction_id));
  return {teams,transactions};
 }
 const [a,b]=observations;
 assert(Date.parse(b.observedAt)-Date.parse(a.observedAt)>=minObservationGapMs,'Observations too close together');
 const first=normalize(a),second=normalize(b);
 assert.deepEqual(first,second,'Provider observations disagree; retain last certified release');
 return {status:'CERTIFIED_INPUT',year,week,league,teamCount:second.teams.length,transactionCount:second.transactions.length,evidenceHash:hash(second),observedAt:[a.observedAt,b.observedAt]};
}
