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
const exporters=['matchups','career','season-guide','statistical-awards','playoffs','matchup-extremes','all-play','heartbreak','brutal','trade-museum'];
for(const name of exporters)run('platform/export-fellas-'+name+'.mjs',check?['--check']:[]);
run('platform/export-fellas-historical-receipts.mjs',['--validate-only']);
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
