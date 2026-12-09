// Stage successor initialization as replayable evidence, not an active season.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {initializeSuccessorSeason} from '../platform/autonomous-season-initialization.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir&&path.isAbsolute(dir));
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const policy=read('config/autonomous-league-policy.json');
const closeout=read(path.join(dir,'season-closeout-status.json'));
const successor=read(path.join(dir,'successor-status.json'));
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let result;
try{
 const identity=db.prepare('SELECT year,roster,manager FROM identity ORDER BY year,roster').all();
 result=initializeSuccessorSeason({policy,closeout,successor,identity});
}finally{db.close()}
if(result.status==='SUCCESSOR_SEASON_PREPARED'){
 const archive='data-integrity/certified-season-closeout-'+policy.year+'.json';
 assert.deepEqual(read(archive),closeout,'Prior closeout must exist in canonical archive');
 const evidence={schema:'fellas-prepared-season-evidence-v1',closeout,successor,initialization:result};
 // Artifact only until a dedicated rollover release is independently certified.
 fs.writeFileSync(path.join(dir,'prepared-season-evidence.json'),JSON.stringify(evidence,null,2)+'\n');
}
fs.writeFileSync(path.join(dir,'season-initialization-status.json'),JSON.stringify(result,null,2)+'\n');
console.log('Season initialization: '+result.status);
