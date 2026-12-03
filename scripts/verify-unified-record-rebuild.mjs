// Verify recovered records as part of the central rebuild without publishing provisional results.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildUnifiedRecordResearch} from '../assets/unified-record-research.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const inputs={template:read('data/expanded_records_verified_v1.json'),ledger:read('data/fellas-central-matchups-v1.json'),placements:read('data/fellas_final_placements_2016_2025_verified.json'),career:read('data/fellas-central-career-v1.json'),guide:read('data/fellas-central-season-guide-v1.json'),playoffs:read('data/fellas-central-playoffs-v1.json'),allPlay:read('data/fellas-central-all-play-v1.json')};
const output=buildUnifiedRecordResearch(inputs);
assert.deepEqual(output.publicProjection,inputs.template,'Published registry drift');
const regular=inputs.ledger.games.filter(g=>g.stage==='regular');
assert.equal(inputs.career.regularSeasonGames,regular.length,'Central career coverage mismatch');
assert.equal(output.coverage['weekly-scoring'].regularMatchups,regular.length);
assert.equal(output.coverage.rivalry.regularMatchups,regular.length);
assert.equal(output.coverage['heartbreak-fortune'].regularMatchups,regular.length);
assert.equal(output.counts.baseline,inputs.template.categoryCount);
const eligible=inputs.allPlay.coverage.filter(w=>w.eligible).map(w=>w.year+':'+w.week).sort();
assert.deepEqual(output.coverage['weekly-scoring'].included.map(w=>w.year+':'+w.week).sort(),eligible,'Weekly scoring and all-play eligibility mismatch');
for(const c of output.categories){
 for(const holder of c.holders)assert(output.ownership[holder]?.[c.status==='candidate'?'candidate':'published'][c.classification].includes(c.id),'Ownership mismatch '+c.id);
}
console.log('PASS: '+output.counts.baseline+' published and '+output.counts.candidates+' provisional record definitions recalculated from central facts; no provisional output published.');
