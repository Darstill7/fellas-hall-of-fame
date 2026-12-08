// Staging-only atomic replacement. Validate the complete candidate before touching the active file.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateNextMajorBundle} from '../assets/next-major-release-bundle.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
export function validateBundleBytes(bytes,certified){
 const bundle=JSON.parse(bytes);
 validateNextMajorBundle(bundle,certified);
 for(const f of bundle.manifest.files){
  const raw=Buffer.from(JSON.stringify(bundle.projections[f.name],null,2)+'\n');
  assert.equal(raw.length,f.bytes,'Projection length mismatch '+f.name);
  assert.equal(digest(raw),f.sha256,'Projection checksum mismatch '+f.name);
 }
 return bundle;
}
export function replaceStagedBundle({candidate,active,certified,afterReplace=()=>{}}){
 const target=path.resolve(active),root=path.resolve('data');
 assert(target!==root&&!target.startsWith(root+path.sep),'Staging only; production data is protected');
 const bytes=fs.readFileSync(candidate);validateBundleBytes(bytes,certified);
 const previous=fs.existsSync(target)?fs.readFileSync(target):null;
 if(previous)validateBundleBytes(previous,certified);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 const lock=target+'.lock',temp=target+'.tmp',backup=target+'.rollback';
 const fd=fs.openSync(lock,'wx');
 let replaced=false;
 try{
  fs.writeFileSync(temp,bytes,{flag:'wx'});
  if(previous)fs.writeFileSync(backup,previous,{flag:'wx'});
  fs.renameSync(temp,target);replaced=true;
  afterReplace();
  assert.equal(digest(fs.readFileSync(target)),digest(bytes),'Replacement verification failed');
  validateBundleBytes(fs.readFileSync(target),certified);
  return {sha256:digest(bytes),previousSha256:previous?digest(previous):null};
 }catch(error){
  if(replaced){
   if(previous){fs.renameSync(backup,target);assert.equal(digest(fs.readFileSync(target)),digest(previous));}
   else fs.rmSync(target,{force:true});
  }
  throw error;
 }finally{
  fs.rmSync(temp,{force:true});fs.rmSync(backup,{force:true});fs.closeSync(fd);fs.rmSync(lock,{force:true});
 }
}
