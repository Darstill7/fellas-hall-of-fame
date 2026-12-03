// Deterministic preview export; no provider requests or manual historical values.
// The preview is not an approved public record release.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildRecordRegistryPreview} from '../assets/record-registry-preview.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const inputs={template:read('data/expanded_records_verified_v1.json'),ledger:read('data/fellas-central-matchups-v1.json'),placements:read('data/fellas_final_placements_2016_2025_verified.json'),career:read('data/fellas-central-career-v1.json'),guide:read('data/fellas-central-season-guide-v1.json'),playoffs:read('data/fellas-central-playoffs-v1.json'),allPlay:read('data/fellas-central-all-play-v1.json')};
assert.equal(inputs.career.regularSeasonGames,inputs.ledger.games.filter(g=>g.stage==='regular').length,'Unsynchronized central sources');
const registry=buildRecordRegistryPreview(inputs);
assert.equal(registry.status,'preview-not-published');
const path='data-integrity/record-registry-preview.generated.json';
const bytes=JSON.stringify(registry)+'\n';
if(process.argv.includes('--check')){
 assert(fs.existsSync(path),'Missing generated record registry preview');
 assert.equal(fs.readFileSync(path,'utf8'),bytes,'Stale record registry preview');
}else{
 const temp=path+'.tmp';
 try{fs.writeFileSync(temp,bytes);fs.renameSync(temp,path)}finally{if(fs.existsSync(temp))fs.unlinkSync(temp)}
}
console.log('PASS: deterministic registry preview, '+registry.categoryCount+' categories, '+Object.keys(registry.ownership).length+' historical managers, '+Buffer.byteLength(bytes)+' bytes');
