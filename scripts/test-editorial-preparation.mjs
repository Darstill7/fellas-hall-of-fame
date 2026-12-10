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
 // Verify duplicate protection against an actual published edition before resetting
 // the isolated fixture clone. Never overwrite a real edition with a rehearsal.
 for(const [kind,data,dir,slug] of [['hangover',recap,'tuesday-hangover','2026-week-14'],['shitter',preview,'weekly-shitter','issue-05']]){
  const paths=[path.join(tmp,dir,'index.html'),path.join(tmp,dir,slug+'.html'),path.join(tmp,dir,'assets',slug+'-social.jpg')];
  if(paths.slice(1).some(p=>fs.existsSync(p))){
   const before=paths.map(p=>fs.existsSync(p)?fs.readFileSync(p):null);
   const input=path.join(tmp,'test-input.json');fs.writeFileSync(input,JSON.stringify(data));
   const r=spawnSync('node',['scripts/prepare-editorial-edition.mjs',kind,input],{cwd:tmp,encoding:'utf8'});
   assert.notEqual(r.status,0);assert((r.stdout+'\n'+r.stderr).includes('Refuse to overwrite'));
   paths.forEach((p,i)=>assert.deepEqual(fs.existsSync(p)?fs.readFileSync(p):null,before[i]));
   console.log('PASS existing '+slug+' protected against overwrite');
  }
 }
 // Freeze the starting archives for synthetic generation. The historical pin
 // is fetched by the workflow; it contains Hangover W12 and Shitter Issue 04.
 // Reset fixture-target publication paths ONLY in the temporary clone.
 const archiveBaseline='dda47557aa7a7b012c6d16fd7f313b929ff76984';
 for(const [dir,pattern,threshold] of [['tuesday-hangover',/^2026-week-([0-9]+)[.]html$/,13],['weekly-shitter',/^issue-([0-9]+)[.]html$/,5]]){
  const dirPath=path.join(tmp,dir);
  for(const name of fs.readdirSync(dirPath)){
   const match=name.match(pattern);if(!match||Number(match[1])<threshold)continue;
   const slug=name.slice(0,-5);fs.rmSync(path.join(dirPath,name),{force:true});
   for(const ext of ['jpg','svg','png'])fs.rmSync(path.join(dirPath,'assets',slug+'-social.'+ext),{force:true});
  }
  fs.writeFileSync(path.join(dirPath,'index.html'),run('git',['show',archiveBaseline+':'+dir+'/index.html']));
 }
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

 // Derive synthetic playoff seeds from the synthetic final regular-season ledger.
 const ranked=names.map(name=>{let w=0,pf=0;for(const g of ledger.games.filter(g=>g.year===2026&&g.stage==='regular'&&(g.home===name||g.away===name))){const p=g.home===name?g.homeScore:g.awayScore,q=g.home===name?g.awayScore:g.homeScore;w+=p>q?1:0;pf+=Math.round(p*100)}return {name,w,pf}}).sort((a,b)=>b.w-a.w||b.pf-a.pf);
 const seeds=ranked.slice(0,6).map((r,i)=>({manager:r.name,seed:i+1}));
 const n=i=>seeds[i-1].manager;
 const game=(home,away)=>({home,away,homeScore:120,awayScore:100,winner:home});
 const opening=[game(n(3),n(6)),game(n(4),n(5))],semi=[game(n(1),n(4)),game(n(2),n(3))],final=[game(n(1),n(2))];
 const commit=()=>{run('git',['add','data-integrity/postseason-editorial']);run('git',['-c','user.name=Test fixture','-c','user.email=fixture@example.invalid','commit','-qm','TEST ONLY postseason evidence']);return run('git',['rev-parse','HEAD']).trim()};
 for(const week of [15,16,17])for(const kind of ['shitter','hangover']){
  const status=kind==='hangover'?'final':'preview';
  const current=({15:opening,16:semi,17:final})[week];
  const evidence={schema:'fellas-postseason-editorial-evidence-v1',year:2026,week,league:'1340027406009761792',provider:'Sleeper',status,observedAt:'2026-12-29T12:00:00Z',regularSeasonCommit:sourceCommit,evidence:preview.evidence,round:({15:'opening',16:'semifinal',17:'final'})[week],seeds,priorRounds:[{week:15,games:opening},{week:16,games:semi}].slice(0,week-15),titleGames:current.map(g=>status==='final'?g:{home:g.home,away:g.away}),byes:week===15?[n(1),n(2)]:[],shitterBowl:ranked.slice(6).map((r,i)=>{const weeks=Array.from({length:week-14-(status==='preview'?1:0)},(_,j)=>({week:15+j,points:90+i+j}));return {manager:r.name,weeks,cumulativePoints:weeks.reduce((s,w)=>s+w.points,0)}})};
  const folder=path.join(tmp,'data-integrity/postseason-editorial');fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'2026-week'+week+'-'+status+'.json'),JSON.stringify(evidence));
  const evidenceCommit=commit();
  const data=kind==='hangover'?{...recap,week,evidenceCommit,roasts:current.map(g=>({winner:g.winner,loser:g.away,headline:'Fixture',copy:'Fixture only'}))}:{...preview,week,issue:week-9,evidenceCommit,matchups:current.map(g=>({home:g.home,away:g.away,pick:g.home,copy:'Fixture',line:'Fixture only'}))};
  const dir=kind==='hangover'?'tuesday-hangover':'weekly-shitter',slug=kind==='hangover'?'2026-week-'+week:'issue-'+String(week-9).padStart(2,'0');
  const article=path.join(tmp,dir,slug+'.html'),image=path.join(tmp,dir,'assets',slug+'-social.jpg'),archive=path.join(tmp,dir,'index.html');
  const before=fs.readFileSync(archive);
  prepare(kind,{...data,evidenceCommit:'0'.repeat(40)},false);
  assert.deepEqual(fs.readFileSync(archive),before);assert(!fs.existsSync(article)&&!fs.existsSync(image));
  prepare(kind,data,true);
  const html=fs.readFileSync(article,'utf8');assert(html.includes('TEST ONLY')&&html.includes('Shitter Bowl')&&html.includes('reviewed postseason evidence'));
  assert.equal(html.includes('Shitter of the Year:'),week===17&&kind==='hangover');
  const bytes=[article,image,archive].map(p=>fs.readFileSync(p));
  prepare(kind,data,false);[article,image,archive].forEach((p,i)=>assert.deepEqual(fs.readFileSync(p),bytes[i]));
  console.log('PASS postseason '+kind+' Week '+week+' full generation, verification, rollback and duplicate refusal');
 }
 if(process.argv.includes('--browser'))console.log(run('node',[path.join(root,'scripts/verify-editorial-fixture-browser.mjs'),tmp],root));
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
