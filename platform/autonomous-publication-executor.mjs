// Trusted executor for an already certified direct-successor release.
// No production remote is configured or contacted by this module on import.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {buildReleaseManifest,observeDeployedFiles} from './autonomous-release-manifest.mjs';
import {assessDeployment} from './autonomous-promotion-plan.mjs';
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
export function createGitPromotionTransport({cwd=process.cwd(),remote='origin',branch='main'}={}){
 assert(/^[a-zA-Z0-9_-]+$/.test(remote)&&/^[a-zA-Z0-9_-]+$/.test(branch),'Invalid configured Git remote or branch');
 const ref='refs/heads/'+branch;
 const git=(args,input)=>execFileSync('git',args,{cwd,input,encoding:'utf8',maxBuffer:128*1024*1024,timeout:120000,stdio:['pipe','pipe','pipe']}).trim();
 const readMain=()=>{
  const line=git(['ls-remote','--exit-code',remote,ref]).split(/\s+/);
  assert.equal(line.length,2);assert.equal(line[1],ref);assert(sha(line[0]));return line[0];
 };
 const pushDirect=({expected,next})=>{
  assert(sha(expected)&&sha(next)&&expected!==next);
  assert.deepEqual(git(['rev-list','--parents','-n','1',next]).split(' '),[next,expected],'Not a direct successor');
  assert.equal(readMain(),expected,'Production changed before push');
  // Explicit lease prevents a race between the read and the ref update.
  // The ancestry check above prohibits history rewrites, including recovery.
  git(['push','--force-with-lease='+ref+':'+expected,remote,next+':'+ref]);
  assert.equal(readMain(),next,'Unexpected ref after push');return next;
 };
 const createRecovery=({failed,knownGood})=>{
  assert(sha(failed)&&sha(knownGood)&&failed!==knownGood);
  assert.deepEqual(git(['rev-list','--parents','-n','1',failed]).split(' '),[failed,knownGood],'Recovery baseline is not the immediate prior release');
  const tree=git(['rev-parse',knownGood+'^{tree}']);
  const recovery=git(['commit-tree',tree,'-p',failed], 'Restore last known good Fellas release '+knownGood+'\n');
  assert.equal(git(['rev-parse',recovery+'^{tree}']),tree);
  return recovery;
 };
 return {readMain,pushDirect,createRecovery};
}
export async function executeCertifiedPromotion({plan,manifest,transport,publicationEnabled=false,cwd=process.cwd(),observe=observeDeployedFiles,wait=ms=>new Promise(r=>setTimeout(r,ms)),maxAttempts=3,recoveryEnabled=false}){
 assert.equal(plan?.status,'PROMOTION_PLAN_READY','Executable certification required');
 assert(publicationEnabled===true,'Production publication disabled');
 assert(Number.isInteger(maxAttempts)&&maxAttempts>=1&&maxAttempts<=5);
 assert.equal(plan.lastKnownGoodSha,plan.expectedMainSha);
 assert.equal(plan.operation,'fast-forward-only');
 const rebuilt=buildReleaseManifest({baseSha:plan.expectedMainSha,candidateSha:plan.candidateSha,week:plan.week,evidenceHash:plan.evidenceHash,cwd});
 assert(isDeepStrictEqual(rebuilt,manifest)&&isDeepStrictEqual(plan.files,manifest.files),'Release manifest changed after certification');
 if(await transport.readMain()!==plan.expectedMainSha)return {status:'REBUILD_REQUIRED'};
 await transport.pushDirect({expected:plan.expectedMainSha,next:plan.candidateSha});
 let outcome;
 for(let attempt=1;attempt<=maxAttempts;attempt++){
  outcome=assessDeployment({plan,currentMainSha:await transport.readMain(),observed:await observe({manifest}),attempt,maxAttempts});
  if(outcome.status!=='RETRY_DEPLOYMENT_VERIFICATION')break;
  await wait(30000*attempt);
 }
 if(outcome.status!=='RECOVERY_REQUIRED'||!recoveryEnabled)return outcome;
 if(await transport.readMain()!==plan.candidateSha)return {status:'EXCEPTION',reason:'Production changed before recovery'};
 const recoverySha=await transport.createRecovery({failed:plan.candidateSha,knownGood:plan.lastKnownGoodSha});
 // Recovery uses an ordinary new child commit with the prior tree, not a force reset.
 await transport.pushDirect({expected:plan.candidateSha,next:recoverySha});
 // Recheck restored bytes against the prior Git tree. New files in the failed
 // release must disappear; existing files must match the last known good bytes.
 const {digest}=await import('./autonomous-release-manifest.mjs');
 const previous=manifest.files.map(f=>{
  try{return {path:f.path,sha256:digest(execFileSync('git',['show',plan.lastKnownGoodSha+':'+f.path],{cwd,stdio:['ignore','pipe','pipe'],maxBuffer:128*1024*1024}))}}
  catch{return {path:f.path,sha256:null,absent:true}}
 });
 const expected=previous.filter(f=>!f.absent);
 const absent=previous.filter(f=>f.absent);
 for(let attempt=1;attempt<=maxAttempts;attempt++){
  if(await transport.readMain()!==recoverySha)return {status:'EXCEPTION',reason:'Production changed during recovery verification',recoverySha};
  const restored=expected.length?await observe({manifest:{...manifest,candidateSha:recoverySha,files:expected}}):[];
  // The same observer hashes returned bytes; a 404 is the only accepted
  // evidence that a newly introduced public file has been removed.
  const removed=absent.length?await observe({manifest:{...manifest,candidateSha:recoverySha,files:absent.map(f=>({path:f.path,sha256:'0'.repeat(64)}))}}):[];
  if(expected.every(f=>restored.some(r=>r.path===f.path&&r.sha256===f.sha256))&&absent.every(f=>removed.some(r=>r.path===f.path&&r.httpStatus===404)))return {status:'RECOVERY_VERIFIED',recoverySha,lastKnownGoodSha:plan.lastKnownGoodSha,failedCandidateSha:plan.candidateSha};
  if(attempt<maxAttempts)await wait(30000*attempt);
 }
 return {status:'EXCEPTION',reason:'Restored deployment could not be verified',recoverySha,lastKnownGoodSha:plan.lastKnownGoodSha,failedCandidateSha:plan.candidateSha};
}
