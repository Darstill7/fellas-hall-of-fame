import fs from 'node:fs';
const current=fs.readFileSync('analytics/sportscenter.html','utf8');
const archived=fs.readFileSync('analytics/sportscenter-week7-archive.html','utf8');
for(const phrase of ['recap-title','Latest final scoreboard','recap-highlights','sportscenter-week7-archive.html']){
 if(!current.includes(phrase))throw Error('Current SportsCenter missing weekly data view '+phrase);
}
const hub=fs.readFileSync('assets/league-data.mjs','utf8');
for(const [key,file] of [['matchups','fellas-central-matchups-v1.json'],['seasonGuide','fellas-central-season-guide-v1.json']]){
 if(!current.includes('league-data.mjs')||!current.includes("loadLeagueData('"+key+"')")||!hub.includes(key+":'"+file+"'"))throw Error('SportsCenter missing canonical source binding '+key);
}
if(current.includes('season_weekly_matchups_2016_2026_v1.json'))throw Error('Current SportsCenter still uses retired weekly snapshot');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ledger=read('data/fellas-central-matchups-v1.json'),guide=read('data/fellas-central-season-guide-v1.json'),original=read('data/unified_record_book_2016_2026.json');
const year=Math.max(...Object.keys(guide).filter(k=>/^\d{4}$/.test(k)).map(Number));
const all=ledger.games.filter(g=>g.year===year&&g.stage==='regular'),week=Math.max(...all.map(g=>g.week)),names=guide[year].standings.map(r=>r.name);
if(!Number.isInteger(week)||week<1||!names.length)throw Error('Missing finalized SportsCenter results');
for(let w=1;w<=week;w++){
 const games=all.filter(g=>g.week===w),seen=new Set(games.flatMap(g=>[g.home,g.away]));
 if(games.length*2!==names.length||seen.size!==names.length||names.some(n=>!seen.has(n)))throw Error('Incomplete SportsCenter week '+w);
}
const key=g=>JSON.stringify([g.year,g.week,g.home,g.away,g.homeScore,g.awayScore]);
const source=original.games.filter(g=>g.year===year&&g.stage==='regular');
if(JSON.stringify(all.map(key).sort())!==JSON.stringify(source.map(key).sort()))throw Error('SportsCenter results differ from original matchup archive');
for(const old of ['2026 Season Highlights — Week 7 Archive','Archived after Week 7 · Not live']){
 if(current.includes(old))throw Error('SportsCenter current page is mislabeled as a Week 7 archive');
}
for(const phrase of ['Week 7 Archive','Archived after Week 7 · Not live','Historical snapshot']){
 if(!archived.includes(phrase))throw Error('SportsCenter historical Week 7 archive lost clear labeling');
}
console.log('SPORTSCENTER CURRENT-WEEK TEST PASS: verified matchup-driven digest and separate historical Week 7 archive.');
