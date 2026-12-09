// Derive a complete public release manifest from immutable Git objects.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(args,cwd)=>execFileSync('git',args,{cwd,maxBuffer:128*1024*1024});
const publicPath=p=>/^(data|assets|analytics|managers|seasons|hall|weekly-shitter)\//.test(p)&&!p.split('/').some(x=>!x||x==='.'||x==='..')&&!/[%?#\\\x00-\x20]/.test(p);
export function buildReleaseManifest({baseSha,candidateSha,week,evidenceHash,cwd=process.cwd()}){
 assert(sha(baseSha)&&sha(candidateSha)&&baseSha!==candidateSha);
 assert(Number.isInteger(week)&&week>=1&&week<=18);
 assert(typeof evidenceHash==='string'&&/^[a-f0-9]{64}$/.test(evidenceHash),'Invalid evidence digest');
 const ancestry=git(['rev-list','--parents','-n','1',candidateSha],cwd).toString().trim().split(' ');
 assert.deepEqual(ancestry,[candidateSha,baseSha],'Release must be one direct successor');
 const changed=git(['diff','--name-only','--no-renames','-z',baseSha,candidateSha],cwd).toString().split('\0').filter(Boolean);
 assert(changed.length>0,'Empty release');
 const files=[],internal=[];
 for(const path of changed.sort()){
  if(!publicPath(path)){
   assert(path.startsWith('data-integrity/')&&!path.split('/').some(x=>!x||x==='.'||x==='..'),'Unexpected release path '+path);
   internal.push(path);continue;
  }
  const entry=git(['ls-tree',candidateSha,'--',path],cwd).toString().trim();
  assert(/^100644 blob [a-f0-9]{40}\t/.test(entry),'Deleted or nonregular public file '+path);
  files.push({path,sha256:digest(git(['show',candidateSha+':'+path],cwd))});
 }
 assert(files.length>0,'No public changes');
 return {schema:'fellas-release-manifest-v1',baseSha,candidateSha,week,evidenceHash,files,internal};
}
export async function observeDeployedFiles({manifest,origin='https://darstill7.github.io/fellas-hall-of-fame/',fetchImpl=fetch}){
 const root=new URL(origin);
 assert(root.protocol==='https:'&&root.pathname.endsWith('/')&&!root.username&&!root.password&&!root.search&&!root.hash);
 assert(sha(manifest.candidateSha)&&Array.isArray(manifest.files)&&manifest.files.length>0);
 const seen=new Set(),observed=[];
 for(const f of manifest.files){
  assert(publicPath(f.path)&&!seen.has(f.path),'Invalid public manifest path');seen.add(f.path);
  assert(/^[a-f0-9]{64}$/.test(f.sha256));
  const url=new URL(f.path.split('/').map(encodeURIComponent).join('/'),root);
  assert.equal(url.origin,root.origin);assert(url.pathname.startsWith(root.pathname));
  url.searchParams.set('release',manifest.candidateSha);
  try{
   const response=await fetchImpl(url,{cache:'no-store',redirect:'error',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(25000)});
   if(!response.ok){observed.push({path:f.path,sha256:null,httpStatus:response.status});continue}
   const bytes=Buffer.from(await response.arrayBuffer());
   observed.push({path:f.path,sha256:digest(bytes),httpStatus:response.status});
  }catch{observed.push({path:f.path,sha256:null,error:'FETCH_FAILED'})}
 }
 return observed;
}
