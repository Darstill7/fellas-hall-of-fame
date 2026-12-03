import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildUnifiedRecordResearch} from '../assets/unified-record-research.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const inputs={template:read('data/expanded_records_verified_v1.json'),ledger:read('data/fellas-central-matchups-v1.json'),placements:read('data/fellas_final_placements_2016_2025_verified.json'),career:read('data/fellas-central-career-v1.json'),guide:read('data/fellas-central-season-guide-v1.json'),playoffs:read('data/fellas-central-playoffs-v1.json'),allPlay:read('data/fellas-central-all-play-v1.json')};
const output=buildUnifiedRecordResearch(inputs);
assert.deepEqual(output.publicProjection,inputs.template,'Existing published projection changed');
assert.equal(JSON.stringify(output.publicProjection,null,2)+'\n',fs.readFileSync('data/expanded_records_verified_v1.json','utf8'),'Existing published byte parity changed');
assert.deepEqual(output.counts,{baseline:44,candidates:30});
assert.equal(Object.keys(output.ownership).length,14);
assert.equal(new Set(output.categories.map(c=>c.id)).size,74);
for(const c of output.categories){
 for(const r of c.rankings){
  const better=c.rankings.filter(s=>c.direction==='low'?s.value<r.value:s.value>r.value).length;
  assert.equal(r.rank,1+better,c.id);
  assert(r.owners.every(n=>Object.hasOwn(output.ownership,n)&&n!=='Tom'));
 }
 for(const [manager,groups] of Object.entries(output.ownership)){
  const bucket=c.status==='candidate'?'candidate':'published';
  assert.equal(groups[bucket][c.classification].includes(c.id),c.holders.includes(manager),c.id+' '+manager);
 }
 if(c.status==='published-baseline'){
  const previous=inputs.template.categories.find(p=>p.key===c.id);
  assert.equal(c.rankings.length,previous.entries);
  assert.equal(c.rankings[0].value,previous.leaders[0].value);
 }
}
assert.deepEqual(output,buildUnifiedRecordResearch(inputs),'Non-deterministic registry');
console.log(JSON.stringify({counts:output.counts,managers:Object.keys(output.ownership).length,rankingRows:output.categories.reduce((n,c)=>n+c.rankings.length,0),publicParity:true},null,2));
