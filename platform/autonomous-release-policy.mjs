// Pure release orchestration policy. Publication is never authorized by a score check alone.
import assert from 'node:assert/strict';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export const requiredChecks=Object.freeze(['input-reconciliation','central-regeneration','canonical-history','domain-coverage','record-book','browser-chromium','browser-webkit','visual-quality','publication-readiness']);
export function decideRelease({baseSha,currentMainSha,candidateSha,receipt,build,checks,publicationEnabled=false}){
 assert(sha(baseSha)&&sha(currentMainSha)&&sha(candidateSha),'Missing immutable release identity');
 if(baseSha!==currentMainSha)return {status:'REBUILD_REQUIRED',reason:'Production changed after candidate build'};
 if(!receipt||receipt.status!=='CERTIFIED_INPUT')return {status:'HOLD',reason:'Input not certified'};
 if(!build||build.status!=='SHADOW_BUILD_CERTIFIED'||build.week!==receipt.week||build.evidenceHash!==receipt.evidenceHash)return {status:'HOLD',reason:'Build does not match certified input'};
 const relevant=Array.isArray(checks)?checks.filter(c=>c.sha===candidateSha):[];
 for(const name of requiredChecks){
  const matches=relevant.filter(c=>c.name===name);
  if(matches.length!==1||matches[0].conclusion!=='success')return {status:'HOLD',reason:'Missing or unsuccessful check: '+name};
 }
 return {status:publicationEnabled?'ELIGIBLE_FOR_PUBLICATION':'SHADOW_CERTIFIED',baseSha,candidateSha,week:receipt.week,evidenceHash:receipt.evidenceHash};
}
export function decideRecovery({attempt,maxAttempts,kind,productionChanged=false,previousReleaseSha}){
 assert(Number.isInteger(attempt)&&attempt>=1&&Number.isInteger(maxAttempts)&&maxAttempts>=1);
 if(productionChanged)return {status:'VERIFY_OR_RESTORE',previousReleaseSha};
 if(kind==='NOT_FINAL')return {status:'NORMAL_WAIT'};
 if(kind==='NO_CHANGE')return {status:'NO_ACTION'};
 if(['NETWORK','RATE_LIMIT','DEPLOYMENT_PROPAGATION'].includes(kind)&&attempt<maxAttempts)return {status:'RETRY',delaySeconds:Math.min(900,30*2**(attempt-1))};
 return {status:'EXCEPTION',reason:kind,retainProduction:true};
}
