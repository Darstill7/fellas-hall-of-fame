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
