import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {loadActiveSeason} from '../platform/active-season.mjs';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {projectCurrentRosters} from '../platform/current-roster-projection.mjs';
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir&&path.isAbsolute(dir));
const policy=loadActiveSeason(),provider=createSleeperProvider(),base='league/'+policy.league;
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let identity;try{identity=db.prepare('SELECT year,roster,manager FROM identity WHERE year=?').all(policy.year)}finally{db.close()}
const players=await provider.get('players/nfl');
async function observe(){
 const [state,config,users,rosters]=await Promise.all([provider.get('state/nfl'),provider.get(base),provider.get(base+'/users'),provider.get(base+'/rosters')]);
 assert.equal(String(state.season),String(policy.year));
 return projectCurrentRosters({policy,identity,config,users,rosters,players,week:Number(state.week),observedAt:new Date().toISOString()});
}
const first=await observe();await new Promise(r=>setTimeout(r,61000));const second=await observe();
assert.deepEqual({...first,collectedAt:second.collectedAt},second,'Current roster observation changed; retry required');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'current-rosters-v1.json'),JSON.stringify(second,null,2)+'\n');
console.log('PASS: current roster ownership independently observed for '+second.teams.length+' teams; no publication');
