// Install only inside a disposable shadow checkout and prove scoring history remains unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {loadActiveSeason} from '../platform/active-season.mjs';
import {replayLiveObservation} from '../platform/central-live-observation.mjs';
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir&&path.isAbsolute(dir));
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const policy=loadActiveSeason();
const archive=read(path.join(dir,'live-observation-archive.json'));
const database='data-integrity/fellas-central-v1.sqlite';
const snapshot=db=>Object.fromEntries(['matchup','starter','draft_pick','transaction_fact','waiver_receipt','acquisition_receipt'].map(t=>[t,db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()]));
let identity,prior;
const before=new DatabaseSync(database,{readOnly:true});
try{identity=before.prepare('SELECT year,roster,manager FROM identity WHERE year=?').all(policy.year);prior=snapshot(before)}finally{before.close()}
const projected=replayLiveObservation({policy,identity,archive});
for(const [key,file] of [['roster','current-rosters-v1.json'],['transactions','live-transactions.json'],['faab','live-faab.json']])assert.deepEqual(projected[key],read(path.join(dir,file)));
const target='data-integrity/live-observation-'+policy.year+'.json';
if(fs.existsSync(target)){
 const previous=read(target);
 assert(Date.parse(previous.observations.at(-1).observedAt)<=Date.parse(archive.observations.at(-1).observedAt),'Stale live snapshot');
}
fs.writeFileSync(target,JSON.stringify(archive,null,2)+'\n');
execFileSync(process.execPath,['platform/build-fellas-central-db.mjs'],{stdio:'inherit'});
const db=new DatabaseSync(database,{readOnly:true});
try{
 assert.deepEqual(snapshot(db),prior,'Live refresh changed historical facts');
 const row=db.prepare('SELECT payload FROM live_observation WHERE year=?').get(policy.year);
 assert.deepEqual(JSON.parse(row.payload),projected);
 for(const [table,rows] of [['live_roster',projected.roster.teams],['live_transaction',projected.transactions.rows],['live_waiver_claim',projected.transactions.claims],['live_faab',projected.faab.rows]])assert.equal(db.prepare('SELECT count(*) AS n FROM '+table).get().n,rows.length);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
}finally{db.close()}
fs.writeFileSync(path.join(dir,'live-central-status.json'),JSON.stringify({status:'LIVE_CENTRAL_SHADOW_CERTIFIED',year:policy.year,evidenceHash:projected.evidenceHash,observedAt:projected.roster.collectedAt,publicationEnabled:false},null,2)+'\n');
console.log('PASS: independent central live replay; historical facts unchanged; no publication');
