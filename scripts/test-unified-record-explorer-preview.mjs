import fs from 'node:fs';
import assert from 'node:assert/strict';
import {filterRecords,ownershipRows,validatePreview} from '../assets/unified-record-explorer-preview.mjs';
const data=validatePreview(JSON.parse(fs.readFileSync('data-integrity/unified-record-book-preview-v1.json','utf8')));
assert.equal(data.records.length,352);
assert.equal(filterRecords(data).length,data.records.filter(r=>r.ownerType==='manager').length);
assert.equal(filterRecords(data,{ownerType:'player'}).length,19);
for(const p of data.profiles){
 const opts={ownerType:p.ownerType,owner:p.owner};
 const records=filterRecords(data,opts);
 assert.equal(records.length,p.records.length,p.owner);
 assert.equal(filterRecords(data,{...opts,ownedOnly:true}).length,p.owned,p.owner);
 for(const f of new Set(records.map(x=>x.record.family)))assert.equal(filterRecords(data,{...opts,family:f}).length,records.filter(x=>x.record.family===f).length,p.owner+':'+f);
}
assert.deepEqual(filterRecords(data,{owner:'Tom'}),filterRecords(data,{owner:'Thommy'}));
assert(filterRecords(data,{query:'lowest regular-season score'}).some(x=>x.record.id==='lowest-score'));
assert.equal(filterRecords(data,{query:'nonexistent-record-987654321'}).length,0);
for(const type of ['manager','player']){
 const a=ownershipRows(data,type);assert(a.length);
 for(const p of a)assert.equal(p.rank,1+a.filter(x=>x.owned>p.owned).length);
}
assert.throws(()=>validatePreview({...data,status:'published'}));
assert.throws(()=>validatePreview({...data,records:[...data.records,data.records[0]]}));
const html=fs.readFileSync('analytics/unified-record-book-preview.html','utf8');
assert(html.includes('noindex,nofollow'));assert(html.includes('unified-record-book-preview-v1.json'));assert(html.includes('initialOwner:profile?.owner'));
console.log(JSON.stringify({status:'PASS',records:data.records.length,profiles:data.profiles.length,managerOwners:ownershipRows(data,'manager').length,playerOwners:ownershipRows(data,'player').length}));
