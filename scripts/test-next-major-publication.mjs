// Exercise the real publication installer in a disposable copy; never write main's data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {copyWeeklyFixture} from './copy-weekly-fixture.mjs';
const root=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-publication-'));
const relative='data/fellas-next-major-website-bundle-v1.json';
const canonical='data/fellas-central-certified-matchup-records-v1.json';
const target=path.join(tmp,relative),certPath=path.join(tmp,canonical);
const run=(script,args=[],approved=false)=>execFileSync(process.execPath,[script,...args],{cwd:tmp,encoding:'utf8',env:{...process.env,FELLAS_APPROVE_RESEARCH_PUBLICATION:approved?'YES':'NO'}});
const install=(args=[],approved=false)=>run('scripts/install-next-major-publication.mjs',args,approved);
try{
 copyWeeklyFixture(root,tmp);
 const hadBundle=fs.existsSync(target),old=hadBundle?fs.readFileSync(target):null;
 assert.throws(()=>install(),/Explicit research publication approval required/);
 if(old)assert.deepEqual(fs.readFileSync(target),old);else assert(!fs.existsSync(target));
 run('platform/build-fellas-central-db.mjs');
 install([],true);const valid=fs.readFileSync(target);assert(valid.length>0);
 install(['--check']);assert.deepEqual(fs.readFileSync(target),valid);
 const stale=JSON.parse(valid);stale.manifest.throughWeek-=1;
 fs.writeFileSync(target,JSON.stringify(stale));
 assert.throws(()=>install(['--check']),/Published research bundle stale/);
 install([],true);assert.deepEqual(fs.readFileSync(target),valid);
 const original=fs.readFileSync(certPath),unsupported=JSON.parse(original);unsupported.coverage.year=2027;
 fs.writeFileSync(certPath,JSON.stringify(unsupported));
 assert.throws(()=>install([],true),/Unsupported season/);
 assert.deepEqual(fs.readFileSync(target),valid);
 fs.writeFileSync(certPath,original);
 install(['--check']);
 assert(!fs.existsSync(target+'.tmp'));
 console.log('PASS explicit approval, deterministic install, stale rejection, restoration and unsupported-season isolation');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
