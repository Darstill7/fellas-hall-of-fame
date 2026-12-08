// Validate generated public projection against immutable central receipts and unified scoring.
import assert from 'node:assert/strict';
import fs from 'node:fs';
export function verifyMuseumProjection(){
 const html=fs.readFileSync('analytics/trade-museum.html','utf8');
 assert(html.includes("loadLeagueData('trades')"));
 assert(fs.readFileSync('assets/league-data.mjs','utf8').includes("trades:'../assets/fellas-trade-museum-data.js'"));
 assert(!html.includes('id="archive-data"'),'Independent embedded archive must not return');
 assert(!html.includes('raw_starter_points'),'Legacy score consumer must not return');
 const raw=fs.readFileSync('assets/fellas-trade-museum-data.js','utf8');
 const prefix='/* Generated from the central Fellas database; do not edit. */\nwindow.FELLAS_TRADE_MUSEUM=';
 assert(raw.startsWith(prefix)&&raw.endsWith(';\n'));
 const rows=JSON.parse(raw.slice(prefix.length,-2));
 const locked=JSON.parse(fs.readFileSync('data/trade_receipts_locked_2020_2026_v1.json','utf8'));
 const grades=JSON.parse(fs.readFileSync('data/fellas-central-trade-grades-v1.json','utf8'));
 assert.equal(rows.length,58);assert.equal(new Set(rows.map(t=>t.id)).size,58);
 const seen=new Set();
 for(const t of locked.rows){
  const r=rows.find(x=>x.id===t.id);assert(r,'Missing locked receipt '+t.id);
  assert.equal(r.year,t.year);assert.equal(r.week,t.providerWeek);assert.equal(r.date,t.completedAt.slice(0,10));assert.equal(r.sides.length,t.sides.length);
  assert.equal(r.comparison_status,'central_attribution');
  for(const s of t.sides){
   const p=r.sides.find(x=>x.rosterId===s.rosterId);assert(p);
   for(const k of ['manager','incoming','outgoing','faabIn','faabOut','picksIn','picksOut'])assert.deepEqual(p[k],s[k],t.id+' '+k);
   assert.equal(p.source_status,'VERIFIED_SOURCE');
   const matches=grades.rows.filter(g=>g.id===t.id&&g.manager===s.manager);assert.equal(matches.length,1);
   const g=matches[0],key=t.id+'|'+s.manager;assert(!seen.has(key));seen.add(key);
   const available=Number.isFinite(g.points)&&Number.isInteger(g.starts)&&g.starts>=0;
   assert.equal(p.attributed_starter_points,available?g.points:null);
   assert.equal(p.attributed_started_games,available?g.starts:null);
   assert.equal(p.scoring_through_week,g.throughWeek);assert.equal(r.scoring_through_week,g.throughWeek);
   assert.equal(p.provisional,g.provisional);assert.equal(p.grade,g.candidate?.grade??null);
   assert.equal(p.classification,g.classification);assert.deepEqual(p.blockers,g.blockers);
   assert(!Object.hasOwn(p,'raw_starter_points')&&!Object.hasOwn(p,'started_games'));
  }
 }
 assert.equal(seen.size,grades.rows.length);
 assert.equal(rows.flatMap(t=>t.sides).length,118);assert.equal(rows.flatMap(t=>t.sides).flatMap(s=>s.incoming).length,188);
 assert(locked.cashOnlyTransfers.every(t=>!rows.some(r=>r.id===t.id)));
 const hines=rows.find(t=>t.id==='614849640176623616');assert(hines.sides.find(s=>s.manager==='Evans').incoming.some(p=>p.id==='5347'));
 return rows;
}
