// Read-only collection. Archive only replayable, independently certified postseason observations.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import {createSleeperProvider} from '../platform/sleeper-autonomous-provider.mjs';
import {observePostseason,certifyPostseason} from '../platform/sleeper-postseason-evidence.mjs';
import {derivePostseasonSeeds} from '../platform/central-postseason-evidence.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const policy=read('config/autonomous-league-policy.json');
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir,'Explicit isolated output directory required');
fs.mkdirSync(dir,{recursive:true});
const write=(name,x)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(x,null,2)+'\n');
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let matchups,identity;
try{
 matchups=db.prepare("SELECT payload FROM matchup WHERE year=? AND stage='regular'").all(policy.year).map(r=>JSON.parse(r.payload));
 identity=db.prepare('SELECT year,roster,manager FROM identity WHERE year=?').all(policy.year);
}finally{db.close()}
const expected=policy.regularSeasonWeeks*policy.rosterIds.length/2;
if(matchups.length<expected){write('postseason-status.json',{status:'REGULAR_SEASON_INCOMPLETE',games:matchups.length,expected});process.exit(0)}
const qualifiers=derivePostseasonSeeds({policy,matchups,identity});
const archivePath='data-integrity/certified-postseason-'+policy.year+'.json';
const prior=fs.existsSync(archivePath)?read(archivePath):null;
const next=(prior?.throughWeek??policy.regularSeasonWeeks)+1;
if(next>policy.regularSeasonWeeks+policy.postseasonWeeks){write('postseason-status.json',{status:'POSTSEASON_COMPLETE',throughWeek:next-1});process.exit(0)}
const provider=createSleeperProvider();
const a=await observePostseason({provider,policy,throughWeek:next});
if(a.status==='NOT_FINAL'){write('postseason-status.json',a);process.exit(0)}
await sleep(policy.minObservationGapMs+1000);
const b=await observePostseason({provider,policy,throughWeek:next});
const observations=[a,b];
const receipt=certifyPostseason({policy,qualifiers,throughWeek:next,observations});
if(prior){
 const old=prior.receipt;
 assert.deepEqual(receipt.weeklyScores.filter(r=>r.week<=prior.throughWeek),old.weeklyScores,'Previously finalized postseason score changed');
 assert.deepEqual(receipt.lineups.filter(r=>r.week<=prior.throughWeek),old.lineups,'Previously finalized postseason lineup changed');
 assert.deepEqual(receipt.projection.games.filter(r=>r.week<=prior.throughWeek),old.projection.games,'Previously finalized bracket result changed');
}
const archive={schema:'fellas-postseason-observation-archive-v1',year:policy.year,league:policy.league,qualifiers,throughWeek:next,observations,receipt};
write('postseason-archive.json',archive);write('postseason-status.json',{status:'CERTIFIED_POSTSEASON',throughWeek:next,evidenceHash:receipt.evidenceHash});
console.log('POSTSEASON CERTIFIED '+JSON.stringify({throughWeek:next,evidenceHash:receipt.evidenceHash}));
