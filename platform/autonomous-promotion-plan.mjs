// Production promotion planning only. A trusted writer must separately perform
// an atomic compare-and-swap and independently verify the deployed bytes.
import assert from 'node:assert/strict';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export function planPromotion({decision,currentMainSha,candidateParentSha,manifest,publicationEnabled=false}){
 if(decision?.status!=='SHADOW_CERTIFIED')return {status:'HOLD',reason:'Candidate certification incomplete'};
 const {baseSha,candidateSha,week,evidenceHash}=decision;
 assert(sha(baseSha)&&sha(candidateSha)&&sha(currentMainSha)&&sha(candidateParentSha));
 if(baseSha!==currentMainSha||candidateParentSha!==baseSha)return {status:'REBUILD_REQUIRED',reason:'Candidate is not a direct successor of current production'};
 assert(candidateSha!==baseSha,'Candidate cannot equal production');
 assert.equal(manifest?.candidateSha,candidateSha,'Manifest candidate mismatch');
 assert.equal(manifest.week,week,'Manifest cutoff mismatch');
 assert.equal(manifest.evidenceHash,evidenceHash,'Manifest evidence mismatch');
 assert(Array.isArray(manifest.files)&&manifest.files.length>0,'Empty release manifest');
 const names=new Set();
 for(const file of manifest.files){
  assert(typeof file.path==='string'&&/^(data|assets|analytics|managers|seasons|hall|weekly-shitter)\//.test(file.path)&&!file.path.split('/').some(x=>x==='..'||x==='.'||!x),'Unexpected production file');
  assert(!names.has(file.path),'Duplicate manifest file');names.add(file.path);
  assert(/^[a-f0-9]{64}$/.test(file.sha256),'Invalid production file digest');
 }
 return {status:publicationEnabled?'PROMOTION_PLAN_READY':'SHADOW_PROMOTION_READY',expectedMainSha:baseSha,candidateSha,week,evidenceHash,files:manifest.files,lastKnownGoodSha:baseSha,operation:'fast-forward-only'};
}
export function assessDeployment({plan,currentMainSha,observed,attempt,maxAttempts=3}){
 assert(['PROMOTION_PLAN_READY','SHADOW_PROMOTION_READY'].includes(plan.status));
 assert(Number.isInteger(attempt)&&attempt>=1&&Number.isInteger(maxAttempts)&&maxAttempts>=1);
 if(currentMainSha!==plan.candidateSha)return {status:'EXCEPTION',reason:'Production ref changed unexpectedly',automaticRollback:false};
 const seen=new Map();
 for(const row of observed){assert(!seen.has(row.path),'Duplicate deployed evidence');seen.set(row.path,row)}
 const mismatches=plan.files.filter(f=>seen.get(f.path)?.sha256!==f.sha256).map(f=>f.path);
 if(!mismatches.length)return {status:'DEPLOYMENT_VERIFIED',candidateSha:plan.candidateSha,week:plan.week};
 if(attempt<maxAttempts)return {status:'RETRY_DEPLOYMENT_VERIFICATION',mismatches};
 return {status:'RECOVERY_REQUIRED',mismatches,lastKnownGoodSha:plan.lastKnownGoodSha,failedCandidateSha:plan.candidateSha,automaticRollback:false};
}
