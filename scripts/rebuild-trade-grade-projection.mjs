import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-grade-'));const run=(p,args)=>execFileSync(process.execPath,[p,...args],{stdio:'inherit'});
const target='data/fellas-central-trade-grades-v1.json',output=path.join(tmp,'release.json');
try{
 if(!process.argv.includes('--db-ready'))run('platform/build-fellas-central-db.mjs',[]);
 run('platform/audit-fellas-trade-grade-evidence.mjs',[path.join(tmp,'evidence.json')]);
 run('platform/audit-fellas-trade-grade-candidates.mjs',[path.join(tmp,'evidence.json'),path.join(tmp,'candidates.json')]);
 run('platform/export-trade-grade-preview.mjs',[path.join(tmp,'candidates.json'),path.join(tmp,'preview.json')]);
 run('platform/export-trade-grade-release.mjs',[path.join(tmp,'preview.json'),output]);
 run('scripts/test-trade-grade-release.mjs',[output]);
 if(process.argv.includes('--check'))assert.deepEqual(fs.readFileSync(target),fs.readFileSync(output),'Stale published grade projection');else fs.copyFileSync(output,target);
 console.log('PASS: offline central grade projection '+(process.argv.includes('--check')?'parity':'generation'));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
