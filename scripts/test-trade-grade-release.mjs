import fs from 'node:fs';import assert from 'node:assert/strict';import {validateTradeGrades,joinTradeGrades,managerHeadToHead} from '../assets/trade-grade-release.mjs';const d=validateTradeGrades(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));assert.equal(d.rows.length,118);assert.equal(d.rows.filter(r=>r.classification==='Special valuation').length,4);assert.equal(d.rows.filter(r=>r.classification==='Provisional').length,26);assert(d.rows.some(r=>r.classification==='Evidence-limited'));assert(d.rows.some(r=>r.classification==='Reconciled model grade'));const receipts=d.bangers.map(b=>({id:b.id,sides:d.rows.filter(r=>r.id===b.id).map(r=>({manager:r.manager}))}));const index=joinTradeGrades(receipts,d,s=>s);assert(index.side(receipts[0],receipts[0].sides[0]));assert.throws(()=>joinTradeGrades(receipts.slice(1),d,s=>s));console.log('PASS: qualified classification and complete trade receipt join');
const ids=d.bangers.map(b=>b.id);
for(const manager of d.managers.map(m=>m.manager)){
 const pairs=managerHeadToHead(d,manager,ids);
 for(const p of pairs){const original=d.headToHead.find(x=>x.manager===manager&&x.opponent===p.opponent);assert.equal(p.count,original.count);assert.equal(p.ownMean,original.mean);assert.equal(p.opponentMean,original.opponentMean);assert.equal(new Set(p.events.map(e=>e.id)).size,p.count);}
 const selected=ids.filter(id=>d.bangers.find(b=>b.id===id).year===2026);
 assert(managerHeadToHead(d,manager,selected).every(p=>p.events.every(e=>e.year===2026)));
 assert.deepEqual(managerHeadToHead(d,manager,[]),[]);
}
assert(d.headToHead.some(p=>p.events.some(e=>e.multiTeam)));
console.log('PASS: directional head-to-head means, scoped seasons, unique events and multi-team coverage');
