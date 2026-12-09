// Install a certified postseason round only into a disposable CI checkout.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {loadCertifiedPostseason,exportPostseasonFromCentral} from '../platform/central-postseason-evidence.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir&&path.isAbsolute(dir));
const status=read(path.join(dir,'postseason-status.json'));
if(['REGULAR_SEASON_INCOMPLETE','NOT_FINAL','POSTSEASON_COMPLETE'].includes(status.status)){console.log('No eligible postseason import: '+status.status);process.exit(0)}
assert.equal(status.status,'CERTIFIED_POSTSEASON');
const policy=read('config/autonomous-league-policy.json');
const archive=read(path.join(dir,'postseason-archive.json'));
assert.equal(archive.throughWeek,status.throughWeek);
assert.equal(archive.receipt.evidenceHash,status.evidenceHash);
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let matchups,identity;
try{
 matchups=db.prepare("SELECT payload FROM matchup WHERE year=? AND stage='regular'").all(policy.year).map(r=>JSON.parse(r.payload));
 identity=db.prepare('SELECT year,roster,manager FROM identity WHERE year=?').all(policy.year);
}finally{db.close()}
const verified=loadCertifiedPostseason({policy,matchups,identity,archive});
const target='data-integrity/certified-postseason-'+policy.year+'.json';
const old=fs.existsSync(target)?read(target):null;
assert.equal(archive.throughWeek,(old?.throughWeek??policy.regularSeasonWeeks)+1);
if(old){
 const prior=loadCertifiedPostseason({policy,matchups,identity,archive:old});
 for(const k of ['weeklyScores','lineups'])assert.deepEqual(verified[k].filter(r=>r.week<=old.throughWeek),prior[k]);
 assert.deepEqual(verified.projection.games.filter(g=>g.week<=old.throughWeek),prior.projection.games);
}
const protectedFiles=['data/unified_record_book_2016_2026.json','data/fellas-central-matchups-v1.json','data/postseason_records_verified_v1.json'];
const protectedBefore=protectedFiles.map(p=>fs.readFileSync(p));
const outputs=[target,'data/fellas-central-current-postseason-v1.json','data/fellas-central-postseason-records-v1.json','data/fellas-central-season-guide-v1.json'];
const before=new Map(outputs.map(p=>[p,fs.existsSync(p)?fs.readFileSync(p):null]));
const run=(p,args=[])=>execFileSync(process.execPath,[p,...args],{stdio:'inherit'});
try{
 fs.writeFileSync(target,JSON.stringify(archive,null,2)+'\n');
 run('platform/build-fellas-central-db.mjs');
 for(const name of ['current-postseason','postseason-records','season-guide']){
  run('platform/export-fellas-'+name+'.mjs');
  run('platform/export-fellas-'+name+'.mjs',['--check']);
 }
 for(const [i,p] of protectedFiles.entries())assert.deepEqual(fs.readFileSync(p),protectedBefore[i],'Protected history changed '+p);
 const fresh=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
 try{
  const projection=exportPostseasonFromCentral(fresh),current=projection.seasons.find(s=>s.year===policy.year);
  assert.equal(current.throughWeek,archive.throughWeek);
  assert.equal(current.evidenceHash,status.evidenceHash);
  assert.equal(current.complete,verified.projection.complete);
  assert.deepEqual(read('data/fellas-central-current-postseason-v1.json'),projection);
 }finally{fresh.close()}
 fs.writeFileSync(path.join(dir,'postseason-build-status.json'),JSON.stringify({status:'POSTSEASON_SHADOW_BUILD_CERTIFIED',year:policy.year,throughWeek:archive.throughWeek,evidenceHash:status.evidenceHash,complete:verified.projection.complete,publicationEnabled:false},null,2)+'\n');
 console.log('PASS: certified postseason round installed into isolated central projections');
}catch(e){
 for(const [p,bytes] of before)if(bytes===null)fs.rmSync(p,{force:true});else fs.writeFileSync(p,bytes);
 throw e;
}
