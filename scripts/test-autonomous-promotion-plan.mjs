import assert from 'node:assert/strict';
import {planPromotion,assessDeployment} from '../platform/autonomous-promotion-plan.mjs';
const base='b'.repeat(40),candidate='a'.repeat(40),other='c'.repeat(40);
const files=[{path:'data/fellas-central-matchups-v1.json',sha256:'d'.repeat(64)},{path:'assets/league-data.mjs',sha256:'e'.repeat(64)}];
const fixture={decision:{status:'SHADOW_CERTIFIED',baseSha:base,candidateSha:candidate,week:13,evidenceHash:'receipt'},currentMainSha:base,candidateParentSha:base,manifest:{candidateSha:candidate,week:13,evidenceHash:'receipt',files}};
const plan=planPromotion(fixture);
assert.equal(plan.status,'SHADOW_PROMOTION_READY');assert.equal(plan.lastKnownGoodSha,base);assert.equal(plan.operation,'fast-forward-only');
assert.equal(planPromotion({...fixture,publicationEnabled:true}).status,'PROMOTION_PLAN_READY');
assert.equal(planPromotion({...fixture,decision:{status:'HOLD'}}).status,'HOLD');
assert.equal(planPromotion({...fixture,currentMainSha:other}).status,'REBUILD_REQUIRED');
assert.equal(planPromotion({...fixture,candidateParentSha:other}).status,'REBUILD_REQUIRED');
for(const mutate of [
 f=>f.manifest.candidateSha=other,
 f=>f.manifest.week=14,
 f=>f.manifest.evidenceHash='changed',
 f=>f.manifest.files=[],
 f=>f.manifest.files.push(f.manifest.files[0]),
 f=>f.manifest.files[0].path='data/../index.html',
 f=>f.manifest.files[0].path='.github/workflows/publish.yml',
 f=>f.manifest.files[0].sha256='invalid'
]){const f=structuredClone(fixture);mutate(f);assert.throws(()=>planPromotion(f))}
const verify={plan,currentMainSha:candidate,observed:files,attempt:1};
assert.equal(assessDeployment(verify).status,'DEPLOYMENT_VERIFIED');
assert.equal(assessDeployment({...verify,currentMainSha:other}).status,'EXCEPTION');
assert.equal(assessDeployment({...verify,observed:[]}).status,'RETRY_DEPLOYMENT_VERIFICATION');
const fail=assessDeployment({...verify,observed:files.slice(1),attempt:3});
assert.equal(fail.status,'RECOVERY_REQUIRED');assert.equal(fail.lastKnownGoodSha,base);assert.equal(fail.automaticRollback,false);
assert.deepEqual(fail.mismatches,[files[0].path]);
assert.throws(()=>assessDeployment({...verify,observed:[...files,files[0]]}));
console.log('PASS: promotion ancestry, immutable manifest, protected paths, bounded parity retries and recovery escalation');
