// Read-only crosswalk: legacy raw starter snapshot versus current strict central model.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const legacy=read('data/trade_museum_stage66.json').filter(t=>t.year===2026);
const grades=read('data/fellas-central-trade-grades-v1.json').rows.filter(t=>t.year===2026);
const locked=read('data/trade_receipts_locked_2020_2026_v1.json').rows.filter(t=>t.year===2026);
const ledger=read('data/unified_record_book_2016_2026.json').games.filter(g=>g.year===2026&&g.stage==='regular');
const week=Math.max(...ledger.map(g=>g.week));
const norm=n=>n==='Tom'?'Thommy':n;
const rows=[];
for(const t of locked){
 const old=legacy.find(x=>x.id===t.id);assert(old,'Missing legacy trade '+t.id);
 for(const side of t.sides){
  const l=old.sides.find(s=>norm(s.manager)===side.manager),matches=grades.filter(g=>g.id===t.id&&g.manager===side.manager);
  assert(l&&matches.length===1,'Missing or ambiguous side '+t.id+' '+side.manager);
  const g=matches[0];
  assert(Number.isInteger(g.throughWeek)&&g.throughWeek<=week);
  rows.push({id:t.id,manager:side.manager,legacyWeek:old.scoring_through_week,legacyPoints:l.raw_starter_points,legacyStarts:l.started_games,centralWeek:g.throughWeek,centralPoints:g.points,centralStarts:g.starts,centralGrade:g.candidate?.grade??null,classification:g.classification,blockers:g.blockers,pointDifference:Number.isFinite(g.points)&&Number.isFinite(l.raw_starter_points)?Math.round((g.points-l.raw_starter_points)*100)/100:null});
 }
}
assert.equal(rows.length,grades.length,'Unmatched central grade side');
const report={canonicalWeek:week,lockedTrades:locked.length,sides:rows.length,centralCurrent:rows.filter(r=>r.centralWeek===week).length,legacyCurrent:rows.filter(r=>r.legacyWeek===week).length,scope:'Legacy raw starter attribution and strict model attribution may differ; never overwrite one with the other without boundary reconciliation.',rows};
console.log(JSON.stringify(report,null,2));
assert.equal(report.centralCurrent,rows.length,'Central grade projection is stale');
