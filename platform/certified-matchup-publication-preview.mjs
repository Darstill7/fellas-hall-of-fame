// Read-only projection of independently certified matchup record leaders.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildMatchupReview} from './matchup-record-review.mjs';
export function projectCertifiedMatchupRecords(categories,existing,checks){
 const review=buildMatchupReview(categories,existing);
 const byId=new Map(checks.map(c=>[c.id,c]));
 assert.equal(checks.length,72);assert.equal(byId.size,72);
 const norm=n=>n==='Tom'?'Thommy':n;
 const rows=review.rows.filter(r=>r.disposition!=='alias-existing').map(r=>{
  const c=categories.find(x=>x.id===r.id),check=byId.get(r.id);
  assert(check,r.id);assert(c.entries>0&&c.holders.length,r.id);
  const holders=[...new Set(c.holders.map(h=>norm(h.manager)))].sort();
  assert.deepEqual(holders,[...check.holders].sort(),r.id);
  assert(c.holders.every(h=>h.rank===1&&h.value===check.value),r.id);
  return {id:r.canonicalId,title:c.title,family:r.family,scope:c.scope,unit:c.unit,direction:c.direction,value:check.value,holders,relatedExisting:r.relatedExisting};
 });
 assert.equal(rows.length,70);
 const ownership=new Map();
 for(const r of rows)for(const manager of r.holders){
  if(!ownership.has(manager))ownership.set(manager,[]);
  ownership.get(manager).push(r.id);
 }
 return {schema:'fellas-certified-matchup-preview-v1',status:'preview-not-published',categoryCount:rows.length,excludedAliases:review.rows.filter(r=>r.disposition==='alias-existing').map(r=>({id:r.id,canonicalId:r.canonicalId})),categories:rows,ownership:[...ownership].sort(([a],[b])=>a.localeCompare(b)).map(([manager,ids])=>({manager,categoryIds:ids.sort(),count:ids.length}))};
}
export function readCertifiedMatchupPreview(checks){
 const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
 try{
  const read=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(domain).map(r=>JSON.parse(r.payload));
  const ids=new Set(checks.map(c=>c.id));
  return projectCertifiedMatchupRecords(read('recoveredRecordCandidate').filter(c=>ids.has(c.id)),read('recordExistingDefinitions'),checks);
 }finally{db.close()}
}
