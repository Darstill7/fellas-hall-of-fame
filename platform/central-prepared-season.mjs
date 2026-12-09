// Prepared seasons live in a separate registry, never in active scoring tables.
import assert from 'node:assert/strict';
import {initializeSuccessorSeason} from './autonomous-season-initialization.mjs';
export function installPreparedSeasonTables(db,{policy,identity,evidence}){
 db.exec(`
 CREATE TABLE prepared_season(year INTEGER PRIMARY KEY,league TEXT NOT NULL UNIQUE,previous_year INTEGER NOT NULL,initialization_hash TEXT NOT NULL,payload TEXT NOT NULL);
 CREATE TABLE prepared_season_identity(year INTEGER NOT NULL,roster TEXT NOT NULL,manager TEXT NOT NULL,provider_owner TEXT NOT NULL,PRIMARY KEY(year,roster),UNIQUE(year,manager),FOREIGN KEY(year) REFERENCES prepared_season(year));
 `);
 if(!evidence)return null;
 assert.equal(evidence.schema,'fellas-prepared-season-evidence-v1');
 const result=initializeSuccessorSeason({policy,identity,closeout:evidence.closeout,successor:evidence.successor});
 assert.equal(result.status,'SUCCESSOR_SEASON_PREPARED');
 assert.deepEqual(evidence.initialization,result,'Prepared season differs from independent replay');
 const r=result.record;
 db.prepare('INSERT INTO prepared_season VALUES (?,?,?,?,?)').run(r.year,r.league,r.previousYear,result.initializationHash,JSON.stringify(r));
 const insert=db.prepare('INSERT INTO prepared_season_identity VALUES (?,?,?,?)');
 for(const row of r.identity)insert.run(row.year,row.roster,row.manager,row.providerOwner);
 assert.equal(db.prepare('SELECT count(*) AS n FROM prepared_season_identity').get().n,policy.rosterIds.length);
 return result;
}
