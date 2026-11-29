// Validate generated public projection against the immutable receipt and legacy scoring evidence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
export function verifyMuseumProjection(legacy){
 const html=fs.readFileSync('analytics/trade-museum.html','utf8');
 assert(html.includes("loadLeagueData('trades')"));
 assert(fs.readFileSync('assets/league-data.mjs','utf8').includes("trades:'../assets/fellas-trade-museum-data.js'"));
 assert(!html.includes('id="archive-data"'),'Independent embedded archive must not return');
 const raw=fs.readFileSync('assets/fellas-trade-museum-data.js','utf8');
 const prefix='/* Generated from the central Fellas database; do not edit. */\nwindow.FELLAS_TRADE_MUSEUM=';
 assert(raw.startsWith(prefix)&&raw.endsWith(';\n'));
 const rows=JSON.parse(raw.slice(prefix.length,-2));
 const locked=JSON.parse(fs.readFileSync('data/trade_receipts_locked_2020_2026_v1.json','utf8'));
 assert.equal(rows.length,58);assert.equal(new Set(rows.map(t=>t.id)).size,58);
 const norm=s=>({Tom:'Thommy',EvansBrandon:'Evans'})[s]??s;
 for(const t of locked.rows){
  const r=rows.find(x=>x.id===t.id);assert(r,'Missing locked receipt '+t.id);
  assert.equal(r.year,t.year);assert.equal(r.week,t.providerWeek);assert.equal(r.date,t.completedAt.slice(0,10));assert.equal(r.sides.length,t.sides.length);
  for(const s of t.sides){
   const p=r.sides.find(x=>x.rosterId===s.rosterId);assert(p);
   for(const k of ['manager','incoming','outgoing','faabIn','faabOut','picksIn','picksOut'])assert.deepEqual(p[k],s[k],t.id+' '+k);
   assert.equal(p.source_status,'VERIFIED_SOURCE');
   if(t.year===2026){
    const l=legacy.find(x=>x.id===t.id);assert(l);
    const q=l.sides.find(x=>norm(x.manager)===s.manager);assert(q);
    assert.equal(p.raw_starter_points,q.raw_starter_points);assert.equal(p.started_games,q.started_games);assert.equal(r.scoring_through_week,l.scoring_through_week);
   }
  }
 }
 assert.equal(rows.flatMap(t=>t.sides).length,118);
 assert.equal(rows.flatMap(t=>t.sides).flatMap(s=>s.incoming).length,188);
 assert(locked.cashOnlyTransfers.every(t=>!rows.some(r=>r.id===t.id)));
 const hines=rows.find(t=>t.id==='614849640176623616');assert(hines.sides.find(s=>s.manager==='Evans').incoming.some(p=>p.id==='5347'));assert(hines.sides.every(s=>s.raw_starter_points===null));
 return rows;
}
