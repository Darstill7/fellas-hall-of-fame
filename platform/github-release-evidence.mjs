// Bind GitHub Actions evidence to immutable candidate identity. Never grant write access.
import assert from 'node:assert/strict';
import {requiredChecks,decideRelease} from './autonomous-release-policy.mjs';
export function bindGithubChecks({candidateSha,repository,requirements,runs,jobs}){
 assert(/^[a-f0-9]{40}$/.test(candidateSha),'Invalid candidate SHA');
 assert.equal(new Set(requirements.map(r=>r.name)).size,requiredChecks.length);
 assert.deepEqual(requirements.map(r=>r.name).sort(),[...requiredChecks].sort());
 return requirements.map(req=>{
  assert(Number.isInteger(req.workflowId)&&req.workflowId>0);
  assert(Array.isArray(req.jobNames)&&req.jobNames.length>0);
  const matching=runs.filter(r=>r.workflow_id===req.workflowId&&r.head_sha===candidateSha&&r.head_repository?.full_name===repository&&r.repository?.full_name===repository&&['push','workflow_dispatch'].includes(r.event));
  const run=matching.sort((a,b)=>b.id-a.id)[0];
  if(!run)return {name:req.name,sha:candidateSha,conclusion:'missing'};
  if(run.status!=='completed'||run.conclusion!=='success')return {name:req.name,sha:candidateSha,conclusion:run.conclusion==='success'?'pending':run.conclusion??'pending',runId:run.id};
  const evidence=jobs.filter(j=>j.run_id===run.id&&j.head_sha===candidateSha&&j.run_attempt===run.run_attempt);
  const complete=req.jobNames.every(name=>{
   const rows=evidence.filter(j=>j.name===name);
   return rows.length===1&&rows[0].status==='completed'&&rows[0].conclusion==='success';
  });
  return {name:req.name,sha:candidateSha,conclusion:complete?'success':'missing_or_failed_job',runId:run.id,attempt:run.run_attempt};
 });
}
export function evaluateGithubRelease(input){
 const checks=bindGithubChecks(input);
 return {checks,decision:decideRelease({...input,checks,publicationEnabled:false})};
}
export async function readGithubReleaseEvidence({repository,candidateSha,token,fetchImpl=fetch}){
 assert(/^[\w.-]+\/[\w.-]+$/.test(repository));
 assert(/^[a-f0-9]{40}$/.test(candidateSha));
 assert(token,'Read-only GitHub credential required');
 const root='https://api.github.com/repos/'+repository;
 const get=async url=>{
  const r=await fetchImpl(url,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(25000)});
  assert(r.ok,'GitHub evidence request failed: '+r.status);
  return r.json();
 };
 const runs=[],jobs=[];
 for(let page=1;;page++){
  const data=await get(root+'/actions/runs?head_sha='+candidateSha+'&per_page=100&page='+page);
  assert(Array.isArray(data.workflow_runs));
  runs.push(...data.workflow_runs);if(data.workflow_runs.length<100)break;assert(page<20,'Workflow pagination limit');
 }
 for(const r of runs.filter(r=>r.head_sha===candidateSha&&r.status==='completed'&&r.conclusion==='success')){
  for(let page=1;;page++){
   const data=await get(root+'/actions/runs/'+r.id+'/attempts/'+r.run_attempt+'/jobs?per_page=100&page='+page);
   assert(Array.isArray(data.jobs));jobs.push(...data.jobs);if(data.jobs.length<100)break;assert(page<20,'Job pagination limit');
  }
 }
 const main=await get(root+'/git/ref/heads/main');
 return {runs,jobs,currentMainSha:main.object.sha};
}
