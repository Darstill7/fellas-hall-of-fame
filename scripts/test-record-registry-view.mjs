import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRecordRegistryView} from '../assets/record-registry-view.mjs';
const registry=JSON.parse(fs.readFileSync('data-integrity/record-registry-preview.generated.json','utf8'));
assert.throws(()=>createRecordRegistryView(registry),/not approved/);
const view=createRecordRegistryView(registry,{allowPreview:true});
const names=Object.keys(registry.ownership);
assert.equal(names.length,14);
assert.equal(view.categoryCount,registry.categoryCount);
for(const n of names){
 const owned=view.owned(n),expected=registry.categories.filter(c=>c.holders.includes(n));
 assert.deepEqual(owned.map(r=>r.id).sort(),expected.map(c=>c.id).sort());
 assert.equal(owned.length,registry.ownership[n].total);
 for(const r of owned){assert.equal(r.shared,r.holders.length>1);assert(r.holders.includes(n))}
}
assert.deepEqual(view.owned('Tom'),view.owned('Thommy'));
let pairs=0;
for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
 const a=names[i],b=names[j],r=view.compare(a,b);
 assert.equal(r.leftOnly.length+r.shared.length,registry.ownership[a].total);
 assert.equal(r.rightOnly.length+r.shared.length,registry.ownership[b].total);
 assert.deepEqual(r.shared.map(x=>x.id).sort(),registry.categories.filter(c=>c.holders.includes(a)&&c.holders.includes(b)).map(c=>c.id).sort());
 pairs++;
}
assert.equal(pairs,91);
for(const mutate of [d=>d.categoryCount++,d=>d.categories.push(d.categories[0]),d=>d.ownership[names[0]].total++,d=>d.categories[0].holders.push('Unknown')]){
 const copy=structuredClone(registry);mutate(copy);assert.throws(()=>createRecordRegistryView(copy,{allowPreview:true}));
}
console.log('PASS: 14 manager portfolios, 91 distinct manager pairings, alias parity, invalid registry rejection');
