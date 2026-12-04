// Read-only registry completeness gate. Classification is not factual certification.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8');
const hub=read('assets/league-data.mjs');
const registry=JSON.parse(read('platform/fellas-dataset-dependency-registry.json'));
assert.equal(registry.schema,'fellas-dataset-dependency-registry-v1');
const inventory=JSON.parse(execFileSync(process.execPath,['scripts/inventory-runtime-data.mjs'],{encoding:'utf8',maxBuffer:64*1024*1024}));
const expected={...inventory.registeredSources,...Object.fromEntries(inventory.derivedKeys.map(k=>[k,null]))};
const classes=new Set(['central-projection','derived-review','source-evidence','historical-derived-review','legacy-analytics-review','experimental-research','editorial-content','runtime-derived']);
export function verifyRegistry(doc, expectedKeys, exists=fs.existsSync){
 assert.deepEqual(Object.keys(doc.entries).sort(),Object.keys(expectedKeys).sort(),'Registry and loader key coverage differ');
 const producersByPath=new Map();
 for(const [key,row] of Object.entries(doc.entries)){
  assert.equal(row.path,expectedKeys[key],key+' path mismatch');
  assert(classes.has(row.classification),key+' classification missing');
  assert(Number.isInteger(row.ownerPr)&&row.ownerPr>0,key+' ownership missing');
  assert(row.refreshPolicy&&row.verification&&row.reviewStatus,key+' policy missing');
  for(const field of ['producer','coverage','centralTables'])assert(Object.hasOwn(row,field),key+' missing '+field);
  if(row.path!==null){
   assert(exists(row.path),key+' file missing');
   if(producersByPath.has(row.path))assert.equal(row.producer,producersByPath.get(row.path),key+' conflicting physical producer');
   producersByPath.set(row.path,row.producer);
  }else{
   assert.equal(row.classification,'runtime-derived',key);
   assert(Array.isArray(row.dependencies)&&row.dependencies.length,key+' dependencies missing');
   assert.equal(new Set(row.dependencies).size,row.dependencies.length,key+' duplicate dependencies');
   for(const d of row.dependencies)assert(Object.hasOwn(doc.entries,d)&&d!==key,key+' invalid dependency '+d);
  }
  if(row.classification==='central-projection')assert(row.producer,key+' central producer missing');
  if(row.producer)assert(exists(row.producer),key+' producer path missing');
 }
 const visiting=new Set(),done=new Set();
 function visit(k){if(done.has(k))return;assert(!visiting.has(k),'Dependency cycle '+k);visiting.add(k);for(const d of doc.entries[k].dependencies??[])visit(d);visiting.delete(k);done.add(k);}
 for(const k of Object.keys(doc.entries))visit(k);
}
verifyRegistry(registry,expected);
for(const family of Object.values(registry.dynamicEvidenceFamilies)){assert(hub.includes('export function '+family.loader+'('),'Missing dynamic loader '+family.loader);}
const clone=()=>structuredClone(registry);
const key=Object.keys(registry.entries)[0];
let bad=clone();delete bad.entries[key];assert.throws(()=>verifyRegistry(bad,expected),/coverage differ/);
bad=clone();bad.entries.__unregistered=bad.entries[key];assert.throws(()=>verifyRegistry(bad,expected),/coverage differ/);
bad=clone();bad.entries[key].path='bad.json';assert.throws(()=>verifyRegistry(bad,expected),/path mismatch/);
bad=clone();bad.entries.keeperCandidates.dependencies.push('unknown');assert.throws(()=>verifyRegistry(bad,expected),/invalid dependency/);
bad=clone();bad.entries.keeperCandidates.dependencies=['playoffRecordBounds'];bad.entries.playoffRecordBounds.dependencies=['keeperCandidates'];assert.throws(()=>verifyRegistry(bad,expected),/Dependency cycle/);
const counts={};for(const row of Object.values(registry.entries))counts[row.classification]=(counts[row.classification]??0)+1;
console.log(JSON.stringify({keys:Object.keys(expected).length,classes:counts,unresolvedProducer:Object.values(registry.entries).filter(r=>!r.producer).length,unresolvedCoverage:Object.values(registry.entries).filter(r=>r.coverage===null).length,unresolvedCentralTables:Object.values(registry.entries).filter(r=>r.centralTables===null).length},null,2));
console.log('PASS: shared loader registry completeness and negative cases; no new data certification implied.');
