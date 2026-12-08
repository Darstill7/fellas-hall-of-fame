// Local, review-only publication transaction. Run in a clean editorial checkout.
// Usage: node scripts/prepare-editorial-edition.mjs hangover|shitter input.json
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const [kind,input]=process.argv.slice(2);
assert(['hangover','shitter'].includes(kind)&&input,'Specify publication and reviewed JSON');
const d=JSON.parse(fs.readFileSync(input,'utf8'));
assert.equal(d.year,2026);
assert(Number.isInteger(d.week)&&d.week>=13&&d.week<=17);
if(kind==='shitter'){assert.equal(d.issue,d.week-9);assert(d.week>=14)}
if(d.week>14)assert(/^[a-f0-9]{40}$/.test(d.evidenceCommit),'Immutable postseason evidence required');
const dir=kind==='hangover'?'tuesday-hangover':'weekly-shitter';
const slug=kind==='hangover'?d.year+'-week-'+d.week:'issue-'+String(d.issue).padStart(2,'0');
const archive=dir+'/index.html',article=dir+'/'+slug+'.html',image=dir+'/assets/'+slug+'-social.jpg';
const original=fs.readFileSync(archive);
for(const p of [article,image,archive+'.tmp'])assert(!fs.existsSync(p),'Refuse to overwrite '+p);
const run=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'});
try{
 run('python3',['scripts/generate-editorial-social.py',input,kind]);
 run('node',[kind==='hangover'?'scripts/generate-tuesday-hangover.mjs':'scripts/generate-weekly-shitter.mjs',input]);
 run('node',['scripts/verify-editorial-editions.mjs']);
 run('python3',['-c','from PIL import Image; import sys; im=Image.open(sys.argv[1]); assert im.format=="JPEG" and im.size==(1200,630); im.verify()',image]);
 assert(fs.statSync(image).size<500000);
}catch(error){
 for(const p of [article,image,archive+'.tmp'])fs.rmSync(p,{force:true});
 fs.writeFileSync(archive,original);
 throw error;
}
console.log('Prepared for review (not deployed): '+article+' '+image+' '+archive);
