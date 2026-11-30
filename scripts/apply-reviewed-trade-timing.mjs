// Apply completed timing audit to the museum, preserving prior-season records.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
if(process.env.FELLAS_APPROVE_TRADE_MUSEUM!=='YES')throw Error('Explicit human approval required for scoring refresh');
execFileSync(process.execPath,['scripts/verify-locked-trade-receipts.mjs'],{stdio:'inherit'});
const audit=JSON.parse(execFileSync(process.execPath,['scripts/audit-trade-starter-timing.mjs'],{encoding:'utf8'}));
assert.equal(audit.status,'COMPLETE');
const path='data/trade_museum_stage66.json',htmlPath='analytics/trade-museum.html';
const museum=JSON.parse(fs.readFileSync(path,'utf8'));
const before=fs.readFileSync(htmlPath,'utf8');
assert(before.includes("loadLeagueData('trades')")&&!before.includes('id="archive-data"'),'Museum must use generated central projection');
const locked=JSON.parse(fs.readFileSync('data/trade_receipts_locked_2020_2026_v1.json','utf8'));
const original=structuredClone(museum);
const lockedIds=new Set(locked.rows.filter(t=>t.year===2026).map(t=>String(t.id)));
assert.deepEqual(museum.filter(t=>t.year===2026).map(t=>String(t.id)).sort(),[...lockedIds].sort(),'Scoring snapshot must match locked 2026 transaction IDs');
const lookup=new Map(audit.audits.map(t=>[String(t.id),t]));
assert.equal(museum.filter(t=>t.year===2026).length,lookup.size);
for(const t of museum.filter(t=>t.year===2026)){
 const a=lookup.get(String(t.id));assert(a);assert.equal(a.week,t.week);
 assert.equal(t.sides.length,a.sides.length);
 for(const s of t.sides){
  const v=a.sides.find(x=>x.manager===(s.manager==='Tom'?'Thommy':s.manager));
  assert(v?.complete);s.raw_starter_points=v.verified_points;s.started_games=v.verified_start_count;
 }
 t.scoring_through_week=audit.through_week;t.comparison_status='raw_only';
 t.evidence='Verified finalized Sleeper receiving-roster starters through completed Week '+audit.through_week+'; eligible transaction-week starts included using archived game-date evidence. Not a lineup-, keeper-, FAAB- or replacement-adjusted verdict.';
 lookup.delete(String(t.id));
}
assert.equal(lookup.size,0);
const strip=t=>{const x=structuredClone(t);delete x.scoring_through_week;delete x.evidence;delete x.comparison_status;for(const s of x.sides){delete s.raw_starter_points;delete s.started_games}return x};
for(let i=0;i<museum.length;i++)assert.deepEqual(museum[i].year===2026?strip(museum[i]):museum[i],original[i].year===2026?strip(original[i]):original[i],'Unexpected non-scoring modification');
if(process.argv.includes('--dry-run')){console.log('DRY RUN: verified scoring only; no writes');process.exit(0);}
const backup=fs.readFileSync(path);
const projection='assets/fellas-trade-museum-data.js',projectionBackup=fs.readFileSync(projection);
try{
 fs.writeFileSync(path,JSON.stringify(museum,null,2)+'\n');
 execFileSync(process.execPath,['platform/build-fellas-central-db.mjs'],{stdio:'inherit'});
 execFileSync(process.execPath,['platform/export-fellas-trade-museum.mjs'],{stdio:'inherit'});
 execFileSync(process.execPath,['platform/export-fellas-trade-museum.mjs','--check'],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/verify-locked-trade-receipts.mjs'],{stdio:'inherit'});
}catch(e){fs.writeFileSync(path,backup);fs.writeFileSync(projection,projectionBackup);throw e;}
console.log('Museum scoring refreshed through Week '+audit.through_week+'; historical seasons untouched.');
