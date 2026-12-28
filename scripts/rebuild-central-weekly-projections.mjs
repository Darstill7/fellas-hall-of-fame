// Approved weekly build only; historical evidence is never fetched or rewritten here.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const check=process.argv.includes('--check');
if(!check&&process.env.FELLAS_APPROVE_WEEKLY_IMPORT!=='YES')throw Error('Approved weekly import required');
const run=(script,args=[])=>execFileSync(process.execPath,[script,...args],{stdio:'inherit'});
run('scripts/verify-locked-trade-receipts.mjs');
run('platform/build-fellas-central-db.mjs');
run('scripts/verify-domain-coverage.mjs');
const exporters=['matchups','career','season-guide','statistical-awards','playoffs','matchup-extremes','all-play','heartbreak','brutal','certified-matchup-records'];
// Only generated outputs may change; preserve the previous coherent release if any exporter fails.
const published=['matchups','career','season-guide','statistical-awards','playoffs','highest-matchups','lowest-matchups','fortune','luck-performance','all-play','heartbreak','brutal','espn-draft-board','draft-receipts','waiver-receipts','keeper-selections','keeper-tracker','acquisition-receipts','manager-acquisition-seasons'].map(name=>'data/fellas-central-'+name+'-v1.json').concat('assets/fellas-trade-museum-data.js','data/fellas-central-trade-grades-v1.json','data/expanded_records_verified_v1.json','data/fellas-central-certified-matchup-records-v1.json');
const researchBundle='data/fellas-next-major-website-bundle-v1.json';
// Once explicitly installed, research follows the same reviewed weekly rollback boundary.
// Initial publication is never triggered by ordinary weekly matchup approval.
const researchEnabled=fs.existsSync(researchBundle);
const startPath='data/fellas-central-player-starts-v1.json';
published.push('data/fellas-central-owner-v1.json');
if(researchEnabled)published.push(researchBundle,startPath);
const previous=check?null:new Map(published.map(path=>[path,fs.existsSync(path)?fs.readFileSync(path):null]));
try{
 for(const name of exporters)run('platform/export-fellas-'+name+'.mjs',check?['--check']:[]);
 run('platform/export-fellas-historical-receipts.mjs',check?['--check']:[]);
 run('scripts/rebuild-trade-grade-projection.mjs',['--db-ready',...(check?['--check']:[])]);
 run('platform/export-fellas-trade-museum.mjs',check?['--check']:[]);
 if(!check)run('scripts/regenerate-expanded-records.mjs');
 run('scripts/regenerate-expanded-records.mjs',['--check']);
 // Ownership is a derived view of these same projections. Validate after all
 // exporters finish, inside the rollback boundary, before publication.
 for(const audit of ['legendary','weekly-postseason','expanded','specialist']){
  const file=audit==='legendary'?'scripts/audit-unified-legendary-ownership.mjs':audit==='weekly-postseason'?'scripts/audit-unified-weekly-postseason.mjs':'scripts/audit-unified-'+audit+'-ownership.mjs';
  run(file);
 }
 run('scripts/test-certified-matchup-discovery.mjs');
 // Validate all written projections again before returning a successful rebuild.
 if(!check){
  for(const name of exporters)run('platform/export-fellas-'+name+'.mjs',['--check']);
  run('platform/export-fellas-historical-receipts.mjs',['--check']);
  run('scripts/rebuild-trade-grade-projection.mjs',['--db-ready','--check']);
  run('platform/export-fellas-trade-museum.mjs',['--check']);
 }
if(researchEnabled){
 // During the reviewed release workflow only, refresh NFL scoring after the
 // certified matchup projection advances, before building the research bundle.
 const nflPath='data-integrity/nfl-season-scoring/2026.json';
 if(fs.existsSync(nflPath)){
  const nfl=JSON.parse(fs.readFileSync(nflPath)),cutoff=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json')).coverage;
  if(nfl.throughWeek!==cutoff.throughWeek){
   assert(!check&&process.env.FELLAS_APPROVE_NFL_WEEKLY_REFRESH==='YES','Installed NFL rankings stale at approved cutoff');
   assert.equal(nfl.throughWeek+1,cutoff.throughWeek,'NFL ranking refresh must advance exactly one week');
   const os=await import('node:os'),path=await import('node:path');
   const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fellas-approved-nfl-'));
   previous.set(nflPath,fs.readFileSync(nflPath));
   try{
    run('scripts/stage-current-nfl-rankings.mjs',[dir]);
    execFileSync(process.execPath,['scripts/install-current-nfl-rankings.mjs',dir],{stdio:'inherit',env:{...process.env,FELLAS_APPROVE_CURRENT_NFL_RANKINGS:'YES'}});
    run('platform/build-fellas-central-db.mjs');
   }finally{fs.rmSync(dir,{recursive:true,force:true});}
  }
 }
 if(!check){
  execFileSync(process.execPath,['scripts/install-next-major-publication.mjs'],{stdio:'inherit',env:{...process.env,FELLAS_APPROVE_RESEARCH_PUBLICATION:'YES'}});
 }
 run('scripts/install-next-major-publication.mjs',['--check']);
 const log=execFileSync(process.execPath,['platform/export-fellas-player-career-preview.mjs','--start-log'],{maxBuffer:32*1024*1024});
 if(!check)fs.writeFileSync(startPath,log);
 assert(fs.readFileSync(startPath).equals(log),'Player starts differ from central starter evidence');
 run('scripts/build-player-start-log.mjs',['--check']);
}
run('scripts/build-owner-hub.mjs',check?['--check']:[]);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const source=read('data/unified_record_book_2016_2026.json'),projection=read('data/fellas-central-matchups-v1.json');
const rows=d=>d.games.filter(g=>g.year===2026&&g.stage==='regular');
const week=Math.max(...rows(source).map(g=>g.week));
assert.equal(rows(projection).length,5*week);
assert.equal(Math.max(...rows(projection).map(g=>g.week)),week);
for(const g of rows(source)){
 const id=[g.year,g.week,...[g.home,g.away].sort()].join(':');
 const p=rows(projection).find(x=>x.id===id);
 assert(p,'Missing central game '+id);
 for(const k of ['home','away','homeScore','awayScore','winner'])assert.equal(p[k],g[k],id+' '+k);
}
console.log('PASS: central weekly projection parity through Week '+week);
}catch(error){if(previous)for(const [path,bytes] of previous){if(bytes===null)fs.rmSync(path,{force:true});else fs.writeFileSync(path,bytes);}throw error;}
