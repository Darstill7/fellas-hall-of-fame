import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {replaceStagedBundle,validateBundleBytes} from '../platform/stage-next-major-bundle.mjs';
const candidate=process.argv[2];assert(candidate);
const certified=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json'));
const original=fs.readFileSync(candidate);validateBundleBytes(original,certified);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-bundle-rollback-'));
try{
 const active=path.join(dir,'active.json'),bad=path.join(dir,'bad.json');
 const args={candidate,active,certified};
 replaceStagedBundle(args);assert.deepEqual(fs.readFileSync(active),original);
 const invalid=JSON.parse(original);invalid.projections['fellas-central-player-career-preview-v1.json'].players[0].name+=' altered';
 fs.writeFileSync(bad,JSON.stringify(invalid));
 assert.throws(()=>replaceStagedBundle({...args,candidate:bad}),/checksum mismatch|length mismatch/);
 assert.deepEqual(fs.readFileSync(active),original);
 assert.throws(()=>replaceStagedBundle({...args,afterReplace(){fs.writeFileSync(active,'damaged');throw Error('Simulated write failure')}}),/Simulated write failure/);
 assert.deepEqual(fs.readFileSync(active),original);
 assert.deepEqual(fs.readdirSync(dir).sort(),['active.json','bad.json']);
 const fresh=path.join(dir,'fresh.json');
 assert.throws(()=>replaceStagedBundle({...args,active:fresh,afterReplace(){throw Error('Simulated initial failure')}}),/Simulated initial failure/);
 assert(!fs.existsSync(fresh));
 assert.throws(()=>replaceStagedBundle({...args,active:'data/forbidden-preview.json'}),/Staging only/);
 console.log('PASS atomic staging replacement, checksum rejection, rollback restoration and initial-install cleanup');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
