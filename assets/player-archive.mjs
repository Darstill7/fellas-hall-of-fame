import {loadLeagueData} from './league-data.mjs';
import {compareStats} from './player-playoffs.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const fmt=n=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:2});
const href=id=>new URL('../labs/player-directory-preview.html?player='+encodeURIComponent(id),import.meta.url).href;
function profileLink(p){const a=el('a',p.name);a.href=href(p.playerId);return a}
const round={opening:'First round',semifinal:'Semifinal',final:'Championship'};
function matchup(g,index,owner,id){
 const details=el('details',null,'pa-game'),summary=el('summary');
 const team=g.sides.find(t=>t.manager===owner),other=g.sides.find(t=>t!==team);
 const top=el('div'),result=el('strong',id?fmt(team.starters.find(r=>r[0]===id)[1])+' pts':(g.winner===owner?'W':'L')+' '+fmt(team.score)+'–'+fmt(other.score));
 top.append(el('b',g.year+' · '+round[g.round]),el('small',owner+' vs '+other.manager+' · W'+g.week));
 summary.append(top,result);details.append(summary);
 details.ontoggle=()=>{
  if(!details.open||details.children.length>1)return;
  for(const side of [team,other]){
   const group=el('div',null,'pa-team');
   group.append(el('h4',side.manager+' · '+fmt(side.score)+(side.manager===g.winner?(g.round==='final'?' · Champion':' · Winner'):'')));
   for(const [key,pts] of side.starters){
    const p=index.players.get(key),row=el('div',null,'pa-row');
    row.append(el('small',p.position),key===id?el('b',p.name):profileLink(p),el('span',fmt(pts)));group.append(row);
   }
   details.append(group);
  }
 };
 return details;
}
function playoffLog(host,index,id){
 const starts=index.byPlayer.get(id)??[];
 host.append(el('h3','Postseason'),el('p','2020–25 winners’ bracket · Open a game for both starting lineups.','player-context'));
 if(!starts.length){host.append(el('p','No recorded starts in these playoff games.'));return}
 const totals=compareStats(index.players.get(id),index,null);
 host.append(el('p',starts.length+' '+(starts.length===1?'start':'starts')+' · '+fmt(totals[4])+' pts · '+totals[6]+' title '+(totals[6]===1?'win':'wins'),'pp-summary'));
 for(const r of [...starts].reverse())host.append(matchup(r.game,index,r.manager,id));
}
function comparison(host,index,player){
 const fold=el('details',null,'pa-compare'),summary=el('summary','Compare players');
 const controls=el('div',null,'pa-controls'),search=el('input'),pick=el('select'),year=el('select'),out=el('div');
 search.type='search';search.placeholder='Find another player';search.setAttribute('aria-label','Search comparison players');
 pick.setAttribute('aria-label','Comparison player');year.setAttribute('aria-label','Compare season');
 const candidates=[...index.players.values()].filter(p=>p.playerId!==player.playerId).sort((a,b)=>a.name.localeCompare(b.name));
 const params=new URLSearchParams(location.search);
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 function list(){
  pick.replaceChildren(new Option('Choose a player',''));
  for(const p of candidates.filter(p=>normalize(p.name+' '+p.position).includes(normalize(search.value))))pick.add(new Option(p.name+' · '+p.position,p.playerId));
  if(pick.length===2)pick.selectedIndex=1;
  if(pick.length===1)pick.options[0].text='No matches';
 }
 function seasons(preferred){
  year.replaceChildren(new Option('All seasons',''));
  const both=[player,index.players.get(pick.value)].filter(Boolean);
  const years=both.flatMap(p=>[...(p.seasons??[]).map(r=>r.year),...(index.byPlayer.get(p.playerId)??[]).map(r=>r.game.year)]);
  for(const y of [...new Set(years)].sort((a,b)=>b-a))year.add(new Option(String(y),String(y)));
  year.value=preferred||'';if(year.selectedIndex<0)year.value='';
 }
 function paint(){
  const opponent=index.players.get(pick.value);
  const url=new URL(location.href);
  for(const [key,value] of [['compare',pick.value],['season',opponent&&year.value]])if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
  if(url.href!==location.href)history.replaceState(history.state,'',url);
  out.replaceChildren();year.disabled=!opponent;
  if(!opponent)return;
  const a=compareStats(player,index,Number(year.value)),b=compareStats(opponent,index,Number(year.value));
  const head=el('div',null,'pa-pair');head.append(el('strong',player.name),el('small','vs'),profileLink(opponent));out.append(head);
  ['Regular starts','Starter points','Pts per start','Playoff starts','Playoff points','Final starts','Title wins'].forEach((label,i)=>{
   const row=el('div',null,'pa-pair');row.append(el('b',fmt(a[i])),el('span',label),el('b',fmt(b[i])));out.append(row);
  });
  out.append(el('p','Fellas starts only. Playoffs cover 2020–25. A dash means no qualifying evidence.','player-context'));
 }
 search.oninput=()=>{list();seasons();paint()};pick.onchange=()=>{seasons(year.value);paint()};year.onchange=paint;
 list();if(candidates.some(p=>p.playerId===params.get('compare')))pick.value=params.get('compare');
 seasons(params.get('season'));fold.open=!!pick.value;
 controls.append(search,pick,year);fold.append(summary,controls,out);host.append(fold);paint();
}
export async function mountArchive(host,id,nav,anchor){
 const index=await loadLeagueData('playerPostseason'),p=index.players.get(id);
 if(!p||!host.isConnected||host.hidden||new URL(location.href).searchParams.get('player')!==id)return;
 const compare=el('div'),games=el('section',null,'pa-playoffs');
 if(nav){
  if(nav.parentNode!==host)return;
  nav.after(compare);anchor.before(games);
  const jump=el('button','Playoffs');jump.type='button';jump.onclick=()=>{games.tabIndex=-1;games.focus({preventScroll:true});games.scrollIntoView()};nav.append(jump);
 }else{
  host.replaceChildren(el('h2',p.name+' · '+p.position),el('p','No recorded regular-season starts.'),compare,games);
 }
 playoffLog(games,index,id);comparison(compare,index,p);
}
export async function franchisePlayoffs(host,name){
 const index=await loadLeagueData('playerPostseason'),games=index.byManager.get(name)??[];
 const finals=games.filter(g=>g.round==='final'),wins=games.filter(g=>g.winner===name);
 const stats=el('div',null,'pa-stats');
 for(const [label,value] of [['Playoff W–L',wins.length+'–'+(games.length-wins.length)],['Finals',finals.length],['Titles',finals.filter(g=>g.winner===name).length]]){
  const item=el('div');item.append(el('strong',games.length?value:'—'),el('small',label));stats.append(item);
 }
 host.replaceChildren(stats);
 if(!games.length)host.append(el('p','No winners’ bracket appearances in this archive.'));
 for(const g of [...games].reverse())host.append(matchup(g,index,name));
}
