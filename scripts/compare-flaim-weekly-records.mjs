import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2];
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const stable=x=>JSON.stringify(x);
const normalize=c=>({id:c.id,title:c.title,holders:[...(c.holders??[])].sort(),value:c.value??null});
function compare(before,after,expected){
 assert.equal(before.length,expected);assert.equal(after.length,expected);
 const old=new Map(before.map(c=>[c.id,c]));assert.equal(old.size,expected);
 const ids=new Set(after.map(c=>c.id));assert.equal(ids.size,expected);
 const changes=[],personalBests=[];
 for(const c of after){
  assert(old.has(c.id),'Unexpected category '+c.id);
  const p=old.get(c.id);
  const a=normalize(p),b=normalize(c);
  if(stable(a)!==stable(b))changes.push({before:a,after:b,scope:c.scope??null});
  const previous=new Map((p.personalBests??[]).map(r=>[r.manager,r]));
  for(const r of c.personalBests??[]){
   const prior=previous.get(r.manager);
   if(!prior||prior.value!==r.value)personalBests.push({id:c.id,title:c.title,manager:r.manager,before:prior?.value??null,after:r.value,year:r.year,week:r.week});
  }
 }
 return {categories:expected,changes,personalBests};
}
const official=compare(read('before-official.json').officialOwnership.categories,read('after-official.json').officialOwnership.categories,154);
const files=[['scoped-record',140],['player-record',19],['historical-research',45]];
const research=Object.fromEntries(files.map(([name,n])=>[name,compare(read('before/fellas-central-'+name+'-preview-v1.json').categories,read('after/fellas-central-'+name+'-preview-v1.json').categories,n)]));
console.log(JSON.stringify({status:'isolated-review-only',week:13,official,research},null,2));
