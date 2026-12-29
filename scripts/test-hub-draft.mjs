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

import {loadLeagueData} from '../assets/league-data.mjs';
import {compareSchedules} from '../assets/schedule-comparison.mjs';
const data=await loadLeagueData('scheduleIntelligence');
const names=new Set(Object.values(data.years).flatMap(y=>y.teams));
let comparisons=0;
for(const manager of names)for(const opponent of names){
 for(const row of compareSchedules(data,manager,opponent)){
  const season=data.years[row.year];
  const cell=season.matrix.find(r=>r.team===manager&&r.schedule===opponent);
  assert.equal(row.details.length,cell.games);
  assert.deepEqual([row.altW,row.altL,row.altT],[cell.w,cell.l,cell.t]);
  if(manager===opponent)assert.equal(row.change,0);
  comparisons++;
 }
}
assert.equal(compareSchedules(data,'Stilly','Stew').find(r=>r.year===current.year).details.length,current.throughWeek);
console.log('Verified',comparisons,'schedule comparisons');

import {franchiseResearch} from '../assets/franchise-research.mjs';
const research=await franchiseResearch();
const career=await loadLeagueData('playerCareerPreview');
const sides=(await loadLeagueData('tradeGrades')).rows;
assert.equal(research.coverage.throughWeek,current.throughWeek);
assert.equal(Object.keys(research.managers).length,10);
for(const [name,team] of Object.entries(research.managers)){
 const totals=career.players.flatMap(p=>p.managerProduction.filter(r=>r.manager===name));
 assert.equal(team.playerCount,totals.length);
 assert.deepEqual(team.playerHistory.map(p=>p.starterPoints),totals.map(p=>p.points).sort((a,b)=>b-a).slice(0,10));
 const scores=sides.filter(r=>r.manager===name&&r.candidate).map(r=>r.candidate.score);
 assert.equal(team.bestTradeCandidate.candidate.score,Math.max(...scores));
 if(scores.length>1)assert.equal(team.worstTradeCandidate.candidate.score,Math.min(...scores));
 assert.equal(team.bestWaiverCandidate.manager,name);
}
console.log('Verified player totals, pickups and Matrix leaders for ten franchises');
