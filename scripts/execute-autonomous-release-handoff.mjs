// Trusted main-branch release entrypoint. No write credentials are needed in
// shadow mode. Recompute every handoff decision rather than trust an output flag.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {assessCandidateHandoff,operationalOutcome} from '../platform/autonomous-handoff-decision.mjs';
import {planPromotion} from '../platform/autonomous-promotion-plan.mjs';
import {createGitPromotionTransport,executeCertifiedPromotion} from '../platform/autonomous-publication-executor.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const tmp=process.env.RUNNER_TEMP;assert(tmp);
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;assert(dir);
const artifact=name=>read(path.join(dir,name));
const handoff=artifact('candidate-handoff.json'),receipt=artifact('status.json'),build=artifact('build-status.json'),manifest=artifact('release-manifest.json');
const verification=read(tmp+'/decision-verification/candidate-verification.json');
const gates=['canonical','chromium','webkit','visual'].map(g=>read(tmp+'/decision-gates/candidate-gate-'+g+'/candidate-gate.json'));
const results={shadow:process.env.SHADOW_RESULT,verification:process.env.VERIFICATION_RESULT,quality:process.env.QUALITY_RESULT};
const runUrl=process.env.GITHUB_SERVER_URL+'/'+process.env.GITHUB_REPOSITORY+'/actions/runs/'+process.env.GITHUB_RUN_ID;
const enabled=process.env.FELLAS_AUTONOMOUS_PUBLICATION==='YES';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'Darstill7/fellas-hall-of-fame');
if(enabled){
 assert.equal(process.env.GITHUB_REF,'refs/heads/main','Only trusted main workflow may publish');
 assert(['schedule','workflow_dispatch'].includes(process.env.GITHUB_EVENT_NAME),'Untrusted release trigger');
 assert.equal(process.env.FELLAS_TRUSTED_WRITER,'YES','Trusted writer not configured');
}
const transport=createGitPromotionTransport();
const currentMainSha=transport.readMain();
const decision=assessCandidateHandoff({handoff,verification,receipt,build,gates,results,currentMainSha}).decision;
execFileSync(process.execPath,['scripts/verify-autonomous-shadow-candidate.mjs'],{stdio:'inherit'});
const parent=execFileSync('git',['rev-parse',handoff.candidateSha+'^'],{encoding:'utf8'}).trim();
const plan=planPromotion({decision,currentMainSha,candidateParentSha:parent,manifest,publicationEnabled:enabled});
let result;
if(plan.status==='PROMOTION_PLAN_READY'){
 // The known-good baseline must be independently confirmed before any mutation.
 const {observeDeployedFiles,digest}=await import('../platform/autonomous-release-manifest.mjs');
 const baselineFiles=[];
 for(const f of manifest.files){
  const entry=execFileSync('git',['ls-tree',currentMainSha,'--',f.path],{encoding:'utf8'}).trim();
  if(entry)baselineFiles.push({path:f.path,sha256:digest(execFileSync('git',['show',currentMainSha+':'+f.path],{maxBuffer:128*1024*1024}))});
 }
 assert(baselineFiles.length,'No baseline files to verify');
 const observed=await observeDeployedFiles({manifest:{...manifest,candidateSha:currentMainSha,files:baselineFiles}});
 assert(baselineFiles.every(f=>observed.some(o=>o.path===f.path&&o.sha256===f.sha256)),'Current production is not independently verified');
 result=await executeCertifiedPromotion({plan,manifest,transport,publicationEnabled:true,recoveryEnabled:process.env.FELLAS_AUTONOMOUS_RECOVERY==='YES',maxAttempts:5});
}else result={status:plan.status==='SHADOW_PROMOTION_READY'?'SHADOW_CERTIFIED':plan.status};
const outcome=operationalOutcome({stage:'publication',status:result.status,week:handoff.week,runUrl});
fs.writeFileSync(tmp+'/publication-outcome.json',JSON.stringify({outcome,result},null,2)+'\n');
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Publication outcome\n\n'+outcome.message+'\n');
console.log(JSON.stringify(outcome));
if(outcome.notifyCommissioner)process.exitCode=1;
