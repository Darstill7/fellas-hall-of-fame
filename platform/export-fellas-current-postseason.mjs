import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {exportPostseasonFromCentral} from './central-postseason-evidence.mjs';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
try{
 const doc=exportPostseasonFromCentral(db);
 const target='data/fellas-central-current-postseason-v1.json';
 const bytes=JSON.stringify(doc)+'\n';
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),bytes,'Current postseason projection drift');
 else fs.writeFileSync(target,bytes);
 console.log('PASS: central postseason projection '+doc.seasons.length+' certified season(s)');
}finally{db.close()}
