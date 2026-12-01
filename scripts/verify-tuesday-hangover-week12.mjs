import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync('tuesday-hangover/2026-week-12.html','utf8');
const js=fs.readFileSync('tuesday-hangover/week-12.mjs','utf8');
const ledger=JSON.parse(fs.readFileSync('data/unified_record_book_2016_2026.json','utf8'));
const season=ledger.games.filter(g=>g.year===2026&&g.stage==='regular'&&g.week<=12);
const week=season.filter(g=>g.week===12);
const expected=[['JMid','Stilly',87.04,86.80],['Stew','Birch',161.14,115.66],['Tony','Thommy',161.04,87.72],['Mitch','Kuhl',120.54,43.84],['Stover','Scott',137.62,120.72]];
assert.equal(season.length,60,'Release blocked: canonical season must contain 60 games');
assert.equal(week.length,5,'Release blocked: five final Week 12 games required');
for(const [winner,loser,win,loss] of expected){
 const g=week.find(g=>(g.winner==='HOME'?g.home:g.away)===winner&&(g.winner==='HOME'?g.away:g.home)===loser);
 assert.ok(g,winner+' matchup');
 assert.equal(g.winner==='HOME'?g.homeScore:g.awayScore,win);
 assert.equal(g.winner==='HOME'?g.awayScore:g.homeScore,loss);
 assert.ok(html.includes('data-winner="'+winner+'" data-loser="'+loser+'"'));
}
const history=ledger.games.filter(g=>g.stage==='regular'&&(g.year<2026||g.year===2026&&g.week<=12));
assert.equal(Math.min(...history.flatMap(g=>[g.homeScore,g.awayScore])),43.84);
assert.equal(Math.min(...history.filter(g=>g.year>=2020&&g.homeScore!==g.awayScore).map(g=>Math.round(Math.abs(g.homeScore-g.awayScore)*100))),24);
for(const [name,count,winning] of [['Stew',8,true],['Kuhl',12,false]]){
 const matches=season.filter(g=>g.home===name||g.away===name).sort((a,b)=>a.week-b.week);
 assert.deepEqual(matches.map(g=>g.week),Array.from({length:12},(_,i)=>i+1));
 const results=matches.map(g=>g.home===name?g.homeScore>g.awayScore:g.awayScore>g.homeScore);
 let streak=0;for(let i=11;i>=0&&results[i]===winning;i--)streak++;
 assert.equal(streak,count);
}
assert.equal([...html.matchAll(/<section class="game" data-winner=/g)].length,5);
assert.equal([...html.matchAll(/class="roast-label"/g)].length,5);
assert.ok(html.includes('id="editor"')&&html.includes('repeatedly called out this publication'));
assert.ok(html.includes('id="edition" hidden')&&js.includes('canonical')||html.includes('id="edition" hidden')&&js.includes('Canonical'));
assert.ok(js.includes("fetch('../data/unified_record_book_2016_2026.json'"));
console.log('PASS: Week 12 scores, historical score floor, Sleeper close-game floor, streaks and editorial structure');
