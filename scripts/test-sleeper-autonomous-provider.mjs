import assert from 'node:assert/strict';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
const policy={league:'fixture',year:2026,regularSeasonWeeks:14,rosterIds:[1,2],starterSlots:2,rosterOwners:{1:'one',2:'two'}};
const responses={'state/nfl':{season:'2026',week:15},'league/fixture':{league_id:'fixture',season:'2026',total_rosters:2,settings:{playoff_week_start:15},roster_positions:['QB','RB','BN']},'league/fixture/rosters':[{roster_id:1,owner_id:'a'},{roster_id:2,owner_id:'b'}],'league/fixture/users':[{user_id:'a',username:'one'},{user_id:'b',username:'two'}],'league/fixture/matchups/14':[],'league/fixture/transactions/14':[]};
const setup=(mutate=()=>{},failures=[])=>{
 const fixture=structuredClone(responses);mutate(fixture);
 const calls=[],waits=[];
 const provider=createSleeperProvider({wait:async n=>waits.push(n),fetchImpl:async url=>{
  const key=url.split('/v1/')[1];calls.push(key);
  if(failures.length){const status=failures.shift();if(status)return {ok:false,status}}
  assert(Object.hasOwn(fixture,key),'Unexpected endpoint '+key);
  return {ok:true,json:async()=>structuredClone(fixture[key])};
 }});
 return {provider,calls,waits};
};
let t=setup();assert.equal((await t.provider.observe(policy,14)).status,'OBSERVED');
t=setup(x=>x['state/nfl'].week=14);assert.equal((await t.provider.observe(policy,14)).status,'NOT_FINAL');assert(!t.calls.includes('league/fixture/matchups/14'));
for(const mutate of [x=>x['league/fixture'].settings.playoff_week_start=16,x=>x['league/fixture'].total_rosters=4,x=>x['league/fixture'].roster_positions.push('WR'),x=>x['league/fixture/users'][0].username='changed',x=>x['state/nfl'].season='2027',x=>x['league/fixture/rosters'][1].roster_id=1])await assert.rejects(()=>setup(mutate).provider.observe(policy,14));
t=setup(()=>{},[429,503]);assert.deepEqual(await t.provider.get('state/nfl'),responses['state/nfl']);assert.deepEqual(t.waits,[1000,2000]);
t=setup(()=>{},[404]);await assert.rejects(()=>t.provider.get('state/nfl'));assert.equal(t.calls.length,1);
t=setup(()=>{},[503,503,503]);await assert.rejects(()=>t.provider.get('state/nfl'));assert.equal(t.calls.length,3);
console.log('PASS: Sleeper adapter identity, settings, finality, transient retries and permanent error handling');
