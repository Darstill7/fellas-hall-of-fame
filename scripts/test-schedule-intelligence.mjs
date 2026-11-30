import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildScheduleIntelligence} from '../assets/schedule-intelligence.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ledger=read('data/fellas-central-matchups-v1.json'),guide=read('data/fellas-central-season-guide-v1.json');
const d=buildScheduleIntelligence(ledger,guide);
let cells=0;
for(const [year,s] of Object.entries(d.years)){
 assert.equal(s.matrix.length,s.teams.length**2);
 for(const cell of s.matrix){
  assert.equal(cell.games,s.throughWeek);assert.equal(cell.games,cell.w+cell.l+cell.t);
  assert(cell.details.every(g=>g.opponent!==cell.team));
  cells++;
 }
 assert(Math.abs(s.stats.reduce((n,r)=>n+r.luck,0))<1e-9);
}
assert(d.titles.Stover.includes(2022));assert(d.titles.Thommy.includes(2024));assert(d.titles.Koble.includes(2020));
assert(d.years[2023].teams.includes('Evans')&&!d.years[2023].teams.includes('JMid'));
assert(d.years[2024].teams.includes('JMid'));
assert(d.retrospectiveUpsets.every(r=>guide[r.year].champion&&r.seasonRecordGap>=.15));
assert.throws(()=>buildScheduleIntelligence({...ledger,games:ledger.games.filter(g=>g.id!==ledger.games.find(g=>g.stage==='regular').id)},guide));
console.log('Schedule intelligence PASS: '+Object.keys(d.years).length+' seasons, '+cells+' schedule cells');
