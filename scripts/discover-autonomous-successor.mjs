// Discover the successor via the existing verified league members.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {assessSuccessor} from '../platform/autonomous-season-rollover.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir&&path.isAbsolute(dir));
assert.equal(process.env.GITHUB_ACTIONS,'true');
const policy=read('config/autonomous-league-policy.json');
const file=path.join(dir,'season-closeout-status.json');
const closeout=read(file);
let result={status:'PRIOR_SEASON_NOT_CLOSED'};
if(closeout.status==='SEASON_CLOSEOUT_CERTIFIED'){
 const provider=createSleeperProvider();
 const previous=await provider.get('league/'+policy.league);
 assert.equal(String(previous.league_id),policy.league);
 const users=await provider.get('league/'+policy.league+'/users');
 const owners=new Set(Object.values(policy.rosterOwners));
 const members=users.filter(u=>owners.has(String(u.username||u.display_name||'').toLowerCase()));
 assert.equal(members.length,owners.size,'Prior league membership unavailable');
 const listings=await Promise.all(members.map(u=>provider.get('user/'+u.user_id+'/leagues/nfl/'+(policy.year+1))));
 const ids=[...new Set(listings.flat().filter(l=>String(l.previous_league_id)===policy.league).map(l=>l.league_id))];
 assert(ids.length<=1,'Multiple successor leagues require resolution');
 if(!ids.length)result=assessSuccessor({policy,closeout,league:null});
 else{
  const id=ids[0];
  const [league,rosters,users]=await Promise.all([provider.get('league/'+id),provider.get('league/'+id+'/rosters'),provider.get('league/'+id+'/users')]);
  result=assessSuccessor({policy,closeout,league,rosters,users});
 }
}
fs.writeFileSync(path.join(dir,'successor-status.json'),JSON.stringify(result,null,2)+'\n');
console.log('Successor discovery: '+result.status);
