// Independently observed current roster state; never alters finalized matchup facts.
import assert from 'node:assert/strict';
export function projectCurrentRosters({policy,identity,config,users,rosters,players,week,observedAt}){
 assert.equal(String(config.league_id),policy.league);
 assert.equal(String(config.season),String(policy.year));
 assert.equal(config.total_rosters,policy.rosterIds.length);
 assert(Number.isInteger(week)&&week>=1&&week<=18);
 assert(Number.isFinite(Date.parse(observedAt)));
 const slots=config.roster_positions.filter(x=>!['BN','IR','TAXI'].includes(x));
 assert.equal(slots.length,policy.starterSlots);
 const byOwner=new Map(users.map(u=>[String(u.user_id),u]));
 const names=new Map(identity.filter(r=>r.year===policy.year).map(r=>[Number(r.roster),r.manager]));
 assert.equal(names.size,policy.rosterIds.length);
 assert.equal(rosters.length,names.size);
 assert.deepEqual(rosters.map(r=>r.roster_id).sort((a,b)=>a-b),[...policy.rosterIds].sort((a,b)=>a-b));
 const seen=new Set();
 const player=id=>{
  if(id==='0')return {id:'0',name:'Empty slot',position:'',team:''};
  const p=players[id];assert(p,'Missing player metadata '+id);
  return {id,name:p.full_name??[p.first_name,p.last_name].filter(Boolean).join(' '),position:p.position??'',team:p.team??'',...(p.injury_status?{status:p.injury_status}:{})};
 };
 const teams=rosters.slice().sort((a,b)=>a.roster_id-b.roster_id).map(r=>{
  const owner=byOwner.get(String(r.owner_id));
  assert.equal(String(owner?.username||owner?.display_name||'').toLowerCase(),policy.rosterOwners[r.roster_id]);
  const all=(r.players??[]).map(String);
  assert.equal(new Set(all).size,all.length);
  for(const id of all){assert(id!=='0'&&!seen.has(id),'Duplicate ownership '+id);seen.add(id)}
  const starters=(r.starters??[]).map(String),reserve=(r.reserve??[]).map(String),taxi=(r.taxi??[]).map(String);
  assert.equal(starters.length,slots.length);
  const occupied=[...starters.filter(id=>id!=='0'),...reserve,...taxi];
  assert.equal(new Set(occupied).size,occupied.length,'Overlapping roster groups');
  assert(occupied.every(id=>all.includes(id)),'Roster group missing from ownership');
  return {manager:names.get(r.roster_id),rosterId:r.roster_id,teamName:owner.metadata?.team_name||owner.display_name||owner.username,startersWeek:week,starters:starters.map(player),bench:all.filter(id=>!occupied.includes(id)).sort().map(player),reserve:reserve.map(player),taxi:taxi.map(player)};
 });
 return {schemaVersion:1,source:'Sleeper API',leagueId:policy.league,season:policy.year,collectedAt:observedAt,collectionType:'automatic-current-roster',slots,teams};
}
