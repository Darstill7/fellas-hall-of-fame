// Export only independently replayed live central facts. No provider fetches.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {loadActiveSeason} from './active-season.mjs';
import {mergeLiveAcquisitions} from './live-transaction-projection.mjs';
const policy=loadActiveSeason(),year=policy.year;
const check=process.argv.includes('--check');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let projection;
try{
 const row=db.prepare('SELECT payload FROM live_observation WHERE year=?').get(year);
 if(!row){console.log('No independently certified live observation; legacy snapshot unchanged');process.exitCode=0}
 else{
  projection=JSON.parse(row.payload);
  for(const [table,rows,key] of [['live_roster',projection.roster.teams,'rosterId'],['live_transaction',projection.transactions.rows,'id'],['live_waiver_claim',projection.transactions.claims,'id'],['live_faab',projection.faab.rows,'roster']]){
   const column=key==='id'?'id':'roster';
   const lookup=db.prepare('SELECT payload FROM '+table+' WHERE year=? AND '+column+'=?');
   assert.equal(db.prepare('SELECT count(*) AS n FROM '+table+' WHERE year=?').get(year).n,rows.length);
   for(const r of rows)assert.deepEqual(JSON.parse(lookup.get(year,String(r[key])).payload),r);
  }
 }
}finally{db.close()}
if(projection){
 const rosterPath='data/current-rosters-v1.json',supplementPath='data/keeper-live-acquisition-evidence-v1.json';
 const prior=read(rosterPath);
 assert(prior.season===year,'Active roster season mismatch');
 assert(Date.parse(prior.collectedAt)<=Date.parse(projection.roster.collectedAt),'Refusing stale roster export');
 const supplemental=mergeLiveAcquisitions({prior:read(supplementPath),observation:projection.transactions,canonical:read('data/fellas-central-acquisition-receipts-v1.json')});
 const combined={schema:'fellas-central-live-v1',year,observedAt:projection.roster.collectedAt,evidenceHash:projection.evidenceHash,transactions:projection.transactions,faab:projection.faab};
 const outputs=[[rosterPath,projection.roster],[supplementPath,supplemental],['data/fellas-central-live-v1.json',combined]];
 for(const [file,value] of outputs)if(check)assert.deepEqual(read(file),value,'Live export drift: '+file);
 if(!check)for(const [file,value] of outputs)fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
 console.log('PASS: central live exports '+(check?'verified':'generated')+'; finalized weekly statistics unchanged');
}
