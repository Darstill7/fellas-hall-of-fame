// Package a fully regenerated shadow release into a local immutable commit.
// This script has no push or publication operation.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildReleaseManifest,digest} from '../platform/autonomous-release-manifest.mjs';
const git=(args,input)=>execFileSync('git',args,{input,encoding:'utf8',maxBuffer:128*1024*1024,stdio:['pipe','pipe','pipe']}).trim();
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.AUTONOMOUS_SHADOW_BUILD,'YES');
const dir=process.env.AUTONOMOUS_OUTPUT_DIR;
assert(dir&&path.isAbsolute(dir),'Missing isolated output directory');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const write=(name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value,null,2)+'\n');
const receipt=read('status.json');
if(['NOT_FINAL','POSTSEASON_REQUIRED'].includes(receipt.status)){console.log('No eligible release candidate: '+receipt.status);process.exit(0)}
const build=read('build-status.json'),reconciliation=read('reconciliation.json');
assert.equal(receipt.status,'CERTIFIED_INPUT');
assert.equal(build.status,'SHADOW_BUILD_CERTIFIED');
assert.equal(reconciliation.status,'IMPORT_INPUT_READY');
for(const doc of [build,reconciliation]){assert.equal(doc.week,receipt.week);assert.equal(doc.evidenceHash,receipt.evidenceHash)}
const baseSha=git(['rev-parse','HEAD']);
assert.equal(git(['diff','--cached','--name-only']),'','Unexpected pre-staged changes');
const paths=git(['ls-files','-m','-o','--exclude-standard','-z']).split('\0').filter(Boolean);
// The database is rebuilt from canonical JSON sources by each verification
// checkout. Exclude only this exact local artifact, never arbitrary SQLite files.
const localDb='data-integrity/fellas-central-v1.sqlite';
if(paths.includes(localDb)){
 assert(!git(['ls-files','--',localDb]),'Central database unexpectedly tracked; explicit migration required');
 assert(fs.lstatSync(localDb).isFile(),'Local central database is not a regular file');
 fs.rmSync(localDb);
}
const changed=paths.filter(p=>p!==localDb);
assert(changed.length>0,'No generated release changes');
for(const p of changed){
 assert(/^(data|data-integrity|assets|analytics|managers|seasons|hall|weekly-shitter)\//.test(p)&&!p.split('/').some(x=>!x||x==='.'||x==='..'),'Unexpected generated path '+p);
 assert(!p.endsWith('.sqlite')&&!p.includes('sleeper-sync-candidates/'),'Unexpected transient build artifact '+p);
 assert(fs.lstatSync(p).isFile(),'Generated path is not a regular file '+p);
}
git(['add','--',...changed]);
const tree=git(['write-tree']);
const candidateSha=git(['-c','user.name=Fellas Shadow Certification','-c','user.email=shadow@example.invalid','commit-tree',tree,'-p',baseSha],'Certified shadow Week '+receipt.week+'\n');
const manifest=buildReleaseManifest({baseSha,candidateSha,week:receipt.week,evidenceHash:receipt.evidenceHash});
write('release-manifest.json',manifest);
const manifestHash=digest(fs.readFileSync(path.join(dir,'release-manifest.json')));
write('candidate-handoff.json',{schema:'fellas-shadow-candidate-handoff-v1',status:'CANDIDATE_PACKAGED_NOT_AUTHORIZED',baseSha,candidateSha,week:receipt.week,evidenceHash:receipt.evidenceHash,manifestHash,publicationEnabled:false});
// A local ref allows bundling this unpushed commit for independent verification.
const ref='refs/heads/autonomous-shadow-candidate';
git(['update-ref',ref,candidateSha]);
git(['bundle','create',path.join(dir,'candidate.bundle'),ref,'^'+baseSha]);
git(['bundle','verify',path.join(dir,'candidate.bundle')]);
console.log('PASS: immutable local candidate '+candidateSha+'; no remote writes or publication');
