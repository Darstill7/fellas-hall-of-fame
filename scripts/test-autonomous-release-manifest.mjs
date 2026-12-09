import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildReleaseManifest,observeDeployedFiles,digest} from '../platform/autonomous-release-manifest.mjs';
import {planPromotion,assessDeployment} from '../platform/autonomous-promotion-plan.mjs';
const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-release-test-'));
const git=(...args)=>execFileSync('git',args,{cwd,stdio:['ignore','pipe','pipe']}).toString().trim();
try{
 git('init');git('config','user.email','test@example.invalid');git('config','user.name','Test');
 fs.mkdirSync(path.join(cwd,'data'));fs.mkdirSync(path.join(cwd,'data-integrity'));
 const p='data/results.json',internal='data-integrity/source.json';
 const write=(name,value)=>fs.writeFileSync(path.join(cwd,name),value);
 write(p,'old');git('add','.');git('commit','-m','base');const baseSha=git('rev-parse','HEAD');
 write(p,'new');write(internal,'evidence');git('add','.');git('commit','-m','candidate');const candidateSha=git('rev-parse','HEAD');
 const input={cwd,baseSha,candidateSha,week:13,evidenceHash:'a'.repeat(64)};
 const manifest=buildReleaseManifest(input);
 assert.deepEqual(manifest.files,[{path:p,sha256:digest('new')}]);assert.deepEqual(manifest.internal,[internal]);
 write(p,'uncommitted change');assert.deepEqual(buildReleaseManifest(input),manifest);
 const plan=planPromotion({decision:{status:'SHADOW_CERTIFIED',baseSha,candidateSha,week:13,evidenceHash:input.evidenceHash},currentMainSha:baseSha,candidateParentSha:baseSha,manifest});
 const fetchImpl=async(url,opts)=>{assert.equal(url.href,'https://darstill7.github.io/fellas-hall-of-fame/'+p+'?release='+candidateSha);assert.equal(opts.redirect,'error');return new Response('new')};
 const observed=await observeDeployedFiles({manifest,fetchImpl});
 assert.equal(assessDeployment({plan,currentMainSha:candidateSha,observed,attempt:1}).status,'DEPLOYMENT_VERIFIED');
 for(const fetchImpl of [async()=>new Response('old'),async()=>new Response('',{status:404}),async()=>{throw Error('offline')}]){
  const observed=await observeDeployedFiles({manifest,fetchImpl});
  assert.equal(assessDeployment({plan,currentMainSha:candidateSha,observed,attempt:3}).status,'RECOVERY_REQUIRED');
 }
 await assert.rejects(()=>observeDeployedFiles({manifest:{...manifest,files:[{path:'data/../secret',sha256:'a'.repeat(64)}]},fetchImpl}));
 await assert.rejects(()=>observeDeployedFiles({manifest,origin:'http://example.com/',fetchImpl}));
 write('unsafe.txt','unsafe');git('add','.');git('commit','-m','unsafe');
 assert.throws(()=>buildReleaseManifest({...input,candidateSha:git('rev-parse','HEAD')}));
 assert.throws(()=>buildReleaseManifest({...input,baseSha:candidateSha,candidateSha:git('rev-parse','HEAD')}));
 git('reset','--hard',candidateSha);git('rm',p);git('commit','-m','deleted');
 assert.throws(()=>buildReleaseManifest({...input,baseSha:candidateSha,candidateSha:git('rev-parse','HEAD')}));
 console.log('PASS: real Git manifest, immutable committed bytes, changed-file boundaries, HTTPS parity and deployment failure handling');
}finally{fs.rmSync(cwd,{recursive:true,force:true})}
