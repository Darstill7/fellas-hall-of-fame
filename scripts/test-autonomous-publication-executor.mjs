import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildReleaseManifest,digest} from '../platform/autonomous-release-manifest.mjs';
import {planPromotion} from '../platform/autonomous-promotion-plan.mjs';
import {createGitPromotionTransport,executeCertifiedPromotion} from '../platform/autonomous-publication-executor.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-publication-'));
const git=(cwd,...args)=>execFileSync('git',args,{cwd,stdio:['ignore','pipe','pipe']}).toString().trim();
async function scenario(name,mode){
 const cwd=path.join(root,name),bare=path.join(root,name+'.git');
 fs.mkdirSync(cwd);git(root,'init','--bare',bare);git(cwd,'init','-b','main');
 git(cwd,'config','user.email','test@example.invalid');git(cwd,'config','user.name','Fellas test');
 git(cwd,'remote','add','origin',bare);
 fs.mkdirSync(path.join(cwd,'data'));
 const write=(p,s)=>fs.writeFileSync(path.join(cwd,p),s);
 write('data/scores.json','old');git(cwd,'add','.');git(cwd,'commit','-m','base');
 const baseSha=git(cwd,'rev-parse','HEAD');git(cwd,'push','origin','main');
 write('data/scores.json','new');write('data/new.json','new file');git(cwd,'add','.');git(cwd,'commit','-m','candidate');
 const candidateSha=git(cwd,'rev-parse','HEAD'),evidenceHash='a'.repeat(64),week=13;
 const manifest=buildReleaseManifest({baseSha,candidateSha,week,evidenceHash,cwd});
 const plan=planPromotion({decision:{status:'SHADOW_CERTIFIED',baseSha,candidateSha,week,evidenceHash},currentMainSha:baseSha,candidateParentSha:baseSha,manifest,publicationEnabled:true});
 const transport=createGitPromotionTransport({cwd});
 let observations=0;
 const observe=async({manifest:m})=>{
  observations++;
  if(m.candidateSha===candidateSha&&mode!=='success')return m.files.map(f=>({path:f.path,sha256:digest('stale'),httpStatus:200}));
  if(mode==='unverified'&&m.candidateSha!==candidateSha)return [];
  return m.files.map(f=>{
   try{return {path:f.path,sha256:digest(git(cwd,'show',m.candidateSha+':'+f.path)),httpStatus:200}}
   catch{return {path:f.path,sha256:null,httpStatus:404}}
  });
 };
 const args={plan,manifest,transport,cwd,observe,wait:async()=>{},maxAttempts:2,recoveryEnabled:true};
 await assert.rejects(()=>executeCertifiedPromotion(args),/disabled/);
 assert.equal(transport.readMain(),baseSha);
 if(mode==='stale'){
  git(cwd,'checkout','--detach',baseSha);write('data/scores.json','other');git(cwd,'add','.');git(cwd,'commit','-m','concurrent');git(cwd,'push','origin','HEAD:main');
  const other=transport.readMain();
  assert.equal((await executeCertifiedPromotion({...args,publicationEnabled:true})).status,'REBUILD_REQUIRED');
  assert.equal(transport.readMain(),other);return;
 }
 const outcome=await executeCertifiedPromotion({...args,publicationEnabled:true});
 if(mode==='success'){assert.equal(outcome.status,'DEPLOYMENT_VERIFIED');assert.equal(transport.readMain(),candidateSha);assert.equal(observations,1);return}
 assert.equal(outcome.status,mode==='unverified'?'EXCEPTION':'RECOVERY_VERIFIED');
 const recovered=transport.readMain();
 assert.equal(recovered,outcome.recoverySha);
 assert.equal(git(cwd,'rev-parse',recovered+'^{tree}'),git(cwd,'rev-parse',baseSha+'^{tree}'));
 assert.equal(git(cwd,'rev-parse',recovered+'^'),candidateSha);
 assert.equal(observations>=4,true);
}
try{
 await scenario('success','success');await scenario('recovery','recovery');await scenario('unverified','unverified');await scenario('stale','stale');
 console.log('PASS: disposable Git remote promotion, stale candidate refusal, forward-only recovery and restored deployment verification');
}finally{fs.rmSync(root,{recursive:true,force:true})}
