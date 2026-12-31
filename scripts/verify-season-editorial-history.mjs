import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../seasons/index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/season-editorial-history-v1.css',import.meta.url),'utf8');
assert(!html.includes('id="seasons-data"'),'Embedded season dataset must not return');
assert(html.includes("loadLeagueData('seasonGuide')"),'Season directory must use the shared data loader');
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync(url,'utf8'))});
const {loadLeagueData}=await import('../assets/league-data.mjs');
let seasons,ledger;
try{
 [seasons,ledger]=await Promise.all([loadLeagueData('seasonGuide'),loadLeagueData('matchups')]);
}finally{globalThis.fetch=originalFetch;}
const years=Array.from({length:11},(_,i)=>String(i+2016));
assert.deepEqual(Object.keys(seasons).sort(),years,'Every season 2016–2026 must be present');
for(const year of years){
 const entry=seasons[year];
 assert.equal(Number(entry.year),Number(year),'Year label mismatch '+year);
 assert(Array.isArray(entry.standings)&&entry.standings.length>=8,'Missing reconstructed standings '+year);
 for(const row of entry.standings){
  assert([row.w,row.l,row.t,row.games,row.pf,row.pa].every(Number.isFinite),'Invalid standing values '+year);
  assert.equal(row.games,row.w+row.l+row.t,'Standing game count mismatch '+year);
 }
 assert(entry.coverage&&entry.summary,'Missing historical source notes '+year);
 if(Number(year)<2026)assert(entry.champion,'Completed season lacks champion '+year);
}
assert.equal(seasons['2026'].champion,null,'2026 cannot have a finalized champion');
const regular2026=ledger.games.filter(g=>g.year===2026&&g.stage==='regular');
const latestWeek=Math.max(...regular2026.map(g=>g.week));
assert.equal(regular2026.length,latestWeek*5,'2026 final-matchup coverage must be complete');
assert(seasons['2026'].coverage.includes('Week '+latestWeek),'Current central season coverage is stale: expected Week '+latestWeek);
assert(!html.includes('archived through completed Week 7'),'Outdated reader-facing season coverage');
for(const id of ['season','season-buttons','headline','story','coverage','standings','highlights','seasonarchive','edition-primary','edition-secondary'])
 assert(html.includes('id="'+id+'"'),'Season selector control missing '+id);
for(const route of ['2026.html','../analytics/sportscenter.html','../analytics/playoff-race.html','../hall/championship-stories.html','../analytics/record-holders.html'])
 assert(html.includes('href="'+route+'"'),'Required history route missing '+route);
assert(html.includes("url.searchParams.set('year'"),'Every selected edition must be shareable');
assert(html.includes("const initialYear=new URLSearchParams(location.search).get('year')"),'Year deep links must restore selection');
assert(html.includes("x.year+'.html'"),'Completed Sleeper seasons must link to their dedicated archive');
assert(html.includes("'../hall/championship-stories.html?year='+x.year"),'ESPN championship years must reach anthology');
assert(html.includes('activeManagerSlugs={Stilly:'),'Current manager cross-links must exist');
assert(html.includes('managerLink(r.name,x.year)') && html.includes("'#seasons/'+year"),'Archived standings must link active manager franchise profiles');
assert(html.includes('season-editorial-history-v1.css'),'Shared editorial styles not linked');
assert(css.includes('@media(max-width:450px)')&&css.includes('prefers-reduced-motion'),'Responsive accessible layout missing');
console.log('PASS: all eleven seasons, preserved source data, dynamic 2026 caveat, deep links and editorial navigation');
