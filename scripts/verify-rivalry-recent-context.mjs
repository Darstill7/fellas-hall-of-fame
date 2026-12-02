// Guards for rivalry recency context; reads published, approved source only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const js=readFileSync(new URL('../assets/rivalry-archive-v3.js',import.meta.url),'utf8');
const book=JSON.parse(readFileSync(new URL('../data/fellas-central-matchups-v1.json',import.meta.url),'utf8'));
assert.ok(js.includes("const all=d.games.filter(g=>g.stage==='regular'&&Number.isFinite(g.homeScore)&&Number.isFinite(g.awayScore)&&g.home!==g.away)"),'Rivalries must exclude playoff games, invalid scores and self-matchups');
assert.ok(js.includes("const recent=games[0]"),'Recent meeting must use the sorted verified game list');
assert.ok(js.includes("if(leaderOf(game)!==recentWinner)break;streak++"),'Series streak must end when winner changes or meeting ties');
assert.ok(js.includes("Current head-to-head streak: unverified"),'Missing meetings must not imply a zero-length recorded streak');
assert.ok(js.includes('rivalry-recent-context'),'Recent meeting summary must render on the matchup detail');
assert.ok(js.includes("if(rivalryWrapper&&!rivalrySections.length)"),'Dynamic main landmark must not coexist with wrapper role=main');
const managers=['Stilly','JMid','Thommy','Stew','Scott','Mitch','Tony','Stover','Kuhl','Birch'];
const games=book.games.filter(g=>g.stage==='regular');
const pairs=new Set();
for(const g of games){
 assert.ok(Number.isFinite(g.homeScore)&&Number.isFinite(g.awayScore),'Every scored rivalry must use actual canonical score values');
 if(managers.includes(g.home)&&managers.includes(g.away)){
  const pair=[g.home,g.away].sort().join('|');
  pairs.add(pair);
 }
}
assert.ok(pairs.size>0&&pairs.size<=45,'Canonical rivalry pair coverage must remain bounded by 45 current-manager pairs');
function streak(ordered){
 if(!ordered.length)return {last:null,count:null};
 const winner=g=>g.homeScore===g.awayScore?null:(g.homeScore>g.awayScore?g.home:g.away);
 const last=winner(ordered[0]);if(!last)return {last:null,count:0};
 let count=0;for(const g of ordered){if(winner(g)!==last)break;count++}return {last,count};
}
assert.deepEqual(streak([]),{last:null,count:null});
assert.deepEqual(streak([{home:'A',away:'B',homeScore:5,awayScore:5}]),{last:null,count:0});
assert.deepEqual(streak([{home:'A',away:'B',homeScore:10,awayScore:7},{home:'B',away:'A',homeScore:6,awayScore:9},{home:'A',away:'B',homeScore:3,awayScore:8}]),{last:'A',count:2});
const playoffBook=JSON.parse(readFileSync(new URL('../data/fellas-central-playoffs-v1.json',import.meta.url),'utf8'));
assert.ok(js.includes("loadLeagueData('playoffBrackets')"),'Postseason comparisons must use independently verified bracket evidence');
assert.ok(js.includes("season.year>2025"),'Only completed verified seasons may enter postseason matchup history');
assert.ok(js.includes("m.home===aCanonical&&m.away===bCanonical"),'Postseason outcomes must match both manager identities');
assert.ok(js.includes('This section is not counted in regular-season head-to-head W/L'),'Playoff records must be explicitly separated from regular-season series');
assert.ok(js.includes("m.aggregate?'Two-week aggregate':'Single week'"),'Historic two-week rounds must be marked as aggregates');
assert.ok(js.includes("No verified winners-bracket meetings"),'Missing recovered playoff fixtures must not be treated as definitive absence');
assert.equal(playoffBook.seasons.length,10,'Postseason verification requires all ten completed seasons 2016–2025');
const playoffRows=playoffBook.seasons.flatMap(s=>(s.matches||[]).map(m=>({year:s.year,...m})));
assert.ok(playoffRows.length>0,'Verified bracket archive must include actual playoff games');
for(const m of playoffRows){
 assert.ok(Number.isFinite(m.homeScore)&&Number.isFinite(m.awayScore),'Every shown postseason game requires verified scores');
 assert.ok(['opening','semifinal','final'].includes(m.round),'Only verified winners-bracket rounds are eligible');
 if(m.aggregate)assert.ok(Array.isArray(m.weeksCovered)&&m.weeksCovered.length>1,'Two-week aggregates must retain both covered NFL weeks');
}


