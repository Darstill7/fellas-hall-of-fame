// Fail closed when the published franchise timeline drifts from the canonical current-season ledger.
// Run: node scripts/verify-franchise-timeline-freshness.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(path,'utf8');
const html=read('analytics/franchise-timeline.html');
assert(!html.includes('id="timeline-data"'),'Embedded timeline must not return');
assert(html.includes("['seasonGuide','matchups','trades'"),'Timeline must use central evidence');
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(read(url)),text:async()=>read(url)});
const {loadLeagueData}=await import('../assets/league-data.mjs');
let canonical,guide,ledger,trades;
try{[canonical,guide,ledger,trades]=await Promise.all(['weeklyMatchups','seasonGuide','matchups','trades'].map(loadLeagueData));}finally{globalThis.fetch=originalFetch;}
const games=canonical.bySeason['2026'].games.filter(g=>g.stage==='regular');
const week=Math.max(...games.map(g=>g.week));
assert.equal(games.length,week*5,'Every current week must contain five ten-team matchups');
assert.equal(guide['2026'].standings.length,10);
assert(html.includes("'Current season · through Week '+throughWeek"),'Visible season label must be dynamic');
assert(html.includes("'The matchup record on this page is verified through Week '+throughWeek"),'Visible source caveat must be dynamic');
const standings=new Map(canonical.bySeason['2026'].standings.map(row=>[row.manager,row]));
for(const rowGuide of guide['2026'].standings){
 const id=rowGuide.name==='Tom'?'Thommy':rowGuide.name;
 const row=standings.get(id);
 assert(row,'Missing manager '+id);
 assert.deepEqual([rowGuide.w,rowGuide.l,rowGuide.t||0],[row.w,row.l,row.t||0],'Record parity '+id);
 const matches=games.filter(g=>g.home===id||g.away===id).sort((a,b)=>a.week-b.week);
 assert.equal(matches.length,week,'Incomplete regular-season timeline for '+id);
 const central=ledger.games.filter(g=>g.year===2026&&g.stage==='regular'&&(g.home===id||g.away===id)).sort((a,b)=>a.week-b.week);
 assert.deepEqual(central.map(g=>[g.week,g.home,g.away,g.homeScore,g.awayScore]),matches.map(g=>[g.week,g.home,g.away,g.homeScore,g.awayScore]),'Central matchup parity '+id);
}
assert.deepEqual(trades.filter(t=>t.year===2025&&t.sides.some(s=>s.manager==='Stilly')).map(t=>t.id).sort(),['1276026193660899328','1294402688213057536','1294424036499025920']);
console.log('PASS: Franchise Timeline central archive and all 10 records / '+games.length+' game receipts agree through Week '+week);
