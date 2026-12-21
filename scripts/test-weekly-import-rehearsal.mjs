import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {verifyWeeklyInputCoverage} from './verify-weekly-input-coverage.mjs';
const ledgerPath='data/unified_record_book_2016_2026.json';
const ledger=JSON.parse(fs.readFileSync(ledgerPath,'utf8'));
const seasonGames=ledger.games.filter(g=>g.year===2026&&g.stage==='regular');
const latestWeek=Math.max(0,...seasonGames.map(g=>g.week));
const fixtureWeek=latestWeek+1;
const lastFive=seasonGames.filter(g=>g.week===latestWeek);
if(lastFive.length!==5||latestWeek>14)throw Error('Fixture needs five verified current-week games within the regular season');
const file='data-integrity/sleeper-sync-candidates/2026-week'+fixtureWeek+'.json';
const usingReviewedCandidate=fs.existsSync(file);
// When a real next-week candidate is staged for review, exercise its dry-run
// without overwriting or deleting it. Otherwise use a disposable synthetic fixture.
const sourceFiles=[ledgerPath,'data/season_weekly_matchups_2016_2026_v1.json','data/all_time_luck_ratings_v1.json','data/career_core_generated.json','data/season_guide.json'];
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const before=sourceFiles.map(hash);
verifyWeeklyInputCoverage(latestWeek);
// A deliberately incomplete evidence bundle must fail before canonical import.
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
let rejectedCoverage=false;
try{verifyWeeklyInputCoverage(latestWeek,p=>{const d=read(p);if(p==='data/acquisitions_2026.json')d.weeks=d.weeks.filter(w=>w.week!==latestWeek);return d})}catch(e){if(!String(e).includes('acquisitions W'+latestWeek))throw e;rejectedCoverage=true;}
if(!rejectedCoverage)throw Error('Weekly preflight accepted incomplete acquisitions');
fs.mkdirSync('data-integrity/sleeper-sync-candidates',{recursive:true});
const fixture={status:'REVIEW_REQUIRED',league:'1340027406009761792',year:2026,week:fixtureWeek,matchupCount:5,games:lastFive.map(g=>({...g,week:fixtureWeek,source:'SYNTHETIC_TEST_ONLY'}))};
try{
 if(!usingReviewedCandidate)fs.writeFileSync(file,JSON.stringify(fixture));
 const run=(approve)=>spawnSync(process.execPath,['scripts/apply-reviewed-sleeper-week.mjs',file,'--dry-run'],{encoding:'utf8',env:{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:approve}});
 const rejected=run('NO');
 if(rejected.status===0||!rejected.stderr.includes('Human approval required'))throw Error('Approval safeguard failed: '+rejected.stderr);
 const approved=run('YES');
 if(latestWeek===14){
  // After the finale the regular-season importer must reject another week.
  if(approved.status===0 || !approved.stderr.includes('Noncontiguous or postseason week'))
   throw Error('Postseason boundary was not enforced: '+approved.stderr);
  // Retain a positive dry run by replaying the approved finale in isolation.
  const dir=fs.mkdtempSync(join(tmpdir(),'fellas-rehearsal-'));
  try{
   const finale='data-integrity/sleeper-sync-candidates/2026-week14.json';
   for(const path of [ledgerPath,sourceFiles[1],sourceFiles[2],finale]){
    const target=join(dir,path);
    fs.mkdirSync(dirname(target),{recursive:true});
    fs.copyFileSync(path,target);
   }
   const prior=read(ledgerPath);
   prior.games=prior.games.filter(g=>!(g.year===2026&&g.stage==='regular'&&g.week===14));
   prior.counts['2026'].regular-=5;
   const mirror=read(sourceFiles[1]), season=mirror.bySeason['2026'];
   season.games=season.games.filter(g=>!(g.stage==='regular'&&g.week===14));
   season.regularGames=65;
   fs.writeFileSync(join(dir,ledgerPath),JSON.stringify(prior));
   fs.writeFileSync(join(dir,sourceFiles[1]),JSON.stringify(mirror));
   const replay=spawnSync(process.execPath,[resolve('scripts/apply-reviewed-sleeper-week.mjs'),finale,'--dry-run'],
    {cwd:dir,encoding:'utf8',env:{...process.env,FELLAS_APPROVE_WEEKLY_IMPORT:'YES'}});
   if(replay.status!==0 || !replay.stdout.includes('DRY RUN PASS: staged Week 14'))
    throw Error('Finale replay failed: '+replay.stderr);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }else if(approved.status!==0||!approved.stdout.includes('DRY RUN PASS'))throw Error('Synthetic dry-run failed: '+approved.stderr+' '+approved.stdout);
 const after=sourceFiles.map(hash);
 if(after.some((h,i)=>h!==before[i]))throw Error('Dry-run mutated canonical files');
 if(latestWeek===14)console.log('WEEKLY IMPORT REHEARSAL PASS: Week 14 replayed, Week 15 rejected, no canonical file changes');
 else console.log('WEEKLY IMPORT REHEARSAL PASS: '+(usingReviewedCandidate?'review candidate':'synthetic fixture')+' Week '+fixtureWeek+', approved dry-run validated; no canonical file changes');
}finally{if(!usingReviewedCandidate)fs.rmSync(file,{force:true})}
