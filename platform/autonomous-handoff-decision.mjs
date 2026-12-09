// Same-run candidate quality receipts are bound to the reconstructed commit,
 // not to the GitHub workflow's triggering (baseline) commit.
import assert from 'node:assert/strict';
import {requiredChecks,decideRelease} from './autonomous-release-policy.mjs';
const gateNames=['canonical','chromium','webkit','visual'];
export function assessCandidateHandoff({handoff,verification,receipt,build,gates,results,currentMainSha}){
 assert.equal(handoff.schema,'fellas-shadow-candidate-handoff-v1');
 assert.equal(handoff.status,'CANDIDATE_PACKAGED_NOT_AUTHORIZED');
 assert.equal(handoff.publicationEnabled,false);
 assert.equal(verification.status,'BUNDLE_VERIFIED_NOT_AUTHORIZED');
 assert.equal(verification.publicationEnabled,false);
 for(const k of ['baseSha','candidateSha','week','evidenceHash'])assert.equal(verification[k],handoff[k],'Independent verification mismatch '+k);
 assert.equal(results.shadow,'success');
 assert.equal(results.verification,'success');
 assert.equal(results.quality,'success');
 assert.deepEqual(gates.map(g=>g.gate).sort(),[...gateNames].sort(),'Missing or duplicate quality gate');
 for(const g of gates){
  assert.equal(g.status,'PASSED');
  assert.equal(g.candidateSha,handoff.candidateSha);
  assert.equal(g.publicationEnabled,false);
 }
 const checks=requiredChecks.map(name=>({name,sha:handoff.candidateSha,conclusion:'success'}));
 const decision=decideRelease({...handoff,currentMainSha,receipt,build,checks,publicationEnabled:false});
 return {schema:'fellas-autonomous-handoff-decision-v1',decision,publicationEnabled:false,certificationMode:'same-run-candidate-artifacts'};
}
export function operationalOutcome({stage,status,week,runUrl}){
 const base={schema:'fellas-operational-outcome-v1',stage,status,week:week??null,runUrl:runUrl??null};
 if(['NOT_FINAL','POSTSEASON_REQUIRED','NO_CHANGE'].includes(status))return {...base,notifyCommissioner:false,message:status==='POSTSEASON_REQUIRED'?'Regular-season import complete; postseason process is next.':'No new finalized week to publish.'};
 if(['SHADOW_CERTIFIED','DEPLOYMENT_VERIFIED'].includes(status))return {...base,notifyCommissioner:false,message:status==='SHADOW_CERTIFIED'?'Candidate certified in shadow mode; production unchanged.':'Weekly update published and independently verified.'};
 if(status==='REBUILD_REQUIRED')return {...base,notifyCommissioner:false,message:'Production changed during candidate preparation; rebuild from latest baseline.'};
 if(status==='RECOVERY_VERIFIED')return {...base,notifyCommissioner:true,message:'A failed deployment was restored and independently verified. Review the failed release before retrying.'};
 return {...base,notifyCommissioner:true,message:'Automatic release stopped at '+stage+'. Review the linked certification evidence; production must not be promoted from this candidate.'};
}
