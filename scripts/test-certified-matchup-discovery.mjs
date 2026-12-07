import assert from 'node:assert/strict';
import fs from 'node:fs';
import {filterCertifiedRecords,familyLabel} from '../assets/certified-matchup-discovery.mjs';
const data=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json','utf8'));
const rows=data.categories;
assert.equal(filterCertifiedRecords(rows).length,70);
for(const row of rows){
 assert(filterCertifiedRecords(rows,{query:row.title}).includes(row),row.id);
 assert(filterCertifiedRecords(rows,{family:familyLabel(row)}).includes(row),row.id);
 for(const manager of row.holders)assert(filterCertifiedRecords(rows,{manager}).includes(row),row.id);
}
for(const manager of data.ownership)assert.deepEqual(filterCertifiedRecords(rows,{manager:manager.manager}).map(r=>r.id).sort(),manager.categoryIds);
assert.equal(filterCertifiedRecords(rows,{query:'no such record zzz'}).length,0);
assert.equal(filterCertifiedRecords(rows,{family:'no such family'}).length,0);
assert.equal(filterCertifiedRecords(rows,{manager:'no such manager'}).length,0);
console.log('PASS: certified record discovery filters and central ownership parity');

for(const c of rows){
 assert(c.personalBests.length,c.id);
 assert.equal(new Set(c.personalBests.map(r=>r.manager)).size,c.personalBests.length,c.id);
 let prior,rank=0;
 for(const [i,r] of c.personalBests.entries()){
  assert(Number.isFinite(r.value),c.id);
  if(i)assert(c.direction==='low'?r.value>=prior:r.value<=prior,c.id+' order');
  if(!i||r.value!==prior)rank=i+1;
  assert.equal(r.rank,rank,c.id);
  assert.equal(r.gap,Math.round(Math.abs(c.value-r.value)*100)/100,c.id);
  prior=r.value;
 }
 assert.deepEqual(c.personalBests.filter(r=>r.rank===1).map(r=>r.manager).sort(),[...c.holders].sort(),c.id);
}
console.log('PASS: personal-best ranking order, ties, identity uniqueness and record gap parity');

import {certifiedPortfolio} from '../assets/manager-certified-record-portfolio.mjs';
const managers=[...new Set(rows.flatMap(c=>c.personalBests.map(r=>r.manager)))];
let entries=0;
for(const manager of managers){
 const p=certifiedPortfolio(data,manager);
 entries+=p.rows.length;
 assert.equal(p.rows.length,rows.filter(c=>c.personalBests.some(r=>r.manager===manager)).length);
 assert.deepEqual(p.owned.map(r=>r.id).sort(),data.ownership.find(r=>r.manager===manager)?.categoryIds??[]);
 assert(p.podium.every(r=>r.rank<=3));
 assert.equal(p.podium.length,p.rows.filter(r=>r.rank<=3).length);
 for(const r of p.rows)assert.deepEqual({manager:r.manager,value:r.value,rank:r.rank,gap:r.gap},rows.find(c=>c.id===r.id).personalBests.find(b=>b.manager===manager));
}
assert.equal(entries,rows.reduce((n,c)=>n+c.personalBests.length,0));
assert.deepEqual(certifiedPortfolio(data,'Tom'),certifiedPortfolio(data,'Thommy'));
assert.equal(certifiedPortfolio(data,'Unknown manager').rows.length,0);
console.log('PASS: all certified manager portfolios reconcile with central records and ownership');
