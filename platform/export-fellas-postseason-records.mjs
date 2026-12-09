import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {exportPostseasonFromCentral} from './central-postseason-evidence.mjs';
import {extendPostseasonRecords} from './extend-postseason-records.mjs';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
try{
 const archive=JSON.parse(fs.readFileSync('data/postseason_records_verified_v1.json','utf8'));
 const current=exportPostseasonFromCentral(db);
 const doc=extendPostseasonRecords(archive,current);
 const target='data/fellas-central-postseason-records-v1.json',out=JSON.stringify(doc)+'\n';
 assert.equal(doc.seasonCount,archive.seasonCount+current.seasons.filter(s=>s.complete).length);
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),out,'Central postseason history drift');
 else fs.writeFileSync(target,out);
 console.log('PASS: central postseason history '+doc.seasonCount+' completed seasons');
}finally{db.close()}
