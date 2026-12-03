// Inert research evidence, never a source of published league statistics.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const gitHash=bytes=>crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
export function loadRecoveredResearch(root=process.cwd()){
 const relative='data-integrity/research-recovery';
 const dir=path.join(root,relative);
 const sources={},rows=[],seen=new Set();
 for(const name of fs.readdirSync(dir).filter(n=>/^(record-research-|obsolete-staging-).*\.json$/.test(n)).sort()){
  const file=relative+'/'+name,bytes=fs.readFileSync(path.join(root,file));
  const doc=JSON.parse(bytes.toString('utf8'));
  assert.equal(doc.schema,'fellas-recovered-research-source-archive-v1',file);
  assert.equal(doc.status,'archived-provisional-not-published',file);
  assert(Array.isArray(doc.files)&&doc.files.length,file);
  sources[file]=gitHash(bytes);
  for(const row of doc.files){
   assert(Number.isInteger(row.pr)&&row.pr>0,file);
   assert.match(row.ref,/^[0-9a-f]{40}$/);
   assert.match(row.blobSha,/^[0-9a-f]{40}$/);
   assert(typeof row.path==='string'&&row.path.length>0,file);
   assert(typeof row.content==='string',row.path);
   assert.equal(gitHash(Buffer.from(row.content,'utf8')),row.blobSha,'Original content mismatch: '+row.path);
   const key=JSON.stringify([row.pr,row.ref,row.path]);
   assert(!seen.has(key),'Duplicate research artifact '+key);seen.add(key);
   rows.push({...row,archive:file,status:'archived-provisional-not-published'});
  }
 }
 assert(rows.length,'Recovered research archive is empty');
 return {sources,rows};
}
