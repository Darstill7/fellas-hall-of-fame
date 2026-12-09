// Replay observed live ownership separately from finalized scoring tables.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectCurrentRosters} from './current-roster-projection.mjs';
import {projectLiveTransactions} from './live-transaction-projection.mjs';
import {projectLiveFaab} from './live-faab-projection.mjs';
export function replayLiveObservation({policy,identity,archive}){
 assert.equal(archive.schema,'fellas-live-observation-archive-v1');
 assert.equal(archive.year,policy.year);assert.equal(archive.league,policy.league);
 assert.equal(archive.observations.length,2);
 const [a,b]=archive.observations;
 assert(Date.parse(b.observedAt)-Date.parse(a.observedAt)>=policy.minObservationGapMs,'Insufficient observation gap');
 const project=raw=>{
  const common={...raw,policy,identity};
  return {roster:projectCurrentRosters(common),transactions:projectLiveTransactions({...common,currentWeek:raw.week}),faab:projectLiveFaab(common)};
 };
 const first=project(a),second=project(b);
 assert.deepEqual({...first.roster,collectedAt:second.roster.collectedAt},second.roster);
 for(const key of ['transactions','faab'])assert.deepEqual({...first[key],observedAt:second[key].observedAt},second[key]);
 return {...second,evidenceHash:createHash('sha256').update(JSON.stringify(archive)).digest('hex')};
}
export function installLiveObservationTables(db,{policy,identity,archive}){
 db.exec(`
 CREATE TABLE live_observation(year INTEGER PRIMARY KEY,observed_at TEXT NOT NULL,evidence_hash TEXT NOT NULL,payload TEXT NOT NULL);
 CREATE TABLE live_roster(year INTEGER NOT NULL,roster TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,roster),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE live_transaction(year INTEGER NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id));
 CREATE TABLE live_waiver_claim(year INTEGER NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id));
 CREATE TABLE live_faab(year INTEGER NOT NULL,roster TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,roster),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 `);
 if(!archive)return null;
 const p=replayLiveObservation({policy,identity,archive}),year=policy.year;
 db.prepare('INSERT INTO live_observation VALUES (?,?,?,?)').run(year,p.roster.collectedAt,p.evidenceHash,JSON.stringify(p));
 for(const [table,rows,key] of [['live_roster',p.roster.teams,'rosterId'],['live_transaction',p.transactions.rows,'id'],['live_waiver_claim',p.transactions.claims,'id'],['live_faab',p.faab.rows,'roster']]){
  const insert=db.prepare('INSERT INTO '+table+' VALUES (?,?,?)');
  for(const row of rows)insert.run(year,String(row[key]),JSON.stringify(row));
 }
 return p;
}
