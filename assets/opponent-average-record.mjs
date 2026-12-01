import {loadLeagueData} from './league-data.mjs';
// Opponent scoring-average record: completed regular seasons, canonical matchups only.
const container=document.getElementById('opponent-average-record');
const number=(n,dp=2)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp});
const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
const table=(entries,captionText)=>{
 const t=el('table',undefined,'opponent-average-table');t.append(el('caption',captionText));
 const thead=el('thead'),tr=el('tr');
 for(const heading of ['Rank','Manager','Season','PA / game','Total PA','Games','Record'])tr.append(el('th',heading));
 thead.append(tr);t.append(thead);
 const body=el('tbody');
 for(const item of entries){const line=el('tr');
  for(const value of [item.rank,item.manager,item.year,number(item.average),number(item.pa),item.games,item.w+'–'+item.l+(item.t?'–'+item.t:'')])line.append(el('td',String(value)));
  if(item.rank===1)line.className='record-best';
  body.append(line);
 }t.append(body);return t;
};
async function loadOpponentAverage(){
 try{
  const archive=await loadLeagueData('scheduleIntelligence');
  const latestYear=archive.currentYear;
  const rows=Object.entries(archive.years).flatMap(([year,season])=>season.stats.map(r=>({...r,year:Number(year),average:r.sos})));
  const completed=rows.filter(item=>archive.years[item.year].completed&&item.games>=12)
   .sort((a,b)=>b.average-a.average||b.pa-a.pa||a.year-b.year||a.manager.localeCompare(b.manager));
  if(!completed.length)throw Error('No completed eligible seasons');
  completed.forEach((item,i)=>{item.rank=1+completed.findIndex(other=>other.average===item.average)});
  const winner=completed[0];
  container.replaceChildren();
  const hero=el('div',undefined,'opponent-average-hero');
  hero.append(el('span','ALL-TIME RECORD · HIGHEST OPPONENT SCORING AVERAGE','eyebrow'),
   el('strong',number(winner.average)+' points/game','opponent-average-value'),
   el('p',winner.manager+' · '+winner.year+' · '+number(winner.pa)+' points against over '+winner.games+' games ('+winner.w+'–'+winner.l+(winner.t?'–'+winner.t:'')+')'));
  container.append(hero);
  container.append(table(completed.slice(0,10),'Highest opponent points per regular-season game: all-time top ten'));
  const details=el('details',undefined,'leader-nonholders');
  details.append(el('summary','Explore all '+completed.length+' eligible manager-seasons'));
  details.append(table(completed,'All completed seasons, ranked by opponent points per game'));
  container.append(details);
  const ongoing=rows.filter(item=>item.year===latestYear&&!archive.years[item.year].completed)
   .sort((a,b)=>b.average-a.average||b.pa-a.pa);
  if(ongoing.length){
   const preview=el('details',undefined,'leader-nonholders');
   preview.append(el('summary',latestYear+' in progress · opponent scoring averages (not eligible for the record yet)'));
   ongoing.forEach((item,i)=>{item.rank=i+1});
   preview.append(table(ongoing,'Current season through Week '+archive.years[latestYear].throughWeek+' · provisional standings'));
   container.append(preview);
  }
  container.append(el('p','Method: opponents\u2019 total regular-season points divided by recorded matchups. Completed seasons with at least 12 recovered games qualify. All years are compared descriptively; ESPN and Sleeper scoring rules differed. Bye weeks are not counted as games.','muted'));
 }catch(error){
  console.error('Opponent scoring average record failed:',error);
  container.replaceChildren(el('p','The opponent scoring-average leaderboard is temporarily unavailable. No historical records are shown without verified matchups.','scope'));
 }
}
if(container)loadOpponentAverage();
