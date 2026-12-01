import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';

const page = fs.readFileSync('analytics/metrics.html','utf8');
for (const [label, fragment] of [
  ['current verified metrics', 'Current 2026 metrics are shown first'],
  ['historical archive note', 'Open archived Week 6 analysis'],
  ['live metrics module', 'current-advanced-metrics.mjs'],
  ['archival scope', 'authored after Week 6 of 2026'],
  ['live season destination', 'href="../seasons/2026.html"'],
  ['verified record book destination', 'href="record-holders.html"'],
  ['manager directory destination', 'href="../managers/"'],
  ['Hall of Fame destination', 'href="../hall/"'],
  ['accessible skip target', 'id="archive-metrics-title"'],
  ['skip link', 'href="#archive-metrics-title"'],
  ['historical methodology retained', 'Expected wins = all-play wins'],
]) {
  assert(page.includes(fragment), 'Missing '+label);
}
for (const destination of ['../index.html','../managers/','../hall/','record-holders.html','../seasons/2026.html']) {
  const resolved=path.resolve('analytics',destination);
  assert(fs.existsSync(resolved), 'Missing navigation destination: '+destination);
}
assert(!page.includes('☰ Explore Fellas OS'), 'Old product-facing navigation label returned');
assert(!page.includes('2026 · Week 6 snapshot'), 'Frozen data incorrectly styled as live');
assert(page.indexOf('id="current-metrics"') < page.indexOf('class="historical-metrics"'), 'Verified season metrics must appear ahead of archived analysis');
const moduleSource=fs.readFileSync('assets/current-advanced-metrics.mjs','utf8');
for(const marker of ["loadLeagueData('weeklyMatchups')","loadLeagueData('seasonGuide')",'scorePairedWeek(matches,names)','allWins','lastWeek','Incomplete Week'])assert(moduleSource.includes(marker),'Current calculation missing '+marker);

const hub=fs.readFileSync('assets/league-data.mjs','utf8');
assert(hub.includes("weeklyMatchups:'season_weekly_matchups_2016_2026_v1.json'"),'Central weekly matchup binding missing');
assert.equal((page.match(/id="archive-metrics-title"/g)||[]).length,1,'Archive heading target must be unique');
console.log('Archived Advanced Metrics scope and visitor navigation verified.');

// Shared calculator checks: ties, peer counts, conservation and invalid membership.
const {scorePairedWeek}=await import('../assets/paired-week-statistics.mjs');
const games=[{year:2027,week:1,stage:'regular',home:'A',away:'B',homeScore:100,awayScore:100},{year:2027,week:1,stage:'regular',home:'C',away:'D',homeScore:120,awayScore:80}];
const scored=scorePairedWeek(games,['A','B','C','D']);
assert.equal(scored.find(r=>r.name==='A').expectedWins,.5);
assert.equal(scored.find(r=>r.name==='A').actualWins,.5);
assert.equal(scored.reduce((n,r)=>n+r.expectedWins,0),2);
assert.equal(scored.reduce((n,r)=>n+r.actualWins,0),2);
assert.throws(()=>scorePairedWeek(games.slice(0,1),['A','B','C','D']),/Incomplete Week/);
assert.throws(()=>scorePairedWeek([...games,games[0]]),/Duplicate/);
assert.throws(()=>scorePairedWeek([{...games[0],stage:'consolation'}]),/Invalid/);
assert.equal(scorePairedWeek(games.slice(0,1)).length,2,'Historical paired-only scope remains supported');
console.log('Shared paired-week calculations and coverage validation PASS');
