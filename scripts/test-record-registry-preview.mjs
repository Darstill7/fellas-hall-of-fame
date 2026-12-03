import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRecordRegistryPreview} from '../assets/record-registry-preview.mjs';
import {buildPostseasonAchievements} from '../assets/record-postseason-achievements.mjs';
import {recordCategoryLabels} from '../assets/manager-record-ownership.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const inputs={template:read('data/expanded_records_verified_v1.json'),ledger:read('data/fellas-central-matchups-v1.json'),placements:read('data/fellas_final_placements_2016_2025_verified.json'),career:read('data/fellas-central-career-v1.json'),guide:read('data/fellas-central-season-guide-v1.json'),playoffs:read('data/fellas-central-playoffs-v1.json'),allPlay:read('data/fellas-central-all-play-v1.json')};
const registry=buildRecordRegistryPreview(inputs);
assert.equal(registry.status,'preview-not-published');
assert.equal(registry.categoryCount,74);
assert.equal(registry.categories.length,74);
assert.equal(new Set(registry.categories.map(c=>c.id)).size,74);
assert.equal(registry.reconciliation.specialtyIds.length,7);
assert.equal(registry.reconciliation.withheldCandidates.length,10);
assert.equal(registry.reconciliation.promotedCandidates.length,20);
for(const c of registry.reconciliation.withheldCandidates)assert(!registry.categories.some(x=>x.id===c.id));
assert.deepEqual(registry.reconciliation.established.map(p=>p.label),recordCategoryLabels);
const bracket=buildPostseasonAchievements(inputs.playoffs,inputs.guide);
const expected=new Map();
for(const s of inputs.playoffs.seasons){
 const f=s.matches.find(m=>m.round==='final');
 for(const n of new Set(s.matches.flatMap(m=>[m.home,m.away]))){
  if(!expected.has(n))expected.set(n,[0,0,0]);
  const r=expected.get(n);r[0]+=Number(f.winner===n);r[1]++;r[2]+=Number([f.home,f.away].includes(n));
 }
}
for(const [i,c] of bracket.categories.entries()){
 for(const [n,r] of expected)assert.equal(c.rankings.find(x=>x.manager===n)?.value??0,r[i],c.id+' '+n);
 assert.equal(c.rankings.reduce((n,r)=>n+r.value,0),[inputs.playoffs.seasons.length,inputs.playoffs.seasons.reduce((n,s)=>n+s.matches.length+1,0),inputs.playoffs.seasons.length*2][i]);
}
for(const [manager,o] of Object.entries(registry.ownership)){
 const held=registry.categories.filter(c=>c.holders.includes(manager));
 assert.equal(o.total,held.length);
 for(const kind of ['positive','shame','neutral'])assert.deepEqual(o[kind],held.filter(c=>c.classification===kind).map(c=>c.id));
}
for(const c of registry.categories){
 assert.deepEqual(c.holders,[...new Set(c.leaders.filter(r=>r.rank===1).flatMap(r=>r.owners))].sort());
 assert(c.leaders.every(r=>r.rank>=1));
}
const bad=structuredClone(inputs.playoffs);bad.seasons.push(bad.seasons[0]);
assert.throws(()=>buildPostseasonAchievements(bad,inputs.guide),/Duplicate bracket year/);
assert.deepEqual(registry,buildRecordRegistryPreview(inputs));
console.log(JSON.stringify({categoryCount:registry.categoryCount,withheld:registry.reconciliation.withheldCandidates.length,postseason:bracket.categories.map(c=>({id:c.id,holders:c.holders,value:c.rankings[0].value}))},null,2));
