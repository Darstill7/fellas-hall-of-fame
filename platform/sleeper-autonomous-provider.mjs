// Read-only provider adapter; caller controls persistence and release.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
export function createSleeperProvider({fetchImpl=fetch,wait=sleep,attempts=3,timeoutMs=25000}={}){
 async function get(path){
  for(let n=1;n<=attempts;n++){
   try{
    const r=await fetchImpl('https://api.sleeper.app/v1/'+path,{signal:AbortSignal.timeout(timeoutMs)});
    if(!r.ok){const e=Error('Sleeper '+path+' HTTP '+r.status);e.permanent=r.status>=400&&r.status<500&&r.status!==429&&r.status!==408;throw e}
    return await r.json();
   }catch(e){if(e.permanent||n===attempts)throw e;await wait(1000*2**(n-1))}
  }
 }
 async function observe(policy,week){
  const {league,year,rosterOwners,rosterIds}=policy;
  const [state,config,rosters,users]=await Promise.all([get('state/nfl'),get('league/'+league),get('league/'+league+'/rosters'),get('league/'+league+'/users')]);
  assert.equal(String(state.season),String(year),'Season rollover requires certification');
  assert.equal(String(config.league_id),league,'Wrong league');
  assert.equal(String(config.season),String(year),'Wrong league season');
  assert.equal(config.settings?.playoff_week_start,policy.regularSeasonWeeks+1,'League playoff settings changed');
  assert.equal(config.total_rosters,rosterIds.length,'League size changed');
  assert.equal(config.roster_positions?.filter(x=>!['BN','IR','TAXI'].includes(x)).length,policy.starterSlots,'Starter configuration changed');
  const byId=new Map(users.map(u=>[u.user_id,String(u.username||u.display_name||'').toLowerCase()]));
  assert.equal(rosters.length,rosterIds.length,'Roster count changed');
  assert.equal(new Set(rosters.map(r=>r.roster_id)).size,rosterIds.length,'Duplicate roster');
  assert(rosters.every(r=>rosterIds.includes(r.roster_id)&&byId.get(r.owner_id)===rosterOwners[r.roster_id]),'Roster identity changed');
  if(Number(state.week)<=week)return {status:'NOT_FINAL',week,providerWeek:Number(state.week)};
  const [matchups,transactions]=await Promise.all([get('league/'+league+'/matchups/'+week),get('league/'+league+'/transactions/'+week)]);
  return {status:'OBSERVED',league,year,week,providerWeek:Number(state.week),observedAt:new Date().toISOString(),matchups,transactions};
 }
 return {get,observe};
}
