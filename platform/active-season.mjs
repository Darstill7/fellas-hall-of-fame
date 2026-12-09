// One active-season policy resolver for autonomous processing.
import fs from 'node:fs';
import assert from 'node:assert/strict';
export function validateActiveSeason(policy){
 assert.equal(policy.provider,'sleeper');
 assert(Number.isInteger(policy.year)&&policy.year>=2020);
 assert(typeof policy.league==='string'&&/^\d+$/.test(policy.league));
 assert(Number.isInteger(policy.regularSeasonWeeks)&&policy.regularSeasonWeeks>0);
 assert(Number.isInteger(policy.postseasonWeeks)&&policy.postseasonWeeks>0);
 assert(Array.isArray(policy.rosterIds)&&policy.rosterIds.length%2===0&&policy.rosterIds.length>0);
 assert.equal(new Set(policy.rosterIds).size,policy.rosterIds.length);
 assert(policy.rosterIds.every(r=>Number.isInteger(r)&&r>0));
 assert.deepEqual(Object.keys(policy.rosterOwners).map(Number).sort((a,b)=>a-b),[...policy.rosterIds].sort((a,b)=>a-b));
 assert(Object.values(policy.rosterOwners).every(x=>typeof x==='string'&&x.length>0));
 assert.equal(new Set(Object.values(policy.rosterOwners)).size,policy.rosterIds.length);
 return policy;
}
export function loadActiveSeason({read=p=>JSON.parse(fs.readFileSync(p,'utf8'))}={}){
 return validateActiveSeason(read('config/autonomous-league-policy.json'));
}
export function activeRegularWeek(policy,games){
 const rows=games.filter(g=>g.year===policy.year&&g.stage==='regular');
 const latest=Math.max(0,...rows.map(g=>g.week));
 assert(Number.isInteger(latest)&&latest<=policy.regularSeasonWeeks);
 for(let week=1;week<=latest;week++){
  const round=rows.filter(g=>g.week===week);
  assert.equal(round.length,policy.rosterIds.length/2,'Incomplete active season week '+week);
  const managers=round.flatMap(g=>[g.home,g.away]);
  assert.equal(new Set(managers).size,policy.rosterIds.length,'Duplicate active-season participant');
 }
 return latest;
}
