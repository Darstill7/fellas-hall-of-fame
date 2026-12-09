import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {loadActiveSeason} from '../platform/active-season.mjs';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {projectLiveTransactions,mergeLiveAcquisitions} from '../platform/live-transaction-projection.mjs';
import {projectLiveFaab} from '../platform/live-faab-projection.mjs';
import {projectCurrentRosters} from '../platform/current-roster-projection.mjs';
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir&&path.isAbsolute(dir));
const policy=loadActiveSeason(),provider=createSleeperProvider(),base='league/'+policy.league;
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let identity;try{identity=db.prepare('SELECT year,roster,manager FROM identity WHERE year=?').all(policy.year)}finally{db.close()}
const players=await provider.get('players/nfl');
async function observe(){
 const [state,config,users,rosters]=await Promise.all([provider.get('state/nfl'),provider.get(base),provider.get(base+'/users'),provider.get(base+'/rosters')]);
 assert.equal(String(state.season),String(policy.year));
 const week=Number(state.week),observedAt=new Date().toISOString();
 const weeks=week===1?[1]:[week-1,week];
 const windows=await Promise.all(weeks.map(async week=>({week,transactions:await provider.get(base+'/transactions/'+week)})));
 const roster=projectCurrentRosters({policy,identity,config,users,rosters,players,week,observedAt});
 const transactions=projectLiveTransactions({policy,identity,windows,players,observedAt,currentWeek:week});
 const faab=projectLiveFaab({policy,identity,config,rosters,observedAt});
 const ids=new Set([...rosters.flatMap(r=>r.players??[]),...windows.flatMap(w=>w.transactions.flatMap(t=>Object.keys(t.adds??{})))]);
 const playerEvidence=Object.fromEntries([...ids].sort().filter(id=>players[id]).map(id=>[id,players[id]]));
 return {roster,transactions,faab,raw:{config:{league_id:config.league_id,season:config.season,total_rosters:config.total_rosters,roster_positions:config.roster_positions,settings:{waiver_budget:config.settings.waiver_budget}},users:users.map(u=>({user_id:u.user_id,username:u.username,display_name:u.display_name,metadata:{team_name:u.metadata?.team_name}})),rosters:rosters.map(r=>({roster_id:r.roster_id,owner_id:r.owner_id,players:r.players,starters:r.starters,reserve:r.reserve,taxi:r.taxi,settings:{waiver_budget_used:r.settings?.waiver_budget_used}})),windows,players:playerEvidence,week,observedAt}};
}
const first=await observe();await new Promise(r=>setTimeout(r,61000));const second=await observe();
assert.deepEqual({...first.roster,collectedAt:second.roster.collectedAt},second.roster,'Current roster observation changed; retry required');
assert.deepEqual({...first.transactions,observedAt:second.transactions.observedAt},second.transactions,'Live transactions changed; retry required');
assert.deepEqual({...first.faab,observedAt:second.faab.observedAt},second.faab,'Live FAAB changed; retry required');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'current-rosters-v1.json'),JSON.stringify(second.roster,null,2)+'\n');
fs.writeFileSync(path.join(dir,'live-observation-archive.json'),JSON.stringify({schema:'fellas-live-observation-archive-v1',year:policy.year,league:policy.league,observations:[first.raw,second.raw]},null,2)+'\n');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const supplement=mergeLiveAcquisitions({prior:read('data/keeper-live-acquisition-evidence-v1.json'),observation:second.transactions,canonical:read('data/fellas-central-acquisition-receipts-v1.json')});
for(const [name,value] of [['live-faab.json',second.faab],['live-transactions.json',second.transactions],['keeper-live-acquisition-evidence-v1.json',supplement]])fs.writeFileSync(path.join(dir,name),JSON.stringify(value,null,2)+'\n');
console.log('PASS: stable live ownership for '+second.roster.teams.length+' teams and '+second.transactions.rows.length+' completed transactions; no publication');
