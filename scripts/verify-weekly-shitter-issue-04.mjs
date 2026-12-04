import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const h=read('weekly-shitter/issue-04.html'),prev=read('weekly-shitter/issue-03.html'),index=read('weekly-shitter/index.html');
const games=JSON.parse(read('data/unified_record_book_2016_2026.json')).games.filter(g=>g.stage==='regular');
const rows=[['JMid','Stilly',87.04,86.80,2.5,228.5],['Tony','Thommy',161.04,87.72,8.5,225.5],['Birch','Stew',115.66,161.14,2.5,244.5],['Stover','Scott',137.62,120.72,14.5,216.5],['Mitch','Kuhl',120.54,43.84,36.5,210.5]];
let su=0,ats=0,totals=0;
for(const [a,b,x,y,s,t] of rows){const g=games.find(g=>g.year===2026&&g.week===12&&[g.home,g.away].includes(a)&&[g.home,g.away].includes(b));assert.ok(g);assert.equal(g.home===a?g.homeScore:g.awayScore,x);assert.equal(g.home===b?g.homeScore:g.awayScore,y);assert.ok(prev.includes(a+' -'+s)&&prev.includes('Over '+t));su+=+(x>y);ats+=+(x-y>s);totals+=+(x+y>t);}
assert.deepEqual([su,ats,totals],[4,3,3]);
assert.equal(Math.min(...games.flatMap(g=>[g.homeScore,g.awayScore])),43.84);
for(const [name,win,count] of [['Stew',true,8],['Kuhl',false,12]]){const a=games.filter(g=>g.year===2026&&[g.home,g.away].includes(name)).sort((a,b)=>b.week-a.week);let n=0;for(const g of a){const w=g.winner==='HOME'?g.home:g.winner==='AWAY'?g.away:null;if((w===name)!==win||!w)break;n++;}assert.equal(n,count);}
const ids=[...h.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);for(const m of h.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]));
assert.equal((h.match(/class="match-card"/g)||[]).length,5);
for(const token of ['The Weekly Shitter #4','13–2 straight-up','10–5 ATS','5–5 totals','4.94','View all 90 current Sleeper starting slots','issue-04-social.jpg','Fictional parody sponsor','The Final Flush'])assert.ok(h.includes(token),token);
assert.ok(!h.includes('The Median Scandal'));assert.ok(index.includes('href="issue-04.html"')&&index.includes('href="issue-03.html"'));
console.log('PASS Issue 04: canonical receipts, historical low, active streaks, navigation, forecasts and archive');
