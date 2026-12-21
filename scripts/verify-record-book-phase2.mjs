// Standalone browser-free audit for Phase 2 proposed record categories.
// Run: node scripts/verify-record-book-phase2.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const result=JSON.parse(execFileSync(process.execPath,['scripts/build-record-book-phase2.mjs'],{encoding:'utf8',maxBuffer:20*1024*1024}));
assert.equal(result.status,'provisional-not-published');
assert.equal(result.categoryCount,23);
assert.equal(result.categories.length,23);
assert.equal(result.coverage.games,660+result.coverage.latest2026Week*5);
assert.equal(result.coverage.weeklyScoringSets,135+result.coverage.latest2026Week);
const ledger=JSON.parse(fs.readFileSync('data/unified_record_book_2016_2026.json','utf8'));
const completed=ledger.games.filter(g=>g.year===2026&&g.stage==='regular');
const latest=Math.max(...completed.map(g=>g.week));
assert.equal(completed.length,latest*5);
assert.equal(result.coverage.latest2026Week,latest);
// Fixed historical leader expectations below are intentionally retained; a changed leader requires source review.
assert.deepEqual(result.coverage.excludedPartialWeeks,[]);
assert.deepEqual(result.coverage.includedByeWeeks,[
 {year:2020,week:14,scoredTeams:8},{year:2021,week:14,scoredTeams:8}
]);
assert.equal(new Set(result.categories.map(c=>c.id)).size,23);
const get=id=>{const category=result.categories.find(c=>c.id===id);assert(category,'Missing '+id);return category};
const leader=(id,name,val,year,week)=>{
 const c=get(id);
 assert(c.holders.length,'No holder: '+id);
 assert.equal(c.holders[0].manager,name,id+' name');
 assert.equal(c.holders[0].value,val,id+' value');
 if(year!==undefined)assert.equal(c.holders[0].year,year,id+' year');
 if(week!==undefined)assert.equal(c.holders[0].week,week,id+' week');
 return c;
};
// Mitch led Week 14 with 172.14. Keep the historical baseline independently
// pinned and require evidence for the increment in the season-close ledger.
const finale = completed.filter(g => g.week === 14)
 .flatMap(g => [[g.home,g.homeScore],[g.away,g.awayScore]])
 .sort((a,b) => b[1]-a[1]);
