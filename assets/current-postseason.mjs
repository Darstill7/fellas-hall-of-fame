// Read-only view of certified central postseason data; historical archives remain intact.
import {loadLeagueData} from './league-data.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
const name=s=>s==='Tom'?'Thommy':s;
const score=n=>Number(n).toFixed(2);
const label={opening:'Opening round',semifinal:'Semifinals',final:'Championship'};
export function renderCurrentPostseason(host,season,manager=null){
 host.replaceChildren();
 if(!season){host.hidden=true;return}
 host.hidden=false;
 host.append(el('h2',season.year+' · Certified postseason'),el('p','Finalized through Week '+season.throughWeek+(season.complete?' · Complete':' · In progress')));
 if(manager){
  const seed=season.qualifiers.find(q=>name(q.manager)===name(manager));
  const row=season.consolation.standings.find(q=>name(q.manager)===name(manager));
  if(seed)host.append(el('p','Playoff seed #'+seed.seed+(seed.seed<=2?' · First-round bye':'')));
  if(row)host.append(el('p','Shitter Bowl · '+score(row.points)+' cumulative points'));
  if(season.champion&&name(season.champion)===name(manager))host.append(el('strong','League champion'));
  if(season.complete&&season.consolation.lowestManagers.some(m=>name(m)===name(manager))&&!season.consolation.tieRequiresResolution)host.append(el('strong','Shitter of the Year'));
 }
 else{
  host.append(el('h3','Championship field'));
  const seeds=el('ol');for(const q of season.qualifiers)seeds.append(el('li',name(q.manager)+(q.seed<=2?' · Bye':'')));host.append(seeds);
  if(season.champion)host.append(el('h3','Champion: '+name(season.champion)));
 }
 const games=season.games.filter(g=>!manager||[g.homeManager,g.awayManager].some(m=>name(m)===name(manager)));
 if(games.length){
  const list=el('ul');for(const g of games)list.append(el('li','Week '+g.week+' · '+label[g.round]+' · '+name(g.homeManager)+' '+score(g.homeScore)+' – '+score(g.awayScore)+' '+name(g.awayManager)+' · '+name(g.winnerManager)+' advanced'));host.append(list);
 }
 if(!manager){
  host.append(el('h3','Shitter Bowl · cumulative points'));
  const table=el('table'),thead=el('thead'),header=el('tr');
  for(const title of ['Manager','Points'])header.append(el('th',title));thead.append(header);table.append(thead);
  const body=el('tbody');for(const r of season.consolation.standings){const tr=el('tr');tr.append(el('td',name(r.manager)),el('td',score(r.points)));body.append(tr)}table.append(body);host.append(table);
  if(season.complete)host.append(el('p',season.consolation.tieRequiresResolution?'Lowest-score tie requires resolution.':'Shitter of the Year: '+name(season.consolation.lowestManagers[0])));
 }
 host.append(el('p','Source: certified central postseason receipts. Historical record totals are shown separately.'));
}
export async function mountCurrentPostseason(){
 const hosts=[...document.querySelectorAll('[data-current-postseason]')];if(!hosts.length)return;
 try{
  const [doc,context]=await Promise.all([loadLeagueData('currentPostseason'),loadLeagueData('activeSeasonContext')]);
  const season=doc.seasons.find(s=>s.year===context.year);
  for(const host of hosts){
   const picker=document.getElementById('manager');
   const paint=()=>renderCurrentPostseason(host,season,host.dataset.currentPostseason==='manager'?picker?.value||host.dataset.manager:null);
   paint();if(host.dataset.currentPostseason==='manager')picker?.addEventListener('change',paint);
  }
 }catch(e){console.error('Central postseason unavailable',e);for(const host of hosts){host.hidden=true}}
}
if(typeof document!=='undefined')mountCurrentPostseason();
