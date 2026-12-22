import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate,select2026} from '../assets/draft-value-2.mjs';
const read=path=>JSON.parse(readFileSync(path+'.json'));
const score=y=>read('data-integrity/nfl-season-scoring/'+y);
const sources=[read('data/v9_draft_engine'),read('data/fellas-central-draft-receipts-v1'),read('data/fellas-next-major-website-bundle-v1').projections['fellas-central-player-career-preview-v1.json'],read('data/fellas-central-acquisition-receipts-v1')];
const history=[2020,2021,2022,2023,2024,2025].map(score);
const base=score(2026),current=select2026(base,read('data/fellas-draft-extension-2026'));
const run=n=>evaluate([...history,n],...sources);
const w14=run(base),puka=w14.at(-1).rows.find(p=>p.id==='9493');
assert.equal(puka.delta,-35.93);
assert.equal(puka.rating,'D');
assert.equal(w14.at(-1).rows.filter(p=>p.rank).length,150);
assert.throws(()=>select2026(base,{...base,throughWeek:15}));
const updated=run(current);
assert.equal(updated.at(-1).rows.filter(p=>p.rank).length,150);
assert(updated.at(-1).history.every(h=>h.rows.every(r=>r.year<2026&&!r.keeper)));
if(!current.complete)assert.deepEqual(updated.slice(0,6),w14.slice(0,6));
for(let week=15;week<=18;week++){
 const test=run({...base,throughWeek:week,complete:week===18}).at(-1);
 assert.equal(test.cost[0],Math.round(135.39*week/18*100)/100);
 assert.equal(test.rows.find(p=>p.id==='9493').points,puka.points);
}
console.log('Draft Value verified through week',current.throughWeek);

import {pricePicks,reports} from '../assets/draft-slot-returns.mjs';
const pilot=pricePicks(read('data/draft_keeper_value_pilot_2025_2026w8_v1'),sources[0]);
const receipt=reports(read('data/draft_intelligence_research_2025_2026w8_v1'),pilot);
const stilly=receipt.seasonSummaries.find(s=>s.year===2025).managerGrades.find(m=>m.manager==='Stilly');
assert.equal(stilly.byRound[14].player,'Brock Purdy');
assert.equal(stilly.byRound[14].peerSurplus,0);
assert.equal(stilly.pointsAbovePeerMedian,-58.07);
for(const p of pilot.draftPicks.filter(p=>!p.keeper)){
 assert(p.pointsAbovePeerMedian>=-p.limit);
 assert(p.pointsAbovePeerMedian>=Math.round(100*(p.startedPoints-p.peerMedianStartedPoints))/100);
}
for(const season of updated)for(const p of season.rows)if(p.rank){
 assert(p.delta>=-p.cost&&p.cost>=0);
}
