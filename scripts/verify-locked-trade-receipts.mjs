import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const blob=p=>{const b=fs.readFileSync(p);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const path="data/trade_receipts_locked_2020_2026_v1.json";
const locked=read(path);
assert.equal(blob(path),"8dde32f00327e5fa2930d0da4a4b33b57020fd6d",'Locked receipt ledger changed: require explicit source-backed version migration');
assert.equal(locked.rows.length,58);
assert.equal(locked.cashOnlyTransfers.length,3);
assert.equal(new Set([...locked.rows,...locked.cashOnlyTransfers].map(r=>r.id)).size,61);
const reconstructed=[];
const sorted=a=>a.sort().join('|');
const pick=p=>[String(p.season),Number(p.round),String(p.original_team_id)].join(':');
for(const [p,sha] of Object.entries(locked.sources)){
 assert.equal(blob(p),sha,'Original source changed: '+p);
 const s=read(p);
 for(const t of s.rows.filter(t=>t.type==='trade'&&t.status==='complete')){
  const sides=t.trade_sides.map(x=>({rosterId:String(x.team_id),manager:s.managerMap[x.team_id],incoming:x.acquired.map(p=>({id:p.id,name:p.name})).sort((a,b)=>a.id.localeCompare(b.id)),outgoing:x.gave_up.map(p=>({id:p.id,name:p.name})).sort((a,b)=>a.id.localeCompare(b.id)),faabIn:x.faab_acquired??0,faabOut:x.faab_gave_up??0,picksIn:(x.draft_picks_acquired??[]).map(p=>({season:String(p.season),round:Number(p.round),originalRosterId:String(p.original_team_id)})),picksOut:(x.draft_picks_gave_up??[]).map(p=>({season:String(p.season),round:Number(p.round),originalRosterId:String(p.original_team_id)}))}));
  assert.equal(sorted(sides.flatMap(s=>s.incoming.map(p=>p.id))),sorted(sides.flatMap(s=>s.outgoing.map(p=>p.id))));
  assert.equal(sides.reduce((n,s)=>n+s.faabIn-s.faabOut,0),0);
  assert.equal(sorted(t.trade_sides.flatMap(s=>(s.draft_picks_acquired??[]).map(pick))),sorted(t.trade_sides.flatMap(s=>(s.draft_picks_gave_up??[]).map(pick))));
  reconstructed.push({year:s.year,id:t.transaction_id,completedAt:new Date(t.timestamp).toISOString(),providerWeek:t.week,sides});
 }
}
assert.equal(reconstructed.length,61);
for(const t of reconstructed)assert.deepEqual([...locked.rows,...locked.cashOnlyTransfers].find(r=>r.id===t.id),t,'Receipt mismatch '+t.id);
assert.equal(locked.rows.flatMap(t=>t.sides).length,118);
assert.equal(locked.rows.flatMap(t=>t.sides).flatMap(s=>s.incoming).length,188);
assert.equal(locked.rows.flatMap(t=>t.sides).flatMap(s=>s.picksIn).length,7);
assert.equal(locked.rows.flatMap(t=>t.sides).reduce((n,s)=>n+s.faabIn,0),61);
console.log('PASS: 61 locked receipts, 58 player/pick trades, 118 sides, 188 acquisitions, 7 picks, $61 player-trade FAAB; all source blobs and directions match');
