import {readCentralMuseum} from './read-central-museum.mjs';
// Independent research gate for the Greatest & Worst Trades study.
// No canonical matchup or trade file is rewritten.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const load=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const registry=load('data/greatest_worst_trades_research_v1.json');
const original=load('data/trade_winners_losers_research_2020_2025_v1.json');
const preview=load('data/trade_par_preview.json');
const museum=readCentralMuseum();
const page=fs.readFileSync('analytics/greatest-worst-trades.html','utf8');
const hall=fs.readFileSync('hall/shame.html','utf8');
const trades=fs.readFileSync('analytics/trades.html','utf8');
assert.equal(registry.schema,'fellas-greatest-worst-trades-research-v1');
assert.equal(registry.coverage.fullyMatchedTwoManagerTrades,18);
const eligible=preview.records.filter(r=>r.complete&&r.year>=2020&&r.year<=2025&&r.sides.length===2);
assert.equal(eligible.length,18);
assert.equal(registry.coverage.incompleteOrUnmatched,preview.records.filter(r=>!r.complete).length);
assert.equal(registry.rankedObservedPARAdvantage.length,10);
const candidates=eligible.map(r=>{
 const sides=[...r.sides].sort((a,b)=>b.postTradePAR-a.postTradePAR);
 return {id:r.id,gap:Number((sides[0].postTradePAR-sides[1].postTradePAR).toFixed(2)),sides,year:r.year,date:r.date,week:r.week};
}).sort((a,b)=>b.gap-a.gap);
registry.rankedObservedPARAdvantage.forEach((row,index)=>{
 const source=candidates[index];
 assert.equal(row.rank,index+1);
 assert.equal(row.id,source.id);
 assert.equal(row.observedPARGap,source.gap);
 assert.equal(row.year,source.year);
 assert.equal(row.date,source.date);
 assert.equal(row.week,source.week);
 assert.equal(row.betterReturn.manager,source.sides[0].manager==='Tom'?'Thommy':source.sides[0].manager);
 assert.equal(row.lowerReturn.manager,source.sides[1].manager==='Tom'?'Thommy':source.sides[1].manager);
 assert.equal(row.betterReturn.assets,source.sides[0].assets);
 assert.equal(row.lowerReturn.assets,source.sides[1].assets);
 assert(museum.some(x=>x.id===row.id),'Missing archival trade '+row.id);
});
assert.equal(registry.awards[0].transactionId,candidates[0].id);
for(const value of ['738428315181928448','+131.79 PAR','No voided-pick shortcuts.','central-championship-award-cards','central-championship-impact-cards','central-championship-starter-leaders',"'championshipTradeImpact','championshipBoxscores','trades','playoffBrackets'",'Duplicate credited starter'])
 assert(page.includes(value),'Page is missing published evidence '+value);
for(const fragment of ['id="view-gains"','id="view-losses"','aria-pressed','data/greatest_worst_trades_research_v1.json','not</strong> definitive all-time'])
 assert(page.includes(fragment),'Ranking UI or limitation missing '+fragment);
