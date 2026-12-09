// Derive immutable season closeout from central SQL, preserving prior archives.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {exportPostseasonFromCentral} from '../platform/central-postseason-evidence.mjs';
import {closeSeason} from '../platform/autonomous-season-rollover.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;
assert(dir&&path.isAbsolute(dir),'Explicit isolated output required');
assert.equal(process.env.GITHUB_ACTIONS,'true');
const install=process.argv.includes('--install');
if(install)assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const policy=read('config/autonomous-league-policy.json');
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let result;
try{
 const postseason=exportPostseasonFromCentral(db).seasons.find(s=>s.year===policy.year);
 const games=db.prepare("SELECT payload FROM matchup WHERE year=? AND stage='regular'").all(policy.year).map(r=>JSON.parse(r.payload));
 games.sort((a,b)=>a.week-b.week||a.home.localeCompare(b.home)||a.away.localeCompare(b.away));
 result=closeSeason({policy,postseason,regularGames:games});
}finally{db.close()}
const target='data-integrity/certified-season-closeout-'+policy.year+'.json';
if(fs.existsSync(target)){
 assert.equal(result.status,'SEASON_CLOSEOUT_CERTIFIED','Existing closeout no longer certifies');
 assert.deepEqual(read(target),result,'Immutable season closeout changed');
}else if(install&&result.status==='SEASON_CLOSEOUT_CERTIFIED'){
 fs.writeFileSync(target,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
}else if(!install&&result.status==='SEASON_CLOSEOUT_CERTIFIED'){
 throw Error('Finalized season is missing its certified closeout archive');
}
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'season-closeout-status.json'),JSON.stringify(result,null,2)+'\n');
console.log('Season closeout: '+result.status);
if(result.status==='SHITTER_TIE_REQUIRES_RESOLUTION')console.log('Commissioner resolution required for tied cumulative punishment result');
