import assert from 'node:assert/strict';
import {requiredChecks} from '../platform/autonomous-release-policy.mjs';
import {bindGithubChecks,evaluateGithubRelease,readGithubReleaseEvidence} from '../platform/github-release-evidence.mjs';
const candidateSha='a'.repeat(40),baseSha='b'.repeat(40),repository='Darstill7/fellas-hall-of-fame';
const requirements=requiredChecks.map((name,i)=>({name,workflowId:100+i,jobNames:['certify-'+name]}));
const runs=requirements.map((r,i)=>({id:1000+i,workflow_id:r.workflowId,head_sha:candidateSha,head_repository:{full_name:repository},repository:{full_name:repository},event:'push',status:'completed',conclusion:'success',run_attempt:1}));
const jobs=requirements.map((r,i)=>({run_id:runs[i].id,head_sha:candidateSha,run_attempt:1,name:r.jobNames[0],status:'completed',conclusion:'success'}));
const fixture={candidateSha,baseSha,currentMainSha:baseSha,repository,requirements,runs,jobs,receipt:{status:'CERTIFIED_INPUT',week:13,evidenceHash:'evidence'},build:{status:'SHADOW_BUILD_CERTIFIED',week:13,evidenceHash:'evidence'}};
assert.equal(evaluateGithubRelease(fixture).decision.status,'SHADOW_CERTIFIED');
assert.equal(evaluateGithubRelease({...fixture,publicationEnabled:true}).decision.status,'SHADOW_CERTIFIED');
const mutate=fn=>{const f=structuredClone(fixture);fn(f);return evaluateGithubRelease(f)};
for(const fn of [
 f=>f.runs[0].head_sha='c'.repeat(40),
 f=>f.runs[0].head_repository.full_name='other/repo',
 f=>f.runs[0].repository.full_name='other/repo',
 f=>f.runs[0].event='pull_request',
 f=>f.runs[0].conclusion='failure',
 f=>f.runs[0].status='in_progress',
 f=>f.runs[0].run_attempt=2,
 f=>f.jobs[0].conclusion='skipped',
 f=>f.jobs[0].head_sha='c'.repeat(40),
 f=>f.jobs.push({...f.jobs[0]}),
 f=>f.runs.push({...f.runs[0],id:9999,status:'in_progress',conclusion:null}),
 f=>f.jobs.splice(0,1),
 f=>f.build.evidenceHash='different'
])assert.equal(mutate(fn).decision.status,'HOLD');
assert.equal(mutate(f=>f.currentMainSha='c'.repeat(40)).decision.status,'REBUILD_REQUIRED');
assert.throws(()=>bindGithubChecks({...fixture,requirements:requirements.slice(1)}));
assert.throws(()=>bindGithubChecks({...fixture,requirements:[...requirements.slice(1),requirements[1]]}));
const requests=[];
const fetchImpl=async(url,opts)=>{
 requests.push(url);assert.equal(opts.headers.Authorization,'Bearer fixture-token');
 const data=url.includes('/git/ref/heads/main')?{object:{sha:baseSha}}:url.includes('/jobs?')?{jobs:jobs.filter(j=>url.includes('/runs/'+j.run_id+'/'))}:{workflow_runs:runs};
 return {ok:true,json:async()=>data};
};
const live=await readGithubReleaseEvidence({repository,candidateSha,token:'fixture-token',fetchImpl});
assert.equal(live.currentMainSha,baseSha);assert.equal(live.jobs.length,9);
assert.equal(evaluateGithubRelease({...fixture,...live}).decision.status,'SHADOW_CERTIFIED');
assert.equal(requests.length,11);
await assert.rejects(()=>readGithubReleaseEvidence({repository,candidateSha,token:'fixture-token',fetchImpl:async()=>({ok:false,status:403})}));
console.log('PASS: exact GitHub SHA, repository, workflow identity, current attempt, required jobs, stale base and read-only release evidence');
