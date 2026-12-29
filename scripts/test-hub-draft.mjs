import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadReturns} from '../assets/draft-slot-returns.mjs';
globalThis.fetch=async url=>new Response(fs.readFileSync(url));
const {pilot,archive}=await loadReturns();
assert.equal(pilot.draftPicks.length,260);
assert.equal(pilot.keeperObservations2026.length,20);
const current=archive.seasonSummaries.find(s=>s.year===2026);
assert.equal(current.throughWeek,14);
assert.equal(current.managerGrades.length,10);
const picks=pilot.draftPicks.filter(p=>p.year===2026);
assert.equal(new Set(picks.map(p=>p.overall)).size,130);
const ledger=JSON.parse(fs.readFileSync('data/fellas-central-player-starts-v1.json'));
for(const p of picks){
 const starts=(ledger.starts[p.playerId]??[]).filter(([y,w,m])=>y===p.year&&w<=current.throughWeek&&ledger.managers[m]===p.manager);
 assert.equal(p.startedPoints,starts.reduce((a,g)=>a+g[4],0)/100);
 assert.equal(p.starts,starts.length);
 assert(Number.isFinite(p.pointsAbovePeerMedian)&&p.cost<=p.limit);
}
for(const m of current.managerGrades){
 const group=picks.filter(p=>p.manager===m.manager);
 assert.equal(m.verifiedStarts,group.reduce((s,p)=>s+p.starts,0));
 assert.equal(m.startedPoints,Math.round(group.reduce((s,p)=>s+p.startedPoints,0)*100)/100);
 assert.equal(m.byRound.length,13);
}
console.log('Verified regular-season draft and keeper research');
