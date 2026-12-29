import assert from 'node:assert/strict';
import fs from 'node:fs';
import {canonicalAliasURL,canonicalAlias,normalizeShellRoute} from '../assets/fellas-design-v31.mjs';
import {resolvePublishedCover} from '../assets/home-app-v3.mjs';
const base='https://example.test/fellas-hall-of-fame/';
assert.equal(normalizeShellRoute(''),'index.html');
assert.equal(normalizeShellRoute('managers/'),'managers/index.html');
assert.equal(canonicalAlias('analytics/records.html'),null);
const aliases=fs.readdirSync('rivalries',{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name.includes('-vs-'));
assert.equal(aliases.length,45);
for(const {name} of aliases){
 for(const suffix of ['/','/index.html']){
  const uri=new URL('rivalries/'+name+suffix+'?manager=Stilly#history',base);
  const target=canonicalAliasURL(uri,base);
  assert.equal(target.href,base+'rivalries/'+name+'.html?manager=Stilly#history');
  assert(fs.existsSync('rivalries/'+name+'.html'),name+' missing target');
 }
}
for(let year=2020;year<=2026;year++){
 const alias='seasons/'+year+'/index.html';
 assert.equal(canonicalAliasURL(new URL(alias+'?tab=results#scores',base),base).href,base+'seasons/'+year+'.html?tab=results#scores');
 assert(fs.readFileSync(alias,'utf8').includes('route-alias-v31.mjs'));
}
assert.equal(canonicalAliasURL(base+'home/?year=2025#news',base).href,base+'index.html?year=2025#news');
assert.equal(canonicalAliasURL('https://foreign.test/rivalries/a-vs-b/',base),null);
assert.equal(canonicalAliasURL(base+'rivalries/a-vs-b.html',base),null);
const archive=new URL('weekly-shitter/',base),article=new URL('issue-07.html',archive);
assert.equal(resolvePublishedCover('assets/issue-07-social.jpg',archive,article),new URL('assets/issue-07-social.jpg',archive).href);
assert.equal(resolvePublishedCover('https://darstill7.github.io/fellas-hall-of-fame/weekly-shitter/assets/issue-07-social.jpg',archive,article),new URL('assets/issue-07-social.jpg',archive).href);
assert.equal(resolvePublishedCover('https://other.test/assets/cover.jpg',archive,article),null);
assert.equal(resolvePublishedCover('../assets/cover.jpg',archive,article),null);
assert.equal(resolvePublishedCover('https://darstill7.github.io/fellas-hall-of-fame/tuesday-hangover/assets/a.jpg',archive,article),null);
for(const p of ['analytics/power-ratings.html','analytics/expanded-records.html','seasons/unified-record-book.html'])assert(!/through Week [78]|THROUGH WEEK [78]/i.test(fs.readFileSync(p,'utf8')),p+' stale live coverage label');
const scheduleLab=fs.readFileSync('seasons/all-time-schedule-swap.html','utf8');
assert.ok(scheduleLab.includes("loadLeagueData('scheduleIntelligence')"));
assert.ok(scheduleLab.includes('compareSchedules(data,p.value,o.value)'));
assert.ok(scheduleLab.includes('data.years[x].throughWeek'));
assert.doesNotMatch(scheduleLab,/historicalScheduleSwap|Week 7 of 2026/);
console.log('PASS: 53 canonical alias destinations, state preservation, trusted editorial covers and source-driven coverage labels.');
