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
