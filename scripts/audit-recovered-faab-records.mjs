// Independent FAAB record verification from relational receipts, including zero-activity managers.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
try{
 const rows=db.prepare(`
 WITH covered AS (
 SELECT c.year FROM waiver_receipt_coverage c WHERE c.through_week>=18
 AND EXISTS(SELECT 1 FROM championship_matchup p WHERE json_extract(p.payload,'$.year')=c.year)
 ), roster AS (
 SELECT i.year,CASE WHEN i.manager='Tom' THEN 'Thommy' ELSE i.manager END AS manager
 FROM identity i JOIN covered c USING(year)
 ), claims AS (
 SELECT w.year,w.id,w.status,w.bid,CASE WHEN m.value='Tom' THEN 'Thommy' ELSE m.value END AS manager
 FROM waiver_receipt w JOIN covered c USING(year) JOIN json_each(w.managers) m
 )
 SELECT r.manager,r.year,
 sum(CASE WHEN c.status='complete' THEN 1 ELSE 0 END) AS completedClaims,
 sum(CASE WHEN c.status='complete' AND c.bid>0 THEN 1 ELSE 0 END) AS paidWins,
 sum(CASE WHEN c.status='complete' AND c.bid=0 THEN 1 ELSE 0 END) AS zeroDollarWins,
 sum(CASE WHEN c.status='failed' THEN 1 ELSE 0 END) AS failedClaims,
 sum(CASE WHEN c.status='complete' THEN c.bid ELSE 0 END) AS completedBidSpend
 FROM roster r LEFT JOIN claims c ON r.year=c.year AND r.manager=c.manager
 GROUP BY r.year,r.manager ORDER BY r.year,r.manager
 `).all();
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(r=>{const c=JSON.parse(r.payload);return [c.id,c]}));
 const checks=[];
 const norm=n=>n==='Tom'?'Thommy':n;
 function verify(id,observed){
  const c=candidates.get(id);assert(c,id);assert.equal(observed.length,c.entries,id+' population');
  const best=Math[c.direction==='low'?'min':'max'](...observed.map(r=>r.value));
  const key=r=>JSON.stringify([norm(r.manager),r.year??null,r.week??null,r.value]);
  assert.deepEqual(observed.filter(r=>r.value===best).map(key).sort(),c.holders.map(key).sort(),id+' rank-one evidence');
  checks.push({id,entries:observed.length,value:best,holders:[...new Set(observed.filter(r=>r.value===best).map(r=>r.manager))].sort()});
 }
 for(const r of rows){assert.equal(r.completedClaims,r.paidWins+r.zeroDollarWins);assert(r.completedBidSpend>=r.paidWins);}
 for(const metric of ['completedClaims','paidWins','zeroDollarWins','failedClaims','completedBidSpend']){
  const season=rows.map(r=>({manager:r.manager,year:r.year,value:r[metric]}));
  verify('faab-season-'+metric+'-max',season);verify('faab-season-'+metric+'-min',season);
  const career=new Map();for(const r of rows)career.set(r.manager,(career.get(r.manager)??0)+r[metric]);
  verify('faab-career-'+metric+'-max',[...career].map(([manager,value])=>({manager,value})));
 }
 const winning=db.prepare(`
 SELECT w.year,w.week,w.id,w.bid AS value,CASE WHEN json_extract(w.managers,'$[0]')='Tom' THEN 'Thommy' ELSE json_extract(w.managers,'$[0]') END AS manager
 FROM waiver_receipt w JOIN waiver_receipt_coverage c USING(year)
 WHERE w.status='complete' AND c.through_week>=18
 AND EXISTS(SELECT 1 FROM championship_matchup p WHERE json_extract(p.payload,'$.year')=w.year)
 `).all();
 verify('faab-largest-winning-bid',winning);
 assert.equal(checks.length,16);
 console.log('FAAB AUDIT '+JSON.stringify({status:'PASS',categories:checks.length,managerSeasons:rows.length,years:[...new Set(rows.map(r=>r.year))],successfulClaims:winning.length,checks}));
}finally{db.close()}
