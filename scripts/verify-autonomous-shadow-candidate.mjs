// Independent read-only verification of the locally packaged Git candidate.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildReleaseManifest,digest} from '../platform/autonomous-release-manifest.mjs';
const git=(args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:128*1024*1024,stdio:['ignore','pipe','pipe']}).trim();
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;
assert(dir&&path.isAbsolute(dir));
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const receipt=read('status.json');
if(['NOT_FINAL','POSTSEASON_REQUIRED'].includes(receipt.status)){console.log('No eligible packaged candidate');process.exit(0)}
const handoff=read('candidate-handoff.json'),build=read('build-status.json'),manifest=read('release-manifest.json');
assert.equal(handoff.schema,'fellas-shadow-candidate-handoff-v1');
assert.equal(handoff.status,'CANDIDATE_PACKAGED_NOT_AUTHORIZED');
assert.equal(handoff.publicationEnabled,false);
assert.equal(receipt.status,'CERTIFIED_INPUT');
assert.equal(build.status,'SHADOW_BUILD_CERTIFIED');
for(const row of [receipt,build,manifest]){assert.equal(row.week,handoff.week);assert.equal(row.evidenceHash,handoff.evidenceHash)}
assert.equal(handoff.manifestHash,digest(fs.readFileSync(path.join(dir,'release-manifest.json'))));
assert.equal(git(['rev-parse','HEAD']),handoff.baseSha,'Candidate baseline mismatch');
const bundle=path.join(dir,'candidate.bundle');
git(['bundle','verify',bundle]);
const ref='refs/heads/autonomous-shadow-candidate';
assert.equal(git(['bundle','list-heads',bundle]),handoff.candidateSha+' '+ref);
git(['fetch','--no-tags',bundle,ref+':refs/fellas/verified-shadow-candidate']);
assert.equal(git(['rev-parse','refs/fellas/verified-shadow-candidate']),handoff.candidateSha);
const recomputed=buildReleaseManifest({baseSha:handoff.baseSha,candidateSha:handoff.candidateSha,week:handoff.week,evidenceHash:handoff.evidenceHash});
assert.deepEqual(recomputed,manifest,'Candidate manifest does not match Git bundle');
fs.writeFileSync(path.join(dir,'candidate-verification.json'),JSON.stringify({status:'BUNDLE_VERIFIED_NOT_AUTHORIZED',baseSha:handoff.baseSha,candidateSha:handoff.candidateSha,week:handoff.week,evidenceHash:handoff.evidenceHash,publicationEnabled:false},null,2)+'\n');
console.log('PASS: independent bundle ancestry and manifest verification; publication remains disabled');
