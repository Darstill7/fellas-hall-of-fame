// Read-only lexical inventory; candidates require human review, not automatic replacement.
// Run from any directory: node scripts/inventory-runtime-data.mjs > runtime-inventory.json
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const excluded=new Set(['.git','.github','node_modules','_site','scripts','data','data-integrity','docs','platform']);
const publicationRoots=new Set(['shitter','weekly-shitter','tuesday-hangover']);
const hub='assets/league-data.mjs';
const mapping=Object.fromEntries([...read(hub).matchAll(/^\s*(\w+):'([^']+)',?$/gm)].map(m=>[m[1],path.posix.normalize('data/'+m[2])]));
if(!Object.keys(mapping).length)throw Error('No registered hub sources detected');
const derivedKeys=new Set([...read(hub).matchAll(/if\(key==='(\w+)'\)\{\s*if\(!pending.has\(key\)\)pending.set/g)].map(m=>m[1]));
const sourceByBasename=new Map();
for(const [key,p] of Object.entries(mapping)){
 const base=path.posix.basename(p);
 sourceByBasename.set(base,[...(sourceByBasename.get(base)||[]),key]);
}
function walk(dir=''){
 return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
  const p=path.posix.join(dir,e.name);
  if(e.isSymbolicLink()||(!dir&&excluded.has(e.name)))return [];
  if(e.isDirectory())return walk(p);
  return e.isFile()&&/\.(html|[cm]?js)$/i.test(p)?[p]:[];
 });
}
const files=walk();
const runtime=files.filter(p=>!publicationRoots.has(p.split('/')[0])&&p!==hub);
const editorial=files.filter(p=>publicationRoots.has(p.split('/')[0]));
const items=[];
for(const file of runtime){
 const hits=[];
 const raw=read(file);
 const lines=raw.split(/\r?\n/);
 // Locate complete script blocks across line breaks; report only metadata,
 // not potentially large embedded data or private source values.
 for(const m of raw.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
  const attrs=m[1],body=m[2];
  const line=raw.slice(0,m.index).split(/\r?\n/).length;
  if(/\btype\s*=\s*["']application\/(?:ld\+)?json["']/i.test(attrs)){
   const kind=/application\/ld\+json/i.test(attrs)?'embedded-structured-metadata-review':'embedded-json-review';
   hits.push({line,kind,value:'script payload ('+body.length+' characters)',keys:[]});
  }
 }
 // Inline JS array/object assignments can hold stale statistics even without
 // a JSON filename or script type. This is a candidate detector, not a parser.
 for(const m of raw.matchAll(/\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:\[\s*\{|\{\s*["'][^"']+["']\s*:)/g)){
  hits.push({line:raw.slice(0,m.index).split(/\r?\n/).length,kind:'embedded-js-data-review',value:m[1],keys:[]});
 }
 for(const [i,line] of lines.entries()){
  const add=(kind,value,keys=[])=>hits.push({line:i+1,kind,value,keys});
  for(const m of line.matchAll(/\bloadLeagueData\s*\(\s*['"]([\w]+)['"]/g))add((Object.hasOwn(mapping,m[1])||derivedKeys.has(m[1]))?'hub-key':'unknown-hub-key',m[1]);
  for(const m of line.matchAll(/['"\x60]([^'"\x60\n]*\.json(?:\?[^'"\x60\n]*)?)['"\x60]/g)){
   const value=m[1],base=path.posix.basename(value.split('?')[0]);
   add(sourceByBasename.has(base)?'registered-file-reference':'unclassified-json-reference',value,sourceByBasename.get(base)||[]);
  }
  for(const m of line.matchAll(/\b(?:fetch|loadLeagueData)\s*\(\s*(?!['"\x60])([^,\n)]{1,120})/g)){
   if(!/^\s*['"\x60]/.test(m[1]))add('dynamic-access-review',m[1].trim());
  }
  for(const m of line.matchAll(/\b(?:api\.sleeper\.app|api\.sleeper\.com|fantasy\.espn\.com|site\.api\.espn\.com)\b/g))add('provider-reference-review',m[0]);
  for(const m of line.matchAll(/\b(?:19[89]\d|20[0-9]{2})\b/g))add('year-literal-review',m[0]);
  for(const m of line.matchAll(/\b(?:champion|holder|manager|currentWeek|currentSeason|recordValue|pointsFor|week)\s*(?:===|==|:|=)\s*(?:['"][^'"]{1,80}['"]|\d+(?:\.\d+)?)/gi))add('fact-literal-review',m[0]);
 }
 if(hits.length)items.push({file,hits});
}
const counts={};
for(const {hits} of items)for(const h of hits)counts[h.kind]=(counts[h.kind]||0)+1;
console.log(JSON.stringify({schema:'fellas-runtime-dependency-inventory-v2',method:'lexical candidates only; comments, fixtures, static prose and legitimate coverage constraints may match; computed paths and embedded data can still be missed; script payloads and common inline data assignments are flagged separately',scanned:runtime.length,filesWithCandidates:items.length,excludedPublicationFiles:editorial,registeredSources:mapping,derivedKeys:[...derivedKeys].sort(),counts,items},null,2));
