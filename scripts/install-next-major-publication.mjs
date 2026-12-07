// Explicit publication installer for a reviewed generated bundle. Never advances the ledger.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {validateBundleBytes} from '../platform/stage-next-major-bundle.mjs';
const target='data/fellas-next-major-website-bundle-v1.json';
const check=process.argv.includes('--check');
if(!check&&process.env.FELLAS_APPROVE_RESEARCH_PUBLICATION!=='YES')throw Error('Explicit research publication approval required');
const certified=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json'));
const {year,throughWeek:week}=certified.coverage;
assert.equal(year,2026,'Unsupported season; review rollover before publication');
assert(Number.isInteger(week)&&week>=1&&week<=14);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-publish-'));
try{
 const bundle=path.join(tmp,'bundle.json');
 execFileSync(process.execPath,['platform/build-next-major-preview.mjs',path.join(tmp,'projections')],{stdio:'inherit'});
 execFileSync(process.execPath,['platform/package-next-major-preview.mjs',path.join(tmp,'projections'),bundle,String(year),String(week)],{stdio:'inherit'});
 const bytes=fs.readFileSync(bundle);validateBundleBytes(bytes,certified);
 if(check){assert(fs.readFileSync(target).equals(bytes),'Published research bundle stale');}
 else{
  const staged=target+'.tmp';
  fs.writeFileSync(staged,bytes,{flag:'wx'});
  try{fs.renameSync(staged,target)}catch(e){fs.rmSync(staged,{force:true});throw e}
 }
 console.log('PASS research publication '+year+' Week '+week+(check?' check':' install'));
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
