// Release smoke test for the interactive manager Luck vs Performance journey.
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const data=json('data/fellas-central-luck-performance-v1.json');
const schedule=json('data/fellas-central-fortune-v1.json');
const allPlay=json('data/fellas-central-all-play-v1.json');
const eligible=allPlay.coverage.filter(x=>x.year===data.currentYear&&x.eligible);
const html=read('analytics/luck-vs-performance.html');
const page=read('assets/luck-performance-chart.mjs');
const profiles=read('assets/manager-profile-tabs.mjs');
const component=read('assets/manager-luck-performance.mjs');
const holders=read('analytics/record-holders.html');
const records=read('analytics/records.html');
const required=['Stilly','Stew','Thommy','Stover','Birch','Tony','Mitch','Kuhl','JMid','Scott'];
if(data.schema!=='fellas-luck-performance-profiles-v1'||data.managers.length!==14)throw Error('Unexpected Luck vs Performance dataset');
for(const manager of required){
 const row=data.managers.find(x=>x.manager===manager);
 if(!row||!row.currentSeason||row.currentSeason.pairedWeeks!==eligible.length)
  throw Error('Missing manager or current-year data for '+manager);
 if(row.seasonHistory.some(x=>x.year===2026&&x.seasonStatus!=='provisional'))
  throw Error('2026 is not marked provisional: '+manager);
 const canonical=schedule.careerScheduleSurplusNormalized.find(x=>x.manager===manager);
 if(!canonical||Math.abs(row.completedScheduleLuckWins-canonical.winSurplus)>.002)
  throw Error('Career Schedule Luck conflict for '+manager);
}
if(data.currentThroughWeek!==Math.max(...eligible.map(x=>x.week))||data.currentThroughWeek===null)
 throw Error('Current-year Schedule Luck and scoring datasets disagree');
if(!['id="luck-plot"','id="luck-table"','id="scope"','id="include-short"','luck-performance-chart.mjs'].every(x=>html.includes(x)))
 throw Error('Chart is missing core accessible controls or script');
if(!html.includes('id="manager-choice"')||!html.includes('class="chart-viewport"')||!html.includes('min-width:700px'))
 throw Error('Mobile chart needs a scrollable viewport and full-size manager selector');
if(!page.includes("managerChoice.addEventListener('change'")||!page.includes('svg.append(activePoint)')||!page.includes('includeShort.checked=true'))
 throw Error('Selection controls cannot resolve overlapping points or short-tenure deep links');
if(!page.includes('role:\'button\'')||!page.includes('aria-label')||!page.includes("addEventListener('keydown'"))
 throw Error('Interactive chart is not keyboard selectable');
if(!profiles.includes('mountManagerLuckPerformance(profileName,profileHero,contents)')||
 !profiles.includes("advanced.id='profile-advanced-analytics'")||
 profiles.includes('mountManagerLuckPerformance(profileName,profileHero);')||
 !component.includes('luck-vs-performance.html?manager='))
 throw Error('Manager profile must expose Luck vs Performance inside optional advanced analytics, not the opening hero');
if(!holders.includes('luck-vs-performance.html')||!records.includes('luck-vs-performance.html'))
 throw Error('Record Book entry points missing');
console.log('LUCK vs PERFORMANCE JOURNEY VERIFIED: 14 managers, 10 current profiles, complete-season records, current Week '+data.currentThroughWeek+' provisional, chart controls and navigation.');

if(!page.includes("loadLeagueData('luckPerformance')")||!component.includes("loadLeagueData('luckPerformance')"))throw Error('Chart and manager profiles must share the canonical luck projection');
