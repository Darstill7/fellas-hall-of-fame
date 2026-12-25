Warning: truncated output (original token count: 6655)
Total output lines: 337

import {gmHistory,gmCareers} from './gm-performance.mjs';
import {loadLeagueData as data} from './league-data.mjs';
import {fellasLeague,managerSlug,normalizeManager} from './league-config.mjs';
import {managerPersonas} from './manager-personas.mjs';

import {gameHash,selectedGame,decisionURL,playoffSummary} from './profile-navigation.mjs';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const n=x=>x.toLocaleString('en-US',{maximumFractionDigits:2});
const record=s=>[s.w,s.l,...(s.t?[s.t]:[])].join('–');
const pct=s=>s.games?(100*(s.w+s.t/2)/s.games).toFixed(1)+'%':'—';
const row=(left,right)=>`<div class="row"><span>${left}</span><b>${right}</b></div>`;
const link=(path,label)=>`<a class="row" href="${esc(path)}">${esc(label)} <span>›</span></a>`;
const stats=items=>'<div class="stats">'+items.map(([label,value])=>`<div><b>${value}</b><small>${label}</small></div>`).join('')+'</div>';
const teams=fellasLeague.managers;
const name=normalizeManager(new URLSearchParams(location.search).get('manager'));
const tabs=['Overview','Seasons','Records','Rivals','GM'];
const route=(who,tab)=>'?manager='+encodeURIComponent(who)+'#'+tab.toLowerCase();
const archive='./'+managerSlug(teams.includes(name)?name:teams[0])+'/';
const player=id=>'../labs/player-directory-preview.html?player='+encodeURIComponent(id);
const fold=(title,value,inside)=>`<details><summary><span>${title}</span><span>${value}</span></summary>${inside}</details>`;
const meter=(label,value,ratio)=>`<div class="line"><span>${label}<span class="bar"><i style="width:${100*ratio}%"></i></span></span><b>${value}</b></div>`;
let career,guide,m,years,titles,latest;
const article=$('article');
function milestones(){
 const target=Math.floor(m.regular.w/10+1)*10;
 const points=years.reduce((sum,x)=>sum+Math.round(x.pf*100),0)/100;
 const next=(Math.floor(points/1000)+1)*1000;
 return '<h2>Milestone watch</h2>'+meter(target+' career wins',target-m.regular.w+' to go',m.regular.w/target)+meter(n(next)+' career points',n(next-points)+' to go',points/next);
}
async function games(){
 const ledger=await data('matchups');
 return ledger.games.filter(g=>g.stage==='regular'&&[g.home,g.away].includes(name)).map(g=>{
  const home=g.home===name,us=home?g.homeScore:g.awayScore,them=home?g.awayScore:g.homeScore;
  return {...g,us,them,opp:home?g.away:g.home,result:us>them?'W':us<them?'L':'T'};
 }).sort((a,b)=>b.year-a.year||b.week-a.week);
}
const log=(rows,inSeason=false)=>rows.map(g=>{
 const label=g.year+' · W'+g.week+'<small>vs '+esc(g.opp)+'</small>';
 const result=g.result+' '+n(g.us)+'–'+n(g.them);
 if(!inSeason)return '<a class="row game-link" href="'+gameHash(g)+'"><span>'+label+'</span><b>'+result+' ›</b></a>';
 const url='../analytics/rivalry-war-room.html?a='+encodeURIComponent(name)+'&b='+encodeURIComponent(g.opp);
 const compare=teams.includes(g.opp)?'<a class="compare-game" href="'+esc(url)+'" aria-label="Compare with '+esc(g.opp)+'">'+label+'</a>':label;
 return '<div class="season-game" data-game="'+gameHash(g)+'" tabindex="-1">'+row(compare,result)+'</div>';
}).join('');
function decisions(year){
 const url=decisionURL(name,year);
 return url?link(url,year+' GM grades & decisions · Preview'):'';
}
async function postseason(slot,standings){
 try{
  const board=await data('shitterBowl'+fellasLeague.season);
  const [title,sub]=playoffSummary(board,standings.map(s=>s.name),name);
  slot.innerHTML='<a class="row" href="../analytics/playoff-race.html?manager='+encodeURIComponent(name)+'"><span><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></span><span>›</span></a>';
 }catch{
  slot.innerHTML=link('../analytics/playoff-race.html','Postseason update unavailable · Open playoffs');
 }
}
async function overview(host){
 const a=latest,persona=managerPersonas[name];
 const standings=guide[a.year].standings;
 const avg=standings.reduce((s,x)=>s+x.pf,0)/standings.reduce((s,x)=>s+x.games,0);
 host.innerHTML=`<div class="columns"><div><h2>${a.year} regular season</h2>
 <small>${a.games} games · League average ${n(avg)} pts/game</small>
 ${stats([['Record',record(a)],['Pts/game',n(a.pf/a.games)],['Total points',n(a.pf)]])}
 <div id="profile-playoffs"></div><div id="recent"></div>${link('#seasons','Season history & lineups')}${decisions(a.year)}</div>
 <div>${milestones()}${link('#records','Personal bests & records')}</div></div>
 <h2>Franchise story</h2><p>${esc(persona?.origin??'')}</p>
 ${titles.length?row('Championships',titles.join(' · ')):''}
 ${link(archive+'#franchise-story','Full career story')}`;
 if(a.year===fellasLeague.season&&a.games===fellasLeague.regularSeasonWeeks)void postseason(host.querySelector('#profile-playoffs'),standings);
 const recent=(await games()).filter(g=>g.year===a.year).slice(0,5).reverse();
 host.querySelector('#recent').innerHTML='<h3>Recent form</h3><div class="form">'+recent.map(g=>`<a href="${gameHash(g)}" aria-label="Week ${g.week}, ${g.result} vs ${esc(g.opp)}"><span class="${g.result}">${g.result}<small>W${g.week}</small></span></a>`).join('')+'</div>'+log(recent.slice(-1));
}
function finishLabel(year,placements){
 const rank=placements?.seasons.find(s=>s.year===year)?.finishes.find(f=>f.manager===name)?.rank;
 if(rank===1 || titles.includes(year))return 'Champion';
 if(rank)return rank+({2:'nd',3:'rd'}[rank]||'th')+' place';
 return year===latest.year && !guide[year].champion?'In progress':'Finish unavailable';
}
async function seasons(host){
 const [all,placements]=await Promise.all([games(),data('finalPlacements').catch(()=>null)]);
 const peak=Math.max(...years.map(y=>y.pf/y.games));
 host.innerHTML='<h2>Season history</h2><small>Final place and regular-season stats. Select a year for results.</small>'+
 '<label class="row">Compare seasons<select id="metric"><option>Pts/game</option><option>Win pct.</option></select></label>'+
 years.map(y=>{
 const league=guide[y.year].standings;
 const avg=league.reduce((s,x)=>s+x.pf,0)/league.reduce((s,x)=>s+x.games,0);
 const score=y.pf/y.games;
 return fold(y.year+' · '+finishLabel(y.year,placements)+'<small>'+n(score)+' pts/game</small><span class="bar"><i style="width:'+score/peak*100+'%"></i></span>',record(y),
 meter('Scoring',n(score),score/Math.max(score,avg))+meter('League',n(avg),avg/Math.max(score,avg))+decisions(y.year)+log(all.filter(g=>g.year===y.year),true));
 }).join('')+'<h2>Playoff lineups</h2><small>2020–25 winners’ bracket</small><div id="playoffs" class="block"></div>';
 host.querySelector('#metric').onchange=e=>{
  const wins=e.target.selectedIndex===1;
  host.querySelectorAll(':scope > details').forEach((el,i)=>{
   const y=years[i],score=y.pf/y.games;
   el.querySelector('small').textContent=wins?pct(y)+' win pct.':n(score)+' pts/game';
   el.querySelector('.bar i').style.width=(wins?(y.w+y.t/2)/y.games:score/peak)*100+'%';
  });
 };
 if(host.isConnected&&location.hash.startsWith('#seasons/')){
  const game=selectedGame(location.hash,all);
  const target=game&&host.querySelector('[data-game="'+gameHash(game)+'"]');
  if(target){
   target.closest('details').open=true;
   target.classList.add('selected-game');
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'center'});
  }else host.querySelector('h2').insertAdjacentHTML('afterend','<p>Game unavailable for this manager. Choose a season below.</p>');
 }
 const slot=host.querySelector('#playoffs');
 try{await (await import('./player-archive.mjs')).franchisePlayoffs(slot,name)}
 catch{slot.textContent='Playoff lineups unavailable.'}
}
async function records(host){
 host.innerHTML='<h2>Personal bests</h2><small>Regular season</small>'+
 [['Highest score',m.bestWeek],['Biggest win',m.biggestWin],['Closest win',m.closestWin],['Closest loss',m.closestLoss]].map(([label,g],i)=>g?'<a class="row game-link" href="'+gameHash(g)+'"><span>'+label+'<small>'+g.year+' · W'+g.week+' vs '+esc(g.opponent)+'</small></s…2655 tokens truncated…unranked. We add the differences before rounding. A starts one standard deviation above the league mean, B at 0.35 above, C at 0.35 below and D at one below. Lower results earn F.</p>'+
 '<p>This measures lineup production. Bench depth, future value, playoffs and separate deal grades stay outside the calculation. Move history can be incomplete.</p>')+
 '</section>';
}
async function gm(host){
 const [draft,trades,careerPlayers,receipts]=await Promise.all(['draftReceipts','tradeGrades','playerCareerPreview','trades'].map(data));
 let seasons,grades;
 let performance='<h2>2026 GM performance</h2><small>Grade unavailable while lineup totals are being verified.</small>';
 try{
  const [ledger,adds,schedule]=await Promise.all(['playerStarts','acquisitionReceipts','matchups'].map(data));
  const inputs={teams,draft,trades:receipts,ledger,adds,schedule};

  const history=gmHistory(inputs,await data('draftProduction'),careerPlayers.players);
  const requested=new URL(location.href).searchParams.get('gmYear');
  const selected=requested==='career'||history.some(s=>String(s.year)===requested&&s.league.some(r=>r.owner===name))?requested:'2026';
  // Keep the historical profile usable if the preview is unavailable.
  grades=await data('gmGradesPreview').catch(()=>null);
  performance=gmPanel(history,careerPlayers.players,selected,grades);
  seasons=history;
 }catch(err){console.warn('GM performance unavailable',err)}
 const deals=new Map(receipts.map(t=>[String(t.id),t]));
 function exchange(s){
  const deal=deals.get(String(s.id)),side=deal?.sides.find(x=>x.manager===name);
  const partners=deal?.sides.filter(x=>x.manager!==name).map(x=>esc(x.manager)).join(' &amp; ');
  const flow=(label,value)=>'<div class="flow"><small>'+label+'</small><span>'+esc(value||'Unconfirmed')+'</span></div>';
  return '<a class="exchange" href="../analytics/trade-museum.html?manager='+encodeURIComponent(name)+'&trade='+encodeURIComponent(s.id)+'">'+
   '<small>'+s.year+' · Week '+s.transactionWeek+' · '+esc(s.classification)+'</small>'+
   '<div class="partner"><strong>'+(partners?'With '+partners:'Trade details')+'</strong><b>'+esc(s.candidate?.grade??'—')+' ›</b></div>'+
   flow('Incoming',side?.assets)+flow('Outgoing',side?.outgoingAssets)+'</a>';
 }
 const legends=careerPlayers.players.flatMap(p=>{
  const s=p.managerProduction.find(x=>x.manager===name);
  return s?[{...s,p}]:[];
 }).sort((a,b)=>b.points-a.points);
 const sides=trades.rows.filter(t=>t.manager===name).sort((a,b)=>b.year-a.year||b.transactionWeek-a.transactionWeek);
 host.innerHTML='<div id="gm-history">'+performance+'</div>'+'<h2>Franchise leaders</h2><small>Recorded regular-season starter points · Sleeper era</small>'+
 legends.slice(0,5).map(s=>row('<a href="'+player(s.p.playerId)+'">'+esc(s.p.name)+'</a><small>'+s.starts+' starts</small>',n(s.points))).join('')+
 link('../labs/player-directory-preview.html?manager='+name,'All franchise players')+
 '<h2>Draft history</h2><small>Available original draft receipts</small>'+
 [...draft.seasons].sort((a,b)=>b-a).map(y=>{
 const picks=draft.rows.filter(x=>x.year===y&&x.manager===name).sort((a,b)=>a.overall-b.overall);
 return picks.length?fold(y,picks.length+' picks',picks.map(x=>{
  const pick=row('R'+x.round+' · #'+x.overall,esc(x.receipt.playerName||x.receipt.player||"Name unavailable")+(x.keeper?' · Kept':''));
  const sent=receipts.filter(t=>t.year===y&&x.playerId&&t.sides.some(s=>s.manager===name&&s.outgoing?.some(a=>String(a.id)===String(x.playerId))));
  return pick+sent.map(t=>link('../analytics/trade-museum.html?manager='+encodeURIComponent(name)+'&trade='+encodeURIComponent(t.id),'Week '+t.week+' · Trade with '+t.sides.filter(s=>s.manager!==name).map(s=>s.manager).join(', '))).join('');
 }).join('')):'';
 }).join('')+link('../analytics/drafts.html?manager='+encodeURIComponent(name),'Complete draft archive')+
 '<h2>Trades</h2>'+'<small>'+sides.length+' deals · Model grades · Select a trade for details</small>'+
 [...new Set(sides.map(s=>s.year))].map((year,i)=>{
  const group=sides.filter(s=>s.year===year);
  return '<details'+(i?'':' open')+'><summary><span>'+year+'</span><span>'+group.length+(group.length===1?' deal':' deals')+'</span></summary>'+group.map(exchange).join('')+'</details>';
 }).join('')+
 link('../analytics/trade-museum.html?manager='+name,'Trade Museum')+link('../analytics/keeper-tracker.html?manager='+name,'Keeper rounds')+
 link('../analytics/manager-report-cards.html?manager='+name,'Manager report card');
 if(seasons){
  const panel=host.querySelector('#gm-history');
  panel.onchange=e=>{
   if(e.target.id!=='gm-period')return;
   const value=e.target.value;
   const url=new URL(location.href);url.searchParams.set('gmYear',value);
   window.history.replaceState(null,'',url);
   panel.innerHTML=gmPanel(seasons,careerPlayers.players,value,grades);
   panel.querySelector('select').focus({preventScroll:true});
  };
 }
}
// Save the exact originating link, including repeated personal records for one game.
article.addEventListener('click',event=>{
 const a=event.target.closest('a[href^="#seasons/"]');
 if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const links=[...article.querySelectorAll('a[href^="#seasons/"]')];
 const source={hash:location.hash,index:links.indexOf(a),target:a.hash};
 history.replaceState({...history.state,profileSource:source},'');
});
function restoreSource(host){
 const source=history.state?.profileSource;
 if(!host.isConnected||!source||source.hash!==location.hash)return;
 const a=host.querySelectorAll('a[href^="#seasons/"]')[source.index];
 if(!a||a.hash!==source.target)return;
 const fold=a.closest('details');
 if(fold)fold.open=true;
 a.focus({preventScroll:true});
 a.scrollIntoView({block:'center'});
}
function render(){
 const tab=tabs.find(t=>'#'+t.toLowerCase()===location.hash.split('/')[0])??tabs[0];
 document.title=name+' · '+tab+' | The Fellas';
 $('nav').innerHTML=tabs.map(t=>`<a href="#${t.toLowerCase()}" ${t===tab?'aria-current="page"':''}>${t}</a>`).join('');
 const host=document.createElement('div');host.textContent='Loading…';article.replaceChildren(host);
 [overview,seasons,records,rivals,gm][tabs.indexOf(tab)](host).then(()=>restoreSource(host)).catch(e=>{
  console.error(e);
  if(host.textContent==='Loading…')host.replaceChildren();
  const retry=document.createElement('button');retry.textContent='Retry loading '+tab;retry.onclick=render;host.append(retry);
 });
 window.scrollTo(0,0);
}
async function start(){
 if(!teams.includes(name)){location.replace('./');return}
 $('#archive').href=archive;
 [career,guide]=await Promise.all(['careerRecords','seasonGuide'].map(data));
 m=career.managers.find(x=>x.manager===name);
 years=[...m.annual].sort((a,b)=>b.year-a.year);
 latest=years[0];
 titles=years.filter(y=>guide[y.year].champion===name).map(y=>y.year);
 $('#identity').innerHTML=`<div class="name"><div><h1>${name}</h1><small>Member since ${m.firstSeason}</small></div>
 <select aria-label="Switch manager"><option disabled selected>Switch</option>${teams.map(t=>'<option>'+t+'</option>').join('')}</select></div>
 ${stats([['Career record',record(m.regular)],['Win pct.',pct(m.regular)],['Titles',titles.length]])}`;
 $('select').onchange=e=>location.assign(route(e.target.value,tabs.find(t=>'#'+t.toLowerCase()===location.hash.split('/')[0])||'Overview'));
 $('#share').onclick=async e=>{
  const button=e.currentTarget;
  try{if(navigator.share)await navigator.share({title:document.title,url:location.href});
   else{await navigator.clipboard.writeText(location.href);button.textContent='Link copied';setTimeout(()=>button.textContent='Share profile',2000)}}
  catch(err){if(err.name!=='AbortError')prompt('Copy profile link',location.href)}
 };
 window.addEventListener('hashchange',render);render();
}
start().catch(e=>{console.error(e);$('#identity').innerHTML='Profile unavailable. '+link(archive,'Open franchise archive')});