if (latest === 14) {
 assert.equal(finale.length,10);
 assert.deepEqual(finale[0],['Mitch',172.14]);
 assert(finale[0][1] > finale[1][1]);
}
leader('weekly-highs','Mitch',latest === 14 ? 23 : 22);
leader('weekly-lows','Stilly',20);
// Independently tally weekly runner-up scores from canonical matchups.
const scoringWeeks=new Map();
for(const g of ledger.games.filter(g=>g.stage==='regular')){
 const key=g.year+'|'+g.week;
 const rows=scoringWeeks.get(key)||[];
 rows.push([g.home,Math.round(g.homeScore*100)],[g.away,Math.round(g.awayScore*100)]);
 scoringWeeks.set(key,rows);
}
const runnerups=new Map();
for(const [key,rows] of scoringWeeks){
 const [year,week]=key.split('|').map(Number);
 if(rows.length!==(year===2016?8:10)&&!([2020,2021].includes(year)&&week===14&&rows.length===8))continue;
 rows.sort((a,b)=>b[1]-a[1]);
 if(rows[0][1]===rows[1][1])continue;
 for(const [name,score] of rows)if(score===rows[1][1]){
 const n=name==='Tom'?'Thommy':name;runnerups.set(n,(runnerups.get(n)||0)+1);
 }
}
const maxRunnerups=Math.max(...runnerups.values());
assert.deepEqual(get('weekly-runnerups').holders.map(x=>[x.manager,x.value]).sort(),[...runnerups].filter(x=>x[1]===maxRunnerups).sort());
leader('top-three-losses','Stilly',8);
leader('bottom-three-wins','Stover',9);
leader('season-weekly-highs','Mitch',5,2025);
leader('season-weekly-lows','Thommy',6,2019);
leader('high-streak','Evans',3,2016);
// Independent consecutive lowest-score audit, including tied lows.
const lowRuns=new Map(),lowBest=new Map();
for(const [key,rows] of [...scoringWeeks].sort((a,b)=>{const [ay,aw]=a[0].split('|').map(Number),[by,bw]=b[0].split('|').map(Number);return ay-by||aw-bw;})){
 const [year,week]=key.split('|').map(Number);
 if(rows.length!==(year===2016?8:10)&&!([2020,2021].includes(year)&&week===14&&rows.length===8))continue;
 const low=Math.min(...rows.map(x=>x[1]));
 for(const [raw,score] of rows)if(score===low){
 const name=raw==='Tom'?'Thommy':raw,k=year+'|'+name,prev=lowRuns.get(k);
 const value=prev?.week===week-1?prev.value+1:1;
 lowRuns.set(k,{week,value});lowBest.set(k,Math.max(value,lowBest.get(k)||0));
 }
}
const maxLow=Math.max(...lowBest.values());
const expectedLow=[...lowBest].filter(x=>x[1]===maxLow).map(([key,value])=>{const [year,manager]=key.split('|');return JSON.stringify([manager,Number(year),value]);}).sort();
assert.deepEqual([...new Set(get('low-streak').holders.map(x=>JSON.stringify([x.manager,x.year,x.value])))].sort(),expectedLow);
leader('combined-high','Stover',342.30,2026,10);
leader('combined-low','Thommy',119,2017,1);
const rivalry=get('rival-win-run');
assert.equal(rivalry.holders[0].value,7);
assert.equal(rivalry.holders[0].manager,'Tony');
assert.equal(rivalry.holders[0].opponent,'Kuhl');
assert.equal(new Set(rivalry.holders.map(x=>x.manager+'|'+x.opponent)).size,1);
assert(rivalry.holders.every(x=>x.rank===1),'The seven-game rivalry streak must be unambiguously ranked first');
assert(get('combined-low').direction==='low');
assert(get('combined-low').leaders.every(x=>x.value>0),'Combined scores must be positive');
for(const category of result.categories){
 assert(category.leaders.length>0,'No leaders: '+category.id);
 assert(category.leaders.length<=category.count,'Invalid count: '+category.id);
 assert(category.holders.length>0,'No shared holder: '+category.id);
 assert(category.holders.every(x=>x.rank===1),'Unranked co-holder: '+category.id);
 const distinct=new Set(category.leaders.map(x=>JSON.stringify([x.manager,x.year??null,x.week??null,x.opponent??null,x.value,x.evidence])));
 assert.equal(distinct.size,category.leaders.length,'Duplicate ranked event: '+category.id);
 const dir=category.direction==='low'?1:-1;
 for(let i=1;i<category.leaders.length;i++){
  assert(dir*(category.leaders[i].value-category.leaders[i-1].value)>=0,'Leaderboard out of order: '+category.id);
  assert(category.leaders[i].rank>=category.leaders[i-1].rank,'Bad rank order: '+category.id);
  if(category.leaders[i].value===category.leaders[i-1].value)
   assert.equal(category.leaders[i].rank,category.leaders[i-1].rank,'Competition tie mismatch: '+category.id);
 }
 if(category.scope==='Completed season'){
  assert(!category.leaders.some(x=>x.year===2026),'Incomplete 2026 in completed-season record: '+category.id);
 }
}
console.log('PASS Phase 2: 23 deterministic provisional categories; '+result.coverage.games+' games; '+result.coverage.weeklyScoringSets+' scored weeks; tie, source and ranking guards.');

const index=result.managerIndex;
assert(index&&Object.keys(index).length>=10);
let outside=0;
for(const [name,categories] of Object.entries(index)){
 for(const [id,best] of Object.entries(categories)){
  const c=get(id);assert(best.rank>=1&&best.rank<=c.count);
  assert(best.marks.length>0);
  assert.equal(new Set(best.marks.map(x=>x.eventKey)).size,best.marks.length);
  for(const mark of best.marks){assert.equal(mark.manager,name);assert.equal(mark.rank,best.rank);assert.equal(mark.value,best.value);}
  if(best.rank>5)outside++;
 }
}
assert(outside>0,'Missing personal bests beyond displayed leaders');
for(const id of ['combined-high','combined-low','rival-one-point']){
 const c=get(id);
 for(const event of c.holders){
  const a=index[event.manager][id],b=index[event.opponent][id];
  assert.equal(a.rank,1);assert.equal(b.rank,1);
  assert(a.marks.some(x=>x.opponent===event.opponent&&b.marks.some(y=>y.opponent===event.manager&&x.eventKey===y.eventKey)));
 }
}
assert.equal(get('combined-high').count,result.coverage.games);
assert.equal(get('combined-low').count,result.coverage.games);
console.log('PASS: full personal best ranks and symmetric shared-event credit; '+outside+' personal marks outside top five');

for(const y of [2020,2021]){const rows=ledger.games.filter(g=>g.year===y&&g.week===14&&g.stage==='regular');assert.equal(rows.length,4);const played=new Set(rows.flatMap(g=>[g.home,g.away]).map(n=>n==='Tom'?'Thommy':n));assert.equal(played.size,8);for(const [name,cats] of Object.entries(index))for(const best of Object.values(cats))for(const mark of best.marks){if(Array.isArray(mark.evidence))for(const ev of mark.evidence){if(ev.year===y&&ev.week===14&&ev.scoredTeams!==undefined){assert.equal(ev.scoredTeams,8);assert(played.has(name));}}}}