// Trade Rivalries consumes the shared generated transaction projection.
// The rivalry page must not manufacture transactions or infer graded trade winners.
assert.ok(js.includes("loadLeagueData('trades')"),'Rivalry and Museum must share generated trade receipts');
assert.ok(!js.includes('DOMParser'),'Rivalries must not scrape Museum HTML');
assert.ok(readFileSync(new URL('../assets/league-data.mjs',import.meta.url),'utf8').includes('if(!r.ok)throw Error'),'Missing projection must fail closed');
assert.ok(js.includes("norm(firstName)!==norm(secondName)"),'A manager cannot be paired with themselves in trade rivalry filtering');
assert.ok(js.includes("new Set(trade.sides.map(side=>norm(side.manager))).size===trade.sides.length"),'Source-qualified receipts require unique participants');
assert.ok(js.includes("side.source_status==='VERIFIED_SOURCE'"),'Verified trade counts must require source-qualified asset sides');
assert.ok(js.includes("trade.sides.length>=3"),'Multi-manager exchanges must be identified separately');
assert.ok(js.includes('this is not proof that no trade occurred'),'Missing paired receipts must never imply a historical zero');
assert.ok(js.includes('Trade production, keeper outcomes, FAAB and positional value are not inferred here'),'Trade count is not evidence of trade value');
assert.ok(js.includes("portfolioBase+'?manager='+encodeURIComponent(firstName)+'&partner='+encodeURIComponent(secondName)"),'Trade portfolio linkage must preserve pair selection');
assert.ok(js.includes('const portfolioAvailable=false'),'Unverified portfolio destination must remain withheld');
assert.ok(!js.includes('await fetch(portfolioBase)'),'Portfolio existence must not be tested by creating a 404 network request');
assert.ok(js.includes("portfolioAvailable?"),'Unavailable portfolio must never render a dead link');
assert.ok(js.includes("Latest dated receipt in the central archive:"),'Trade coverage must expose the deployed archive cutoff');
assert.ok(js.includes("Expanded manager trade portfolios are not published"),'Missing portfolio must display a safe fallback');


console.log('Rivalry recent-meeting and streak source safeguards passed; approved game ledger unchanged.');

const career=JSON.parse(readFileSync(new URL('../data/fellas-central-career-v1.json',import.meta.url),'utf8'));
const raw=readFileSync(new URL('../assets/fellas-trade-museum-data.js',import.meta.url),'utf8');
const trades=JSON.parse(raw.split('window.FELLAS_TRADE_MUSEUM=')[1].slice(0,-2));
let pairCount=0;
for(let i=0;i<managers.length;i++)for(let j=i+1;j<managers.length;j++){
 const a=managers[i],b=managers[j];pairCount++;
 const rows=games.filter(g=>[g.home,g.away].includes(a)&&[g.home,g.away].includes(b));
 const w=rows.filter(g=>(g.home===a?g.homeScore:g.awayScore)>(g.home===a?g.awayScore:g.homeScore)).length;
 const l=rows.filter(g=>(g.home===b?g.homeScore:g.awayScore)>(g.home===b?g.awayScore:g.homeScore)).length;
 const t=rows.length-w-l;
 assert.deepEqual(career.core.managers[a].h2h[b]??{games:0,w:0,l:0,t:0},{games:rows.length,w,l,t});
 assert.deepEqual(career.core.managers[b].h2h[a]??{games:0,w:0,l:0,t:0},{games:rows.length,w:l,l:w,t});
 const shared=trades.filter(tr=>tr.sides.some(s=>s.manager===a)&&tr.sides.some(s=>s.manager===b));
 assert.equal(new Set(shared.map(tr=>tr.id)).size,shared.length);
}
assert.equal(pairCount,45);
for(const m of playoffRows){const g=book.games.find(g=>g.id===m.matchupId);assert(g&&g.stage!=='regular');assert.equal(g.homeScore,g.home===m.home?m.homeScore:m.awayScore);assert.equal(g.awayScore,g.away===m.away?m.awayScore:m.homeScore);}
assert.equal(playoffRows.length,46);
console.log('PASS: all 45 reciprocal rivalry records and 46 linked playoff games');

// Every public rivalry shell must remain data-neutral, even without JavaScript.
const routeManagers=['stilly','jmid','tom','stew','scott','mitch','tony','stover','kuhl','birch'];
let shells=0;
for(let i=0;i<routeManagers.length;i++)for(let j=i+1;j<routeManagers.length;j++){
 const a=routeManagers[i],b=routeManagers[j],path='../rivalries/'+a+'-vs-'+b+'.html';
 const html=readFileSync(new URL(path,import.meta.url),'utf8');
 const body=html.slice(html.indexOf('</head>'));
 assert.ok(body.includes('Loading verified head-to-head results…'),path+' must use a neutral loading state');
 assert.ok(body.includes('rivalry-archive-v3.js'),path+' must use shared canonical renderer');
 assert.ok(body.includes('<noscript>'),path+' must explain unavailable results without JavaScript');
 assert.ok(!/20[0-9]{2}\s*(?:·\s*)?(?:Week|W)\s*\d+|Series leader|<div class="metric">\d|Week \d+:/.test(body),path+' contains stale static statistics');
 const pair=body.match(/data-rivalry-pair="([^"]+)"/)?.[1];
 assert.equal(pair?.toLowerCase(),a+'|'+b,path+' must retain exact pair identity');
 shells++;
}
assert.equal(shells,45);
const war=readFileSync(new URL('../analytics/rivalry-war-room.html',import.meta.url),'utf8');
assert.ok(war.includes('id="war-coverage"'),'War Room requires runtime coverage');
assert.ok(war.includes("loadLeagueData('matchups')"),'War Room must consume the canonical ledger');
assert.ok(!war.includes('is not included.'),'War Room must not contain fixed coverage');
assert.ok(js.includes('const coverage=latest'),'Rivalry coverage must be derived from the latest canonical result');
assert.ok(js.includes('Verified regular-season coverage unavailable.'),'Failed data requests must not display old coverage');
console.log('PASS: all 45 rivalry shells have neutral loading states and canonical coverage safeguards');