// Trade-ranking participant links must resolve to the canonical manager-profile routes.
const managerSlugs={Birch:'birch',Thommy:'tom',Stilly:'stilly',Tony:'tony',Mitch:'mitch',Kuhl:'kuhl',Stew:'stew',JMid:'jmid',Scott:'scott',Stover:'stover'};
const rankedManagers=new Set(registry.rankedObservedPARAdvantage.flatMap(row=>[row.betterReturn.manager,row.lowerReturn.manager]));
for(const manager of rankedManagers){
 const slug=managerSlugs[manager];
 assert(slug,'Unmapped ranked trade participant: '+manager);
 assert(fs.existsSync('managers/'+slug+'/index.html'),'Missing manager profile for '+manager);
}
for(const fragment of ["label.append(managerLink(side.manager))","managerLink(name)","encodeURIComponent(first.manager)","record-holders.html?manager=","../managers/birch/","../managers/tom/","../managers/stilly/","../managers/tony/"]){
 assert(page.includes(fragment),'Missing manager drilldown or historical headline link: '+fragment);
}
// A manager profile's single contextual link filters the verified ranked deals, never the source registry.
const profileTabs=fs.readFileSync('assets/manager-profile-tabs.mjs','utf8');
for(const fragment of ['manager-home-trade-research','greatest-worst-trades.html?manager=','encodeURIComponent(who)']){
 assert(profileTabs.includes(fragment),'Manager trade research link missing: '+fragment);
}
for(const fragment of ['new URLSearchParams(location.search)','knownManagers.has(canonicalManagerName)','r.betterReturn.manager===filteredManager','r.lowerReturn.manager===filteredManager','See all ten trades','does not appear among these ten qualifying trade outcomes']){
 assert(page.includes(fragment),'Manager-scoped trade archive missing '+fragment);
}
// All ten current manager encyclopedia entrypoints use the same verified trade-legacy component.
const encyclopedia=fs.readFileSync('assets/manager-encyclopedia.js','utf8');
assert(fs.readFileSync('assets/league-data.mjs','utf8').includes("tradeRankingResearch:'greatest_worst_trades_research_v1.json'"));
for(const fragment of ['data-trade-legacy',"loadLeagueData('tradeRankingResearch')",'rankedObservedPARAdvantage','greatest-worst-trades.html?manager=','encodeURIComponent(name)','fully matched two-manager deals','2020–2025','Unexpected research schema']){
 assert(encyclopedia.includes(fragment),'Missing sourced manager trade legacy guard: '+fragment);
}
for(const slug of ['birch','jmid','kuhl','mitch','scott','stew','stilly','stover','tom','tony']){
 const managerPage=fs.readFileSync('managers/'+slug+'/index.html','utf8');
 assert(managerPage.includes('assets/manager-encyclopedia.js'),'Manager '+slug+' missing shared legacy renderer');
}
assert(hall.includes('../analytics/greatest-worst-trades.html'),'Hall of Shame link missing');
assert(trades.includes('href="greatest-worst-trades.html"'),'Trade history link missing');
assert(!registry.awards.some(x=>x.transactionId==='1031121022772555776'),'Voided-pick governance not an award criterion');
const caseStudies=load('data/multiteam_keeper_trade_case_studies_v1.json');
assert.equal(caseStudies.coverage.threeManagerTradeEvents,1);
assert.equal(caseStudies.threeTeamCase.id,'1294402688213057536');
assert.deepEqual(caseStudies.threeTeamCase.recordedReceived.map(x=>x.manager),['Stilly','JMid','Thommy']);
assert.equal(caseStudies.threeTeamCase.knownDownstreamEvents[0].verifiedPointsThroughWeek8,113.5);
assert.equal(caseStudies.repeatTradeIndex[0].player,"Ja'Marr Chase");
assert.equal(caseStudies.repeatTradeIndex[0].trades,5);
assert(caseStudies.identityAudit.warning.includes('JMid joined after the 2023 season'));
assert(page.includes('id="three-team-trade"')&&page.includes('id="trade-lineage-records"'));
// Dynamic exhibits must consume locked receipts, never legacy player attribution.
for(const fragment of ["loadLeagueData('trades')","loadLeagueData('keeperResearch2026')","central-three-team-exchange","central-three-team-keeper","central-three-team-followup","central-trade-lineage-leaders","players.get(p.id)","row.events.set(trade.id,trade.date)"]){
 assert(page.includes(fragment),'Missing central trade evidence binding '+fragment);
}
const lockedText=fs.readFileSync('assets/fellas-trade-museum-data.js','utf8');
const locked=JSON.parse(lockedText.split('window.FELLAS_TRADE_MUSEUM=')[1].trim().replace(/;$/,''));
const first=locked.find(t=>t.id===caseStudies.threeTeamCase.id);
assert.equal(first.sides.length,3);
assert(first.sides.every(s=>s.source_status==='VERIFIED_SOURCE'&&Array.isArray(s.incoming)&&Array.isArray(s.outgoing)));
const counts=new Map();
for(const t of locked)for(const s of t.sides)for(const p of s.incoming){
 assert(p.id&&p.name);
 const ids=counts.get(p.id)||new Set();ids.add(t.id);counts.set(p.id,ids);
}
assert(counts.get('7564').size>=caseStudies.repeatTradeIndex[0].trades);
const keeper=load('data/keeper_2026_website_research_v1.json');
const amon=keeper.rows.find(r=>r.manager==='Stilly').keepers.find(p=>p.name==='Amon-Ra St. Brown');
assert(amon&&Number.isFinite(amon.startedPoints)&&Number.isInteger(amon.starts));
if(keeper.throughWeek===8)assert.equal(amon.startedPoints,caseStudies.threeTeamCase.knownDownstreamEvents[0].verifiedPointsThroughWeek8);
console.log('PASS: 18 qualifying two-manager trades; top 10 derived from receipts, playoff exceptions preserved, no voided-pick awards, both archives linked.');
