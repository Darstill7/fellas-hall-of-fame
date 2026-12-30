import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

function references(source){
 const refs=[];
 for(const match of source.matchAll(/['"\x60]([^'"\x60\n]*?\bdata(?:-integrity)?\/[^'"\x60\n]+?\.(?:json|csv)(?:[?#][^'"\x60\n]*)?)['"\x60]/gi))refs.push(match[1]);
 for(const m of source.matchAll(/\bfetch\s*\(\s*['"\x60]([^'"\x60]+?\.(?:json|csv)(?:[?#][^'"\x60]*)?)['"\x60]/gi))refs.push(m[1]);
 return refs;
}
// Published editions cite immutable evidence in ordinary links. These links
// open GitHub for the reader and never load data into the page.
function consumerSource(file, source){
 if(!file.endsWith('.html'))return source;
 return source.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<a\s+[^>]*>/gi, tag=>{
  if(!/^<a\s/i.test(tag))return tag;
  return tag.replace(/\s+href=(["'])https:\/\/github\.com\/Darstill7\/fellas-hall-of-fame\/blob\/[a-f0-9]{40}\/data(?:-integrity)?\/[\w./-]+\.(?:json|csv)\1/i,'');
 });
}
function added(before,after){
 const old=references(before);
 return references(after).filter(r=>{
  const i=old.indexOf(r);
  if(i<0)return true;
  old.splice(i,1);
  return false;
 });
}
assert(added('',"fetch('../data/test.json')").length);
assert(added('',"fetch('archive.csv')").length);
assert(added('',"new URL('../data-integrity/score.json',import.meta.url)").length);
assert.equal(added('',"loadLeagueData('playerStarts')").length,0);
assert.equal(added("'data/file.json'","'data/file.json'").length,0);
const citation='https://github.com/Darstill7/fellas-hall-of-fame/blob/'+'a'.repeat(40)+'/data/ledger.json';
assert.equal(references(consumerSource('edition.html','<a href="'+citation+'">Evidence</a>')).length,0);
assert(references(consumerSource('edition.html','<script>fetch("'+citation+'")</script>')).length);
assert(references(consumerSource('edition.html','<a href="../data/ledger.json">Data</a>')).length);
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
const base=process.env.HUB_BASE;
if(base){
 assert.match(base,/^[a-f0-9]{40}$/);
 const files=git('diff','--name-status','--no-renames','--diff-filter=AM','-z',base,'HEAD').split('\0');
 const errors=[];
 for(let i=0;i<files.length-1;i+=2){
  const file=files[i+1];
  if(!/\.(?:html|m?js)$/i.test(file)||/^(scripts|tests|fixtures|vendor|data-integrity)\//.test(file)||file==='assets/league-data.mjs')continue;
  const before=files[i]==='A'?'':git('show',base+':'+file);
  for(const ref of new Set(added(consumerSource(file,before),consumerSource(file,git('show','HEAD:'+file)))))errors.push(file+' directly references '+ref);
 }
 assert(!errors.length,'Use assets/league-data.mjs for league data.\n'+errors.join('\n'));
}
