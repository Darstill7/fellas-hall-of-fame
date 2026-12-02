// Exercise the next completed week in an isolated copy; never publish fixture scores.
import fs from 'node:fs';
import {copyWeeklyFixture} from './copy-weekly-fixture.mjs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
const root=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-weekly-fixture-'));
const read=p=>JSON.parse(fs.readFileSync(path.join(tmp,p),'utf8'));
const run=(script,args=[],env={})=>execFileSync(process.execPath,[script,...args],{cwd:tmp,stdio:'inherit',env:{...process.env,...env}});
const source='data/unified_record_book_2016_2026.json';
const receipt='data/trade_receipts_locked_2020_2026_v1.json';
const original=fs.readFileSync(source),locked=fs.readFileSync(receipt);
try{
 copyWeeklyFixture(root,tmp);
 // With complete source coverage, the approved rebuild must restore stale published receipts.
 const published='data/fellas-central-waiver-receipts-v1.json';
 const priorWaivers=fs.readFileSync(path.join(tmp,published));
 fs.writeFileSync(path.join(tmp,published),'{}\n');
 const stale=spawnSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs','--check'],{cwd:tmp,encoding:'utf8'});
 assert.notEqual(stale.status,0);assert.match(stale.stderr,/Historical receipt projection drift waiver-receipts/);
 run('scripts/rebuild-central-weekly-projections.mjs',[],{FELLAS_APPROVE_WEEKLY_IMPORT:'YES'});
 assert.deepEqual(fs.readFileSync(path.join(tmp,published)),priorWaivers);
 const gradePath=path.join(tmp,'data/fellas-central-trade-grades-v1.json'),priorGrades=fs.readFileSync(gradePath);
 fs.writeFileSync(gradePath,'{}\n');
 const staleGrade=spawnSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs','--check'],{cwd:tmp,encoding:'utf8'});
 assert.notEqual(staleGrade.status,0);assert.match(staleGrade.stderr,/Stale published grade projection/);
 run('scripts/rebuild-central-weekly-projections.mjs',[],{FELLAS_APPROVE_WEEKLY_IMPORT:'YES'});
 assert(fs.readFileSync(gradePath).equals(priorGrades),'Grade repair must restore exact bytes');
 // An apparently valid projection with a stale ranking must fail without changing bytes.
 const expandedPath=path.join(tmp,'data/expanded_records_verified_v1.json'),priorExpanded=fs.readFileSync(expandedPath);
 const staleExpanded=JSON.parse(priorExpanded);staleExpanded.categories.find(c=>c.key==='lowest-score').leaders[0].value+=1;
 fs.writeFileSync(expandedPath,JSON.stringify(staleExpanded)+'\n');
 const staleBytes=fs.readFileSync(expandedPath);
 const staleRecord=spawnSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs','--check'],{cwd:tmp,encoding:'utf8'});
 assert.notEqual(staleRecord.status,0);assert.match(staleRecord.stderr,/Stale expanded record projection/);
 assert.deepEqual(fs.readFileSync(expandedPath),staleBytes,'Check mode must not rewrite stale output');
 run('scripts/rebuild-central-weekly-projections.mjs',[],{FELLAS_APPROVE_WEEKLY_IMPORT:'YES'});
 assert.deepEqual(fs.readFileSync(expandedPath),priorExpanded,'Approved rebuild must restore exact expanded records');
 // A late exporter failure must roll back earlier writes.
 const late=path.join(tmp,'platform/export-fellas-historical-receipts.mjs'),originalExporter=fs.readFileSync(late);
 const careerPath=path.join(tmp,'data/fellas-central-career-v1.json'),originalCareer=fs.readFileSync(careerPath);
 fs.writeFileSync(careerPath,'{}\n'); // intentionally stale baseline
 fs.appendFileSync(late,"\nthrow Error('SYNTHETIC_LATE_FAILURE');\n");
 const rollback=spawnSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs'],{cwd:tmp,env:{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'YES'},encoding:'utf8'});
 assert.notEqual(rollback.status,0);assert.match(rollback.stderr,/SYNTHETIC_LATE_FAILURE/);
 assert.equal(fs.readFileSync(careerPath,'utf8'),'{}\n','Late failure must restore prior bytes');
 fs.writeFileSync(late,originalExporter);fs.writeFileSync(careerPath,originalCareer);
 const ledger=read(source),current=ledger.games.filter(g=>g.year===2026&&g.stage==='regular');
 const week=Math.max(...current.map(g=>g.week));
 if(week>=14){console.log('SKIP: current regular season already complete');process.exitCode=0;}
 else {
 const next=week+1,prior=current.filter(g=>g.week===week);
 assert.equal(prior.length,5);
 // Explicitly synthetic fixture: only the isolated canonical copy is modified.
 const games=prior.map((g,i)=>({...g,week:next,homeScore:100+i,awayScore:90+i,winner:'HOME',margin:10,source:'SYNTHETIC_TEST_ONLY'}));
 const oldCareer=read('data/fellas-central-career-v1.json');
 const oldExpanded=read('data/expanded_records_verified_v1.json');
 // Synthetic new all-time low: never written outside fixture.
 games[0].awayScore=1;games[0].margin=games[0].homeScore-1;
 ledger.games.push(...games);ledger.counts['2026'].regular+=5;
 fs.writeFileSync(path.join(tmp,source),JSON.stringify(ledger,null,2)+'\n');
 const denied=spawnSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs'],{cwd:tmp,env:{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'NO'},encoding:'utf8'});
 assert.notEqual(denied.status,0);assert.match(denied.stderr,/Approved weekly import required/);
 const lagged=spawnSync(process.execPath,['scripts/rebuild-central-weekly-projections.mjs'],{cwd:tmp,env:{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'YES'},encoding:'utf8'});
 assert.notEqual(lagged.status,0);assert.match(lagged.stderr,/Weekly coverage lag/);
 assert.match(lagged.stderr,new RegExp('starters W'+next));
 assert.match(lagged.stderr,new RegExp('waivers W'+next));
 assert.match(lagged.stderr,new RegExp('acquisitions W'+next));
 assert.deepEqual(read('data/fellas-central-career-v1.json'),oldCareer,'Rejected rebuild must not overwrite published career');
 // Independently exercise the projection math in this isolated synthetic fixture.
 // This is NOT the approved weekly import path and never bypasses its coverage gate.
 const exporters=['matchups','career','season-guide','statistical-awards','playoffs','matchup-extremes','all-play','heartbreak','brutal','trade-museum'];
 for(const name of exporters)run('platform/export-fellas-'+name+'.mjs');
 for(const name of exporters)run('platform/export-fellas-'+name+'.mjs',['--check']);
 run('scripts/regenerate-expanded-records.mjs');
 run('scripts/regenerate-expanded-records.mjs',['--check']);
 const records=read('data/expanded_records_verified_v1.json');
 assert.equal(records.categoryCount,44);
 assert.equal(records.recoveredRegularGames,oldExpanded.recoveredRegularGames+5);
 assert.equal(records.gameContributions,oldExpanded.gameContributions+10);
 assert(records.scope.includes('2026 Week '+next));
 const low=records.categories.find(c=>c.key==='lowest-score').leaders[0];
 assert.equal(low.value,1);assert.equal(low.week,next);assert.equal(low.rank,1);
 const career=read('data/fellas-central-career-v1.json');
 assert.equal(career.regularSeasonGames,oldCareer.regularSeasonGames+5);
 assert(career.caveats.includes('2026 through Week '+next+'.'));
 const season=read('data/fellas-central-season-guide-v1.json')['2026'];
 assert.equal(season.games,5*next);assert(season.standings.every(r=>r.games===next));
 assert.deepEqual(fs.readFileSync(path.join(tmp,receipt)),locked);
 console.log('PASS: synthetic Week '+next+' coverage rejection, isolated projection math, repeatability and locked receipts');
 }
}finally{
 fs.rmSync(tmp,{recursive:true,force:true});
 assert.deepEqual(fs.readFileSync(source),original);
 assert.deepEqual(fs.readFileSync(receipt),locked);
}
