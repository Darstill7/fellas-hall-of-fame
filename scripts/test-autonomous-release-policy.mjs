import assert from 'node:assert/strict';
import {decideRelease,decideRecovery,requiredChecks} from '../platform/autonomous-release-policy.mjs';
const base='a'.repeat(40),candidate='b'.repeat(40),other='c'.repeat(40);
const receipt={status:'CERTIFIED_INPUT',week:14,evidenceHash:'fixture'};
const build={status:'SHADOW_BUILD_CERTIFIED',week:14,evidenceHash:'fixture'};
const fixture={baseSha:base,currentMainSha:base,candidateSha:candidate,receipt,build,checks:requiredChecks.map(name=>({name,sha:candidate,conclusion:'success'}))};
const run=mutate=>{const x=structuredClone(fixture);mutate(x);return decideRelease(x)};
assert.equal(decideRelease(fixture).status,'SHADOW_CERTIFIED');
assert.equal(run(x=>x.publicationEnabled=true).status,'ELIGIBLE_FOR_PUBLICATION');
assert.equal(run(x=>x.currentMainSha=other).status,'REBUILD_REQUIRED');
for(const mutate of [
 x=>x.receipt=null,x=>x.build=null,x=>x.build.week=13,x=>x.build.evidenceHash='wrong',
 x=>x.checks.pop(),x=>x.checks[0].conclusion='failure',x=>x.checks[0].conclusion='cancelled',
 x=>x.checks[0].conclusion=null,x=>x.checks[0].sha=other,x=>x.checks.push(x.checks[0])
])assert.equal(run(mutate).status,'HOLD');
assert.equal(decideRecovery({attempt:1,maxAttempts:3,kind:'NETWORK'}).status,'RETRY');
assert.equal(decideRecovery({attempt:2,maxAttempts:3,kind:'RATE_LIMIT'}).delaySeconds,60);
assert.equal(decideRecovery({attempt:3,maxAttempts:3,kind:'NETWORK'}).status,'EXCEPTION');
assert.equal(decideRecovery({attempt:1,maxAttempts:3,kind:'NOT_FINAL'}).status,'NORMAL_WAIT');
assert.equal(decideRecovery({attempt:1,maxAttempts:3,kind:'NO_CHANGE'}).status,'NO_ACTION');
assert.equal(decideRecovery({attempt:1,maxAttempts:3,kind:'DATA_MISMATCH'}).status,'EXCEPTION');
assert.equal(decideRecovery({attempt:1,maxAttempts:3,kind:'NETWORK',productionChanged:true,previousReleaseSha:base}).status,'VERIFY_OR_RESTORE');
console.log('PASS: exact candidate check binding, all mandatory gates, stale base protection, bounded recovery and fail-closed publication');
