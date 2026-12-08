// Exercise the real preparation command in an isolated temporary clone only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
const root=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-editorial-'));
const run=(cmd,args,cwd=tmp)=>execFileSync(cmd,args,{cwd,encoding:'utf8',maxBuffer:20*1024*1024});
try{
 run('git',['clone','--quiet','--shared',root,tmp],root);
 const ledgerPath='data/unified_record_book_2016_2026.json';
 const historical='e2d46f67f2c2d98db65b6525891fa54305679f09';
 const ledger=JSON.parse(run('git',['show',historical+':'+ledgerPath]));
 const week12=ledger.games.filter(g=>g.year===2026&&g.stage==='regular'&&g.week===12);
 assert.equal(week12.length,5);
 // Synthetic week solely tests the software. Never export this ledger or its commit.
 ledger.games=ledger.games.filter(g=>g.year!==2026||g.week<=12);
 ledger.games.push(...week12.map(g=>({...g,week:13})),...week12.map(g=>({...g,week:14})));
 fs.writeFileSync(path.join(tmp,ledgerPath),JSON.stringify(ledger));
 run('git',['add',ledgerPath]);run('git',['-c','user.name=Test fixture','-c','user.email=fixture@example.invalid','commit','-qm','TEST ONLY synthetic week']);
 const sourceCommit=run('git',['rev-parse','HEAD']).trim();
 const common={year:2026,sourceCommit,title:'TEST ONLY: editorial rehearsal',subtitle:'Not for publication',lead:'Synthetic fixture, not league news.',teaser:'TEST ONLY'};
 const roasts=week12.map(g=>({winner:g.winner==='HOME'?g.home:g.away,loser:g.winner==='HOME'?g.away:g.home,headline:'Fixture',copy:'Fixture only & <unsafe>'}));
 const recap={...common,week:14,roasts,awards:['Fixture'],records:['No record claims'],commissioner:['Fixture'],standingsNote:'Synthetic fixture'};
 const names=[...new Set(week12.flatMap(g=>[g.home,g.away]))];
 const preview={...common,week:14,issue:5,snapshotAt:'2026-12-10T08:00:00-05:00',scheduleSource:'Sleeper',transactionSource:'Sleeper',evidence:[{label:'TEST ONLY',url:'https://api.sleeper.app/v1/league/1340027406009761792/matchups/14'},{label:'TEST ONLY',url:'https://api.sleeper.app/v1/league/1340027406009761792/transactions/14'}],sections:Object.fromEntries(['games','deadline','roast','records','playoffs','seating','lines','closing'].map(k=>[k,{heading:k,paragraphs:['Synthetic test only']} ])),managers:names.map(name=>({name,copy:'Fixture'})),matchups:week12.map(g=>({home:g.home,away:g.away,pick:g.home,copy:'Fixture',line:'Fixture only'})),shitter:{name:names[0],copy:'Fixture'}};
 const prepare=(kind,data,success)=>{const p=path.join(tmp,'test-input.json');fs.writeFileSync(p,JSON.stringify(data));const r=spawnSync('node',['scripts/prepare-editorial-edition.mjs',kind,p],{cwd:tmp,encoding:'utf8'});assert.equal(r.status===0,success,r.stdout+'\n'+r.stderr)};
 for(const [kind,data,dir,slug] of [['hangover',recap,'tuesday-hangover','2026-week-14'],['shitter',preview,'weekly-shitter','issue-05']]){
  const archive=path.join(tmp,dir,'index.html'),article=path.join(tmp,dir,slug+'.html'),image=path.join(tmp,dir,'assets',slug+'-social.jpg');
  const original=fs.readFileSync(archive);
  prepare(kind,{...data,sourceCommit:historical},false);
  assert.deepEqual(fs.readFileSync(archive),original);assert(!fs.existsSync(article)&&!fs.existsSync(image));
  prepare(kind,data,true);
  const html=fs.readFileSync(article,'utf8');assert(html.includes('TEST ONLY'));assert(fs.existsSync(image));assert(fs.readFileSync(archive,'utf8').includes(slug+'.html'));
  const bytes=[archive,article,image].map(p=>fs.readFileSync(p));
  prepare(kind,data,false);[archive,article,image].forEach((p,i)=>assert.deepEqual(fs.readFileSync(p),bytes[i]));
  console.log('PASS '+kind+' generation, stale source rollback, archive update and duplicate refusal');
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
