import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-owner-hub.mjs','--check'],{stdio:'inherit'});
const read=f=>fs.readFileSync(f,'utf8');
const data=f=>JSON.parse(read('data/'+f+'.json'));
const owners=data('fellas-central-owner-v1');
const year=owners.season,week=owners.throughWeek;
const checks={
 'Weekly GM grades':data('fellas-gm-weeks-'+year).throughWeek,
 'Home standings':data('home-current-season-v1').throughWeek,
 'Certified matchup records':data('fellas-central-certified-matchup-records-v1').coverage.throughWeek,
 'Player starts':data('fellas-central-player-starts-v1').coverage.throughWeek,
 'Draft production':data('fellas-draft-extension-'+year).throughWeek
};
for(const [name,w] of Object.entries(checks))assert.equal(w,week,name+' behind regular-season hub');
const cards=read('assets/manager-report-card-page.mjs');
assert(cards.includes('e.startSit.throughWeek')&&cards.includes('e.keepers.current.throughWeek')&&!/2026 W\d+ start\/sit accuracy/.test(cards));
const files=fs.readdirSync('.',{recursive:true}).filter(f=>!/(^|\/)(node_modules|\.git|vendor|tests|scripts|fixtures)(\/|$)/.test(f));
const known=new Set(files);
const deps=new Map();
function trace(f,seen){
 if(seen.has(f)||!known.has(f))return;
 seen.add(f);
 if(!deps.has(f)){
  const src=read(f);
  const links=[...src.matchAll(/(?:\bsrc\s*=\s*|\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+\.m?js)(?:[?#][^'"]*)?['"]/g)].map(m=>path.normalize(path.join(path.dirname(f),m[1])));
  const keys=[...src.matchAll(/\b(?:loadLeagueData|data|load)\(\s*['"]([\w-]+)['"]/g)].map(m=>m[1]);
  const direct=[...src.matchAll(/['"`][^'"`\n ]*?data(?:-integrity)?\/([\w.\/-]+\.json)/g)].map(m=>m[1]);
  const dates=[...src.matchAll(/(?:through |2026 )(?:2026 )?W(?:eek )?([1-9]|1[0-3])\b/gi)].map(m=>m[0]);
  // Keep citations visible without treating every download link as a live request.
  const citations=[...src.matchAll(/\bhref\s*=\s*['"][^'"\n ]*?data(?:-integrity)?\/([\w.\/-]+\.(?:json|csv))/gi)].map(m=>m[1]);
  const reads=[...src.matchAll(/\bfetch\s*\(\s*(?:new URL\s*\(\s*)?['"`]([^'"`\n ]+?\.(?:json|csv))(?:[?#][^'"`]*)?['"`]/gi)].map(m=>m[1]);
  for(const m of src.matchAll(/\[([^\[\]]+)\]\.map\(loadLeagueData\)/g))
   for(const key of m[1].matchAll(/['"]([\w-]+)['"]/g))keys.push(key[1]);
  deps.set(f,{links,keys,direct,dates,citations,reads});
 }
 for(const link of deps.get(f).links)trace(link,seen);
}
const pages=files.filter(x=>x.endsWith('.html')).sort().map(file=>{
 const seen=new Set();trace(file,seen);
 const collect=k=>[...new Set([...seen].filter(f=>!f.endsWith('league-data.mjs')).flatMap(f=>deps.get(f)[k]))];
 const direct=collect('direct'),dates=collect('dates'),keys=collect('keys'),citations=collect('citations'),reads=collect('reads');
 return {file,keys,direct,dates,citations,reads,modules:[...seen].slice(1),review:reads.length?'inspect direct requests':direct.some(d=>!citations.includes(d))||dates.length?'check source or snapshot':keys.length?'hub calls detected':'inspect dynamic or static content'};
});
const board=data('fellas-central-shitter-bowl-'+year),budget=data('fellas-central-roster-budget-'+year);
const summary=['## Fellas data health','',pages.length+' HTML files scanned. Static discovery cannot certify runtime values. Review archives separately.','',
 '| Source | Coverage |','|---|---|',...Object.entries(checks).map(([n,w])=>'| '+n+' | Week '+w+' |'),
 '| Owner reports | Week '+week+' |','| Final playoff results | Week '+board.throughWeek+' |','| Roster and budget | '+budget.observedAt+' |','',
 '### Direct fetch calls outside the hub',pages.filter(p=>p.citations.length).length+' pages include data citations. A link alone does not imply an independent read.',...pages.filter(p=>p.reads.length).map(p=>'- '+p.file+' — '+p.reads.join(', ')),'',
 '### Review queue',...pages.filter(p=>p.dates.length||p.direct.some(d=>!p.citations.includes(d))).slice(0,100).map(p=>'- '+p.file+' — '+[...p.dates,...p.direct].slice(0,4).join(', '))].join('\n');
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
if(process.argv.includes('--inventory'))fs.writeFileSync('hub-inventory.json',JSON.stringify(pages,null,2));
console.log(summary.slice(0,510));

assert.deepEqual(pages.filter(p=>p.reads.length).map(p=>p.file),[],'Route page requests through league-data.mjs');
