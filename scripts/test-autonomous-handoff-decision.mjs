import assert from 'node:assert/strict';
import {assessCandidateHandoff,operationalOutcome} from '../platform/autonomous-handoff-decision.mjs';
const baseSha='a'.repeat(40),candidateSha='b'.repeat(40),week=13,evidenceHash='c'.repeat(64);
const identity={baseSha,candidateSha,week,evidenceHash};
const handoff={...identity,schema:'fellas-shadow-candidate-handoff-v1',status:'CANDIDATE_PACKAGED_NOT_AUTHORIZED',publicationEnabled:false};
const verification={...identity,status:'BUNDLE_VERIFIED_NOT_AUTHORIZED',publicationEnabled:false};
const receipt={status:'CERTIFIED_INPUT',week,evidenceHash},build={status:'SHADOW_BUILD_CERTIFIED',week,evidenceHash};
const gates=['canonical','chromium','webkit','visual'].map(gate=>({gate,candidateSha,status:'PASSED',publicationEnabled:false}));
const results={shadow:'success',verification:'success',quality:'success'};
const input={handoff,verification,receipt,build,gates,results,currentMainSha:baseSha};
const run=overrides=>assessCandidateHandoff({...input,...overrides});
assert.equal(run({}).decision.status,'SHADOW_CERTIFIED');
assert.equal(run({}).publicationEnabled,false);
assert.equal(run({currentMainSha:'d'.repeat(40)}).decision.status,'REBUILD_REQUIRED');
assert.equal(run({build:{...build,evidenceHash:'e'.repeat(64)}}).decision.status,'HOLD');
for(const overrides of [
 {gates:gates.slice(1)}, {gates:[...gates,gates[0]]},
 {gates:gates.map(g=>({...g,candidateSha:baseSha}))},
 {gates:gates.map(g=>({...g,status:'SKIPPED'}))},
 {results:{...results,quality:'failure'}},
 {results:{...results,shadow:'cancelled'}},
 {verification:{...verification,evidenceHash:'d'.repeat(64)}},
 {handoff:{...handoff,publicationEnabled:true}}
])assert.throws(()=>run(overrides));
for(const status of ['NOT_FINAL','POSTSEASON_REQUIRED','NO_CHANGE','SHADOW_CERTIFIED','DEPLOYMENT_VERIFIED','REBUILD_REQUIRED'])assert.equal(operationalOutcome({stage:'release',status,week}).notifyCommissioner,false);
for(const status of ['RECOVERY_REQUIRED','RECOVERY_VERIFIED','EXCEPTION','HOLD','UNKNOWN'])assert.equal(operationalOutcome({stage:'release',status,week}).notifyCommissioner,true);
console.log('PASS: complete same-candidate quality gates, stale production protection, disabled publication, and exception-only commissioner classification');
