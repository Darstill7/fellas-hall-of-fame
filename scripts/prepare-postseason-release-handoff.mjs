// Adapt independently replayed postseason installations to the shared release
// packaging contract. This is not authorization to publish.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {loadCertifiedPostseason,exportPostseasonFromCentral} from '../platform/central-postseason-evidence.mjs';
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;
assert(dir&&path.isAbsolute(dir));
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const artifact=n=>read(path.join(dir,n));
const write=(n,v)=>fs.writeFileSync(path.join(dir,n),JSON.stringify(v,null,2)+'\n');
const status=artifact('postseason-status.json');
if(['REGULAR_SEASON_INCOMPLETE','NOT_FINAL','POSTSEASON_COMPLETE'].includes(status.status)){
 write('status.json',{status:'NOT_FINAL',reason:status.status,releaseType:'postseason'});
 process.exit(0);
}
assert.equal(status.status,'CERTIFIED_POSTSEASON');
const build=artifact('postseason-build-status.json');
assert.equal(build.status,'POSTSEASON_SHADOW_BUILD_CERTIFIED');
assert.equal(build.publicationEnabled,false);
const policy=read('config/autonomous-league-policy.json'),archive=artifact('postseason-archive.json');
assert.equal(build.year,policy.year);
assert.equal(build.throughWeek,archive.throughWeek);
assert.equal(build.throughWeek,status.throughWeek);
assert.equal(build.evidenceHash,status.evidenceHash);
assert.deepEqual(archive,read('data-integrity/certified-postseason-'+policy.year+'.json'));
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
try{
 const matchups=db.prepare("SELECT payload FROM matchup WHERE year=? AND stage='regular'").all(policy.year).map(r=>JSON.parse(r.payload));
 const identity=db.prepare('SELECT year,roster,manager FROM identity WHERE year=?').all(policy.year);
 const receipt=loadCertifiedPostseason({policy,matchups,identity,archive});
 assert.equal(receipt.evidenceHash,status.evidenceHash);
 assert.equal(receipt.projection.complete,build.complete);
 assert.deepEqual(exportPostseasonFromCentral(db),read('data/fellas-central-current-postseason-v1.json'));
}finally{db.close()}
const common={week:status.throughWeek,evidenceHash:status.evidenceHash,year:policy.year,releaseType:'postseason'};
write('status.json',{...common,status:'CERTIFIED_INPUT'});
write('build-status.json',{...common,status:'SHADOW_BUILD_CERTIFIED'});
write('reconciliation.json',{...common,status:'IMPORT_INPUT_READY'});
console.log('PASS: certified postseason installation mapped to shared immutable release packaging contract');
