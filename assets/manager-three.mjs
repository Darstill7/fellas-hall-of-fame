import {compareSeason} from './season-comparison.mjs';
import {tradeMatrixIndex,tradeDecisionMarkup,compareTradeMatrixDecisions} from './gm-trade-matrix.mjs';
import {rankedSeasonDecisions} from './gm-insights.mjs';
import {decisionPoints,decisionStanding,DECISION_SCALE_NOTE} from './gm-decision-display.mjs';
import {careerBoard} from './gm-careers.mjs';
import {why,standing,signed as gmPoints} from './gm-pick-explainer.mjs';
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
 return '<div class="season-game" data-game="'+gameHash(g)+'" tabindex="-1">'+row(compare,g.year>=2020?'<a class="fr-result" href="'+gameHash(g)+'" aria-label="Week '+g.week+' vs '+esc(g.opp)+' · '+result+' · Starting lineups">'+result+' ›</a>':result)+'</div>';
}).join('');
function decisions(year){
 const url=decisionURL(name,year);
 return url?link(url,year+' GM grades & decisions · Preview'):'';
}
async function postseason(slot,standings){
 try{
  const board=await data('shitterBowl'+fellasLeague.season);
  const [title,sub]=playoffSummary(board,standings.map(s=>s.name),name);
  slot.innerHTML='<h2>Postseason</h2><a class="row" href="../analytics/playoff-race.html?manager='+encodeURIComponent(name)+'"><span><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></span><span>›</span></a>';
 }catch{
  slot.innerHTML=link('../analytics/playoff-race.html','Postseason update unavailable · Open playoffs');
 }
}
async function story(host){
 const doc=await data('managerBiographies');
 const entry=doc.managers[name==='Thommy'?'Tom':name];
 if(!entry?.biography)throw Error('Missing career story');
 const paragraphs=entry.biography.trim().split(/\n\s*\n/);
 const minutes=Math.max(1,Math.ceil(entry.biography.trim().split(/\s+/).length/220));
 const next=teams[(teams.indexOf(name)+1)%teams.length];
 if(!host.isConnected)return;
 host.innerHTML='<section class="profile-story" aria-labelledby="column-title">'+
  '<small>The Fellas · Franchise stories · '+minutes+' min read</small>'+
  '<h2 tabindex="-1" id="column-title">'+esc(entry.headline||name+'’s story')+'</h2>'+
  '<div class="column-copy">'+paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+'</div>'+
  '<div id="column-game"></div>'+link('#overview','Back to '+name+'’s overview')+
  link(route(next,'Story'),'Read next · '+next)+'</section>';
 document.title=(entry.headline||name)+' | The Fellas';
 if(!history.state?.profileSource)host.querySelector('h2').focus({preventScroll:true});
 if(entry.featuredGame){
  const {year,week,opponent}=entry.featuredGame;
  const game=(await games().catch(()=>[])).find(g=>g.year===year&&g.week===week&&g.opp===opponent);
  if(game&&host.isConnected)host.querySelector('#column-game').innerHTML='<h3>From the game log</h3>'+log([game]);
 }
}
async function overview(host){
 const a=latest,persona=managerPersonas[name];
 const standings=guide[a.year].standings;
 const avg=standings.reduce((s,x)=>s+x.pf,0)/standings.reduce((s,x)=>s+x.games,0);
 host.innerHTML=`<div class="columns"><div><section class="fr-panel fr-season"><h2>${a.year} regular season</h2>
 <small>${a.games} games · League average ${n(avg)} pts/game</small>
 ${stats([['Record',record(a)],['Pts/game',n(a.pf/a.games)],['Total points',n(a.pf)]])}
 <div id="recent"></div>${link('#seasons','Season history & lineups')}${decisions(a.year)}</section><div id="profile-playoffs"></div></div>
 <div><section class="fr-panel">${milestones()}${link('#records','Personal bests & records')}</section>
 <section class="fr-panel fr-story"><h2>Franchise story</h2><p>${esc(persona?.origin??'')}</p>
 ${titles.length?row('Championships',titles.join(' · ')):''}
 ${link('#story','Read '+name+'’s full story')}</section></div></div>`;
 if(a.year===fellasLeague.season&&a.games===fellasLeague.regularSeasonWeeks)void postseason(host.querySelector('#profile-playoffs'),standings);
 const recent=(await games()).filter(g=>g.year===a.year).slice(0,5).reverse();
 host.querySelector('#recent').innerHTML='<h3>Recent games</h3><div class="form">'+recent.map(g=>`<a href="${gameHash(g)}" aria-label="Week ${g.week}, ${g.result} vs ${esc(g.opp)}"><span class="${g.result}">${g.result}<small>W${g.week}</small></span></a>`).join('')+'</div>'+log(recent.slice(-1));
}
function finishLabel(year,placements){
 const rank=placements?.seasons.find(s=>s.year===year)?.finishes.find(f=>f.manager===name)?.rank;
 if(rank===1 || titles.includes(year))return 'Champion';
 if(rank)return rank+({2:'nd',3:'rd'}[rank]||'th')+' place';
 return year===latest.year && !guide[year].champion?'Finish pending':'Finish unavailable';
}
function medianPanel(season,ledger){
 try{
  const {rows,thresholds}=compareSeason(season,ledger.games);
  const score=r=>record({w:r.combinedW,l:r.combinedL,t:r.combinedT});
  const mine=rows.find(r=>r.name===name);
  const rank=r=>rows.findIndex(x=>2*x.combinedW+x.combinedT===2*r.combinedW+r.combinedT&&x.pf===r.pf)+1;
  const table=rows.map(r=>{
   const label='#'+rank(r)+' '+esc(r.name);
   const person=teams.includes(r.name)&&r.name!==name?'<a href="'+route(r.name,'Seasons')+'">'+label+'</a>':label;
   return row(person+'<small>Actual '+record(r)+' · Median '+record({w:r.medianW,l:r.medianL,t:r.medianT})+'</small>',score(r));
  }).join('');
  return fold('What if we played the median?',score(mine),
    '<p>Through Week '+thresholds.length+' · One extra game each week against the league median. Combined records use points for to break ties. Official results stay unchanged.</p>'+
    table+fold('Weekly medians','',thresholds.map((v,i)=>row('Week '+(i+1),v.toFixed(3).replace(/0$/,''))).join(''))+
    link('../analytics/schedule-matrix.html','Compare schedules'));
 }catch{return '<p>Median comparison unavailable for this season.</p>'}
}
function jumpMenu(label,values){
 return '<label class="fr-jump">'+label+'<select><option value="">Choose…</option>'+
  values.map((value,i)=>'<option value="'+i+'">'+esc(value)+'</option>').join('')+'</select></label>';
}
function bindJump(host){
 const select=host.querySelector('.fr-jump select');
 select.onchange=()=>{
  if(!select.value)return;
  const item=host.querySelectorAll(':scope > details')[Number(select.value)];
  if(!item)return;
  item.open=true;
  const summary=item.querySelector('summary');
  summary.focus({preventScroll:true});
  summary.scrollIntoView({block:'start'});
  select.value='';
 };
}
function showStarters(target,game){
 if(game.year<2020)return;
 const panel=document.createElement('details');
 panel.className='fr-starters';
 panel.innerHTML='<summary>Starting lineups</summary><div role="status">Loading starts…</div>';
 target.append(panel);
 panel.open=true;
 target.querySelector(".fr-result").addEventListener("click",event=>{event.preventDefault();panel.open=!panel.open});
 panel.addEventListener('toggle',async()=>{
  if(!panel.open||panel.dataset.loaded)return;
  panel.dataset.loaded='true';
  const body=panel.querySelector('div');
  try{
   const [index,career]=await Promise.all([data('playerStartIndex'),data('playerCareerPreview')]);
   const names=new Map(career.players.map(p=>[p.playerId,p.name]));
   const sides=[[name,game.opp,game.us],[game.opp,name,game.them]];
   const html=sides.map(([owner,opponent,total])=>{
    const starts=[];
    for(const [id,rows] of index){
     const start=rows.find(r=>r.year===game.year&&r.week===game.week&&r.manager===owner&&r.opponent===opponent);
     if(start)starts.push({id,points:start.points});
    }
    if(!starts.length||starts.reduce((v,r)=>v+Math.round(r.points*100),0)!==Math.round(total*100))throw Error('Unreconciled lineup');
    return '<section><h3>'+esc(owner)+' · '+n(total)+'</h3>'+starts.sort((a,b)=>b.points-a.points).map(r=>'<a class="row" href="'+player(encodeURIComponent(r.id))+'"><span>'+esc(names.get(r.id))+'</span><b>'+n(r.points)+' ›</b></a>').join('')+'</section>';
   });
   body.innerHTML=html.join('');
  }catch{body.textContent='Verified starting lineups unavailable for this game.'}
 });
}
async function seasons(host){
 const [all,placements,ledger]=await Promise.all([games(),data('finalPlacements').catch(()=>null),data('matchups')]);
 const peak=Math.max(...years.map(y=>y.pf/y.games));
 host.innerHTML='<h2>Season history</h2><small>Final finishes · Regular-season records</small><div class="fr-controls">'+jumpMenu('Season',years.map(y=>y.year))+
 '<label>Compare by<select id="metric"><option>Pts/game</option><option>Win pct.</option></select></label></div>'+
 years.map(y=>{
 const league=guide[y.year].standings;
 const avg=league.reduce((s,x)=>s+x.pf,0)/league.reduce((s,x)=>s+x.games,0);
 const score=y.pf/y.games;
 const finish=finishLabel(y.year,placements);
 return fold('<span class="fr-year'+(finish==='Champion'?' fr-champion':'')+'">'+y.year+' · '+finish+'</span><small>'+n(score)+' pts/game</small><span class="bar"><i style="width:'+score/peak*100+'%"></i></span>',record(y),
 meter('Scoring',n(score),score/Math.max(score,avg))+meter('League',n(avg),avg/Math.max(score,avg))+medianPanel(guide[y.year],ledger)+decisions(y.year)+log(all.filter(g=>g.year===y.year),true));
 }).join('')+'<section class="fr-panel"><h2>Playoff lineups</h2><small>2020–25 winners’ bracket</small><div id="playoffs" class="block"></div></section>';
 bindJump(host);
 host.querySelector('#metric').onchange=e=>{
  const wins=e.target.selectedIndex===1;
  host.querySelectorAll(':scope > details').forEach((el,i)=>{
   const y=years[i],score=y.pf/y.games;
   el.querySelector('small').textContent=wins?pct(y)+' win pct.':n(score)+' pts/game';
   el.querySelector('.bar i').style.width=(wins?(y.w+y.t/2)/y.games:score/peak)*100+'%';
  });
 };
 const seasonMatch=/^#seasons\/(\d{4})$/.exec(location.hash);
 if(host.isConnected&&seasonMatch){
  const index=years.findIndex(y=>String(y.year)===seasonMatch[1]);
  const panel=host.querySelectorAll(':scope > details')[index];
  if(panel){
   panel.open=true;
   const summary=panel.querySelector('summary');
   summary.focus({preventScroll:true});
   summary.scrollIntoView({block:'center'});
  }else host.querySelector('h2').insertAdjacentHTML('afterend','<p>Season unavailable for this manager.</p>');
 }else if(host.isConnected&&location.hash.startsWith('#seasons/')){
  const game=selectedGame(location.hash,all);
  const target=game&&host.querySelector('[data-game="'+gameHash(game)+'"]');
  if(target){
   target.closest('details').open=true;
   target.classList.add('selected-game');
   showStarters(target,game);
   target.insertAdjacentHTML('beforeend',link('?manager='+encodeURIComponent(name),'View '+name+' profile')+
    (teams.includes(game.opp)?link('?manager='+encodeURIComponent(game.opp)+gameHash(game),'View '+game.opp+' in this game'):'') );
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'center'});
  }else host.querySelector('h2').insertAdjacentHTML('afterend','<p>Game unavailable for this manager. Choose a season below.</p>');
 }
 const slot=host.querySelector('#playoffs');
 try{await (await import('./player-archive.mjs')).franchisePlayoffs(slot,name)}
 catch{slot.textContent='Playoff lineups unavailable.'}
}
async function records(host){
 host.innerHTML='<section class="fr-panel fr-bests"><h2>Personal bests</h2><small>Regular season</small>'+
 [['Highest score',m.bestWeek],['Biggest win',m.biggestWin],['Closest win',m.closestWin],['Closest loss',m.closestLoss]].map(([label,g],i)=>g?'<a class="row game-link" href="'+gameHash(g)+'"><span>'+label+'<small>'+g.year+' · W'+g.week+' vs '+esc(g.opponent)+'</small></span><b>'+n(i?Math.abs(g.margin):g.points)+' pts ›</b></a>':'').join('')+'</section><section class="fr-panel">'+milestones()+'</section>'+
 '<section class="fr-panel"><h2>League records</h2><div id="owned"></div>'+link('record-books.html?manager='+name+'&from=profile#owned-records','Open personal record book')+'</section>';
 const {loadUnifiedOwnership}=await import('./unified-ownership-source.mjs');
 const league=await loadUnifiedOwnership();
 const owner=league.rows.find(r=>r.manager===name);
 const slot=host.querySelector('#owned');
 if(!slot||!owner)return;
 slot.innerHTML=row('Records held',owner.total+' of '+league.categoryCount)+row('Exclusive',owner.sole)+row('Shared',owner.shared)+
  owner.records.slice(0,3).map(r=>link('../analytics/record-holders.html?record='+encodeURIComponent(r.id)+'#selected-official-record',r.title)).join('')+
  link('../analytics/records.html?holder='+encodeURIComponent(name)+'#league-index','Browse all '+owner.total+' records');
}
async function rivals(host){
 const all=await games();
 const opponents=m.headToHead.slice().sort((a,b)=>b.games-a.games);
 host.innerHTML='<h2>Head to head</h2><small>Regular season · Most meetings first</small><div class="fr-controls">'+jumpMenu('Opponent',opponents.map(r=>r.opponent))+'</div>'+opponents.map(r=>{
 const meetings=all.filter(g=>g.opp===r.opponent);
 const mean=key=>n(meetings.reduce((a,g)=>a+g[key],0)/meetings.length);
 return fold('<span class="fr-opponent">'+esc(r.opponent)+'</span><small>'+r.games+' games · '+pct(r)+' win pct.</small>','<span class="fr-record '+(r.w>r.l?'fr-ahead':r.w<r.l?'fr-behind':'')+'">'+record(r)+'</span>',
 (meetings.length?row('Avg. points for / against',mean('us')+' / '+mean('them')):'')+
 (teams.includes(r.opponent)?link('../analytics/rivalry-war-room.html?a='+encodeURIComponent(name)+'&b='+encodeURIComponent(r.opponent),'Compare with '+r.opponent)+link(route(r.opponent,'Rivals'),'View '+r.opponent+'’s rivals'):'')+log(meetings));
 }).join('');
 bindJump(host);
}
function draftGrades(grades,year){
 const season=grades?.seasons.find(s=>s.year===year);
 const report=season?.reports.find(r=>r.manager===name);
 if(!report)return '';
 const moves=rankedSeasonDecisions(season,grades.reference,grades.tradeMatrix).get(name);
 const picks=moves.filter(e=>e.pick).sort((a,b)=>a.pick-b.pick);
 const trades=moves.filter(e=>e.source==='trade').sort(compareTradeMatrixDecisions);
 return (picks.length?'<section class="gm-section gm-picks-section"><div class="gm-section-heading"><h3>Draft &amp; keepers</h3><small>'+picks.length+' decisions</small></div>'+
 '<details class="gm-method"><summary>How decision points work</summary><p>'+DECISION_SCALE_NOTE+' Player ranks use Fellas starter points through the last week owned. Trades are scored separately.</p></details><div class="gm-pick-list">'+
 picks.map(e=>'<div class="gm-pick">'+row('<a class="gm-pick-player" href="'+player(e.id)+'">'+esc(e.name)+'</a><small>R'+e.round+
  (e.source==='keeper'?' · Keeper':'')+' · '+standing(e)+(e.sale?' · Traded':'')+'</small><small>'+
  e.starts.length+' starts here · '+n(e.points)+' pts</small><small class="gm-pick-rank">'+decisionStanding(e)+'</small>', '<span class="gm-decision-number '+(e.impact>0?'positive':e.impact<0?'negative':'')+'">'+decisionPoints(e.impact)+'</span><small>Decision pts</small><small>Overall '+gmPoints(e.impact)+'</small>')+why(e)+'</div>').join('')+
 '</div></section>':'')+
 (trades.length?'<section class="gm-section gm-trades-section"><div class="gm-section-heading"><h3>Trade decisions</h3><small>'+trades.length+' deals</small></div><p class="gm-section-note">Sorted by Trade Matrix grade</p><div class="gm-trade-list">'+trades.map(tradeDecisionMarkup).join('')+'</div></section>':'');
}
function research(content){
 return '<details class="gm-research"><summary>Lineup points · supporting research</summary>'+
 '<p>These figures compare starter points with full-season benchmarks. Draft totals include points scored for other managers after a trade. This comparison has no effect on GM Report grades.</p>'+content+'</details>';
}
function profileGrades(preview,year){
 const season=preview?.seasons.find(s=>s.year===year);
 const report=season?.reports.find(r=>r.manager===name);
 if(!report) return '';
 const categories=[['draft','Draft'],['keeper','Keepers'],['trade','Trades'],['pickup','Pickups']];
 const rankFor=key=>report[key]?1+season.reports.filter(r=>r[key]?.score>report[key].score).length:null;
 const rank=rankFor('overall');
 const rankHref=key=>'../analytics/gm-report.html#'+new URLSearchParams({view:'board',rank:key,year,gm:name}).toString().replaceAll('&','&amp;');
 return '<section class="gm-scorecard" aria-label="Season grades">'+
  '<div class="gm-head"><div><small>'+year+' · GM Report</small><strong><a href="'+rankHref('overall')+'" aria-label="Overall owner leaderboard">Overall · #'+rank+' ›</a></strong></div>'+
  '<b>'+report.overall.letter+' <small>'+report.overall.score.toFixed(2)+'</small></b></div>'+
  '<small>Select a grade to see the league’s owner leaderboard.</small>'+
  '<div class="gm-categories">'+categories.filter(([key])=>key!=='keeper'||report.keeper).map(([key,label])=>{
   const grade=report[key];
   return '<a href="'+rankHref(key)+'" aria-label="'+label+' owner leaderboard"><small>'+label+'</small><b>'+(grade?grade.letter:'—')+'</b><small>'+
    (grade?grade.score.toFixed(2)+' · #'+rankFor(key):'No trades')+'</small></a>';
  }).join('')+'</div></section>';
}
function gmPanel(seasons,players,selected,grades){
 const mine=seasons.filter(s=>s.league.some(r=>r.owner===name));
 const season=mine.find(s=>String(s.year)===selected);
 const options=mine.map(s=>'<option value="'+s.year+'" '+(season===s?'selected':'')+'>'+s.year+'</option>').join('');
 const previewYear=season?.year??2026;
 const preview=grades?.seasons.some(s=>s.year===previewYear&&s.reports.some(r=>r.manager===name))?
  link('../analytics/gm-report.html#gm='+encodeURIComponent(name)+'&year='+previewYear,
   'GM Report · '+previewYear+' grades and decisions'):'';
 const heading='<div class="name"><h2>GM performance</h2><select id="gm-period" aria-label="GM season">'+options+'<option value="career" '+(!season?'selected':'')+'>Career</option></select></div>';
 const score=grades&&careerBoard(grades.seasons).find(r=>r.manager===name);
 const selector=heading+(score?'<h3>Career grade · '+score.score.toFixed(2)+' · #'+score.rank+
  '</h3><small>Average GM Report score across '+score.history.length+' seasons</small>'+
  link('../analytics/gm-report.html#view=career','Compare career grades')+
  [...score.history].reverse().map(h=>link('?manager='+encodeURIComponent(name)+'&gmYear='+h.year+'#gm',
   h.year+' · '+h.overall.letter+' · '+h.overall.score.toFixed(2))).join(''):'');
 if(season){
  const summary=profileGrades(grades,season.year);
  const decisions=draftGrades(grades,season.year);
  const jumps=[['.gm-pick','Pick decisions'],['.gm-trade-decision','Trade decisions'],['.gm-research','Lineup evidence'],['#draft-receipts','Draft history']]
   .filter(([target])=>target==='#draft-receipts'||(target==='.gm-research'?!season.researchMissing:decisions.includes('class="'+target.slice(1)+'"')))
   .map(([target,label])=>'<button type="button" data-jump="'+target+'">'+label+' <span aria-hidden="true">↓</span></button>').join('');
  return heading+summary+'<div class="gm-section-jumps" aria-label="Jump to GM section">'+jumps+'</div>'+preview+decisions+
   (season.researchMissing?'':'<section class="gm-section gm-research-section">'+research(gmCard(season.league,players,season.year,season.weeks))+'</section>');
 }
 const signed=x=>(x>0?'+':'')+n(x);
 if(mine.some(s=>s.researchMissing))return selector;
 const categories=['Overall','Draft','Keepers','Trades','Pickups'];
 const boards=categories.map(source=>gmCareers(seasons,source));
 const career=boards[0].find(r=>r.owner===name);
 const rows=mine.map(s=>({year:s.year,...s.league.find(r=>r.owner===name)}));
 const best=[...rows].sort((a,b)=>b.delta-a.delta)[0];
 const years=rows.map(r=>link('?manager='+encodeURIComponent(name)+'&gmYear='+r.year+'#gm',r.year+' · '+r.grade+' · #'+r.rank+' · '+signed(r.delta)+' pts')).join('');
 const comparisons=boards.map((board,i)=>{
  const me=board.find(r=>r.owner===name);
  const ranking=board.map(r=>row(gmOwner(r,'career')+'<small>'+r.years+' seasons</small>',signed(r.rate))).join('');
  return fold(categories[i]+(me?' <em>#'+me.rank+'</em>':''),me?signed(me.rate):'—',ranking);
 }).join('');
 return '<section id="gm-performance">'+selector+research('<small>Sleeper era · '+rows.at(-1).year+'–'+rows[0].year+' · Regular season</small>'+
 stats([['Lineup grade',career.grade],['Career rank','#'+career.rank],['Surplus / game',signed(career.rate)]])+
 '<p><strong>'+rows.length+' seasons</strong> · Best season by total surplus · '+best.year+' ('+signed(best.delta)+')</p>'+
 '<h3>Career rankings</h3><small>Lineup grades compare surplus per team game across managers using the season bands. A starts at +1 standard deviation, B at +0.35, C at −0.35 and D at −1. Short careers can swing more. Open any row to compare managers.</small>'+comparisons+
 '<p class="sub">Each category uses all regular-season games during a manager’s eligible seasons, including weeks without starts. Keeper comparisons begin in 2025. Managers with no decisions in a category are unranked. Equal rates to two decimals share a rank.</p>'+
 '<p><a href="../analytics/draft-value-2.html">Draft Value 2.0 research →</a> · Separate from this GM grade</p><h3>Season results</h3><small>Grade · League rank · Total points vs peers</small>'+years)+'</section>';
}
function gmOwner(r,period){
 const label='#'+r.rank+' · '+esc(r.owner);
 return teams.includes(r.owner)?'<a href="?manager='+encodeURIComponent(r.owner)+'&amp;gmYear='+period+'#gm">'+label+'</a>':label;
}
function gmCard(league,players,year,weeks){
 const item=league.find(r=>r.owner===name);
 const signed=v=>(v>0?'+':'')+n(v);
 const names=new Map(players.map(p=>[String(p.playerId),p.name]));
 function detail(group){
  const badge=group.rank?' <em class="category-rank">#'+group.rank+(group.tied?' (tie)':'')+'</em>':'';
  if(group.source==='Unassigned')return fold('Unassigned','Excluded',group.rows.map(r=>row(esc(names.get(r.id)||r.name),n(r.points/100)+' pts')).join(''));
  const breakdown=[...group.items].sort((a,b)=>b.delta-a.delta).map(p=>{
   const target=p.trade?'../analytics/trade-museum.html?manager='+encodeURIComponent(name)+'&trade='+encodeURIComponent(p.trade):p.id&&names.has(p.id)?player(p.id):null;
   const title=esc(p.name||names.get(p.id)||'Unknown');
   const label=target?'<a href="'+esc(target)+'">'+title+' ›</a>':title;
   const prefix=p.round?'R'+p.round+' · '+esc(p.position):'W'+p.week;
   const context=p.trade?n(p.earned/100)+' in · '+n(p.cost)+' out':p.used+' starts · '+n(p.earned/100)+' vs '+n(p.cost);
   const protectedPick=p.round&&p.maxLoss===0&&!p.unresolved;
   const cap=protectedPick?'Protected late pick · No loss':p.round?'Lineup loss limit '+n(p.maxLoss):'';
   const trace=p.trade?'<small>Received '+esc((p.incoming||[]).join(' + '))+' · Sent '+esc((p.outgoing||[]).join(' + '))+'</small><small>'+n((p.direct||0)/100)+' here · '+n((p.earned-(p.direct||0))/100)+' after resale</small>':p.round?'<small>'+n((p.direct||0)/100)+' here · '+n((p.earned-(p.direct||0))/100)+' after trade · '+cap+'</small>':'';
   return row(label+trace+'<small>'+prefix+' · '+(p.unresolved?'Incomplete evidence':protectedPick&&!p.used?'0 starts':context)+'</small>',p.unresolved?'—':signed(p.delta));
  }).join('');
  return fold(group.source+badge+'<small>'+group.items.length+' moves · '+n(group.points/100)+' team pts</small>',group.items.length?signed(group.delta):'—',breakdown||'<small>No moves recorded.</small>');
 }
 const unknown=item.groups.find(g=>g.source==='Unassigned');
 const board=league.map(r=>row(gmOwner(r,year),signed(r.delta)+' · '+r.grade)).join('');
 return '<section id="gm-performance"><small>'+year+' regular season · Weeks 1–'+weeks+' · Lineup research</small>'+
 stats([['Lineup grade',item.grade],['League rank','#'+item.rank],['Surplus',signed(item.delta)]])+
 '<p><strong>Draft + keepers · '+item.draftGrade+' · #'+item.draftRank+' · '+signed(item.draftNet)+'</strong><small>Subtotal only. Add trade and pickup surplus once for the lineup total.</small></p>'+
 '<p>'+n(item.total)+' starter points. Open a category to see what each move returned against its cost.</p>'+
 item.groups.filter(g=>g.count||(g.source!=='Unassigned'&&(g.source!=='Keepers'||year>=2025))).map(detail).join('')+
 (unknown.count?'<p class="sub">Unassigned points count toward the team total. The archive lacks a clear acquisition or a complete lineup for these slots.</p>':'')+
 fold('Compare all managers','Surplus',board)+
 fold('How the grade works','', 
 '<p>Round 15 picks cannot lose points. For rounds 11–14 the most you can lose is 8, 5, 3 or 1 point respectively. Unused, untraded picks in rounds 13–15 cost nothing. Keepers and earlier picks retain their full round cost. Positive returns still need to beat the original benchmark. We use other 2020–2025 nonkeeper classes scaled to this season’s length. Each position average blends in ten picks at the round mean. Adjacent rounds are pooled if later picks would cost more.</p>'+
 '<p>Pick value includes starts after a trade until a new pickup. Trades subtract the production sent away and add the return once per package. The same credit and debit cancel across successive deals. Future picks and traded FAAB are excluded. Trade Museum grades use a separate model.</p>'+
 '<p>Pickups pay the average return per remaining week at their position times weeks left, including the acquisition week. Paid and free moves are separated when at least ten comparable moves exist. Waiver dollars do not convert directly into points.</p>'+
 '<p>Draft attribution in 2020–2024 uses the archived board matched by player name, position and season. From 2025 we use original draft IDs. A verified start for a departing manager in trade week keeps its earlier source.</p><p>Each lineup slot counts once. We use the latest recorded move for that manager through game week. A pickup after a trade earns pickup credit. A player sent away keeps the points already scored here. </p>'+
 '<p>Each category ranks total surplus. Team points show starts here only. Missing lineup balances and unresolved picks are excluded from surplus. A higher total reflects more production than the cost of your moves.</p>'+
 '<p>Category ranks use points vs peers rounded to hundredths. Ties share a rank. Unassigned points and categories without moves are unranked. We add the differences before rounding. A starts one standard deviation above the league mean, B at 0.35 above, C at 0.35 below and D at one below. Lower results earn F.</p>'+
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

  grades=await Promise.all([data('gmGradesPreview'),data('gmEvidenceV1')])
   .then(([g,m])=>({...g,reference:m.reference,tradeMatrix:tradeMatrixIndex(trades)})).catch(()=>null);
  let history;
  try{history=gmHistory(inputs,await data('draftProduction'),careerPlayers.players)}
  catch(error){
   if(!grades)throw error;
   console.warn('Lineup research unavailable',error);
   history=[...grades.seasons].reverse().map(s=>({year:s.year,researchMissing:true,league:s.reports.map(r=>({owner:r.manager}))}));
  }
  const requested=new URL(location.href).searchParams.get('gmYear');
  const selected=requested==='career'||history.some(s=>String(s.year)===requested&&s.league.some(r=>r.owner===name))?requested:'2026';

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
 const playerIds=new Set(careerPlayers.players.map(p=>String(p.playerId)));
 const sides=trades.rows.filter(t=>t.manager===name).sort((a,b)=>b.year-a.year||b.transactionWeek-a.transactionWeek);
 host.classList.add('gm-page');
 host.innerHTML='<div id="gm-history">'+performance+'</div>'+
 '<section class="gm-section gm-lineup-section"><div class="gm-section-heading"><h2>Lineup efficiency</h2></div><div id="gm-lineup-coverage"></div></section>'+
 '<section class="gm-section gm-leaders-section"><div class="gm-section-heading"><h2>Franchise leaders</h2></div><small>Regular-season starter points · Sleeper era</small>'+
 legends.slice(0,5).map(s=>row('<a href="'+player(s.p.playerId)+'">'+esc(s.p.name)+'</a><small>'+s.starts+' starts</small>',n(s.points))).join('')+
 link('../labs/player-directory-preview.html?manager='+name,'All franchise players')+'</section>'+
 '<section class="gm-section gm-draft-archive"><div class="gm-section-heading"><h2 id="draft-receipts">Draft history</h2></div><small>Original draft receipts by season</small>'+
 [...draft.seasons].sort((a,b)=>b-a).map(y=>{
 const picks=draft.rows.filter(x=>x.year===y&&x.manager===name).sort((a,b)=>a.overall-b.overall);
 return picks.length?fold(y,picks.length+' picks',picks.map(x=>{
  const label=esc(x.receipt.playerName||x.receipt.player||'Name unavailable');
  const title=x.playerId&&playerIds.has(String(x.playerId))?'<a class="draft-player" href="'+player(x.playerId)+'">'+label+' ›</a>':label;
  const pick=row('R'+x.round+' · #'+x.overall,title+(x.keeper?' · Kept':''));
  const sent=receipts.filter(t=>t.year===y&&x.playerId&&t.sides.some(s=>s.manager===name&&s.outgoing?.some(a=>String(a.id)===String(x.playerId))));
  return pick+sent.map(t=>link('../analytics/trade-museum.html?manager='+encodeURIComponent(name)+'&trade='+encodeURIComponent(t.id),'Week '+t.week+' · Trade with '+t.sides.filter(s=>s.manager!==name).map(s=>s.manager).join(', '))).join('');
 }).join('')):'';
 }).join('')+link('../analytics/drafts.html?manager='+encodeURIComponent(name),'Complete draft archive')+'</section>'+
 '<section class="gm-section gm-trade-archive"><div class="gm-section-heading"><h2>Trade archive</h2><small>'+sides.length+' deals</small></div><small>Trade receipts and grades by season</small>'+
 [...new Set(sides.map(s=>s.year))].map((year,i)=>{
  const group=sides.filter(s=>s.year===year);
  return '<details'+(i?'':' open')+'><summary><span>'+year+'</span><span>'+group.length+(group.length===1?' deal':' deals')+'</span></summary>'+group.map(exchange).join('')+'</details>';
 }).join('')+
 link('../analytics/trade-museum.html?manager='+name,'Trade Museum')+'</section><section class="gm-section gm-related">'+link('../analytics/keeper-tracker.html?manager='+name,'Keeper rounds')+
 link('../analytics/manager-report-cards.html?manager='+name,'Manager report card')+'</section>';
 const lineupHost=host.querySelector('#gm-lineup-coverage');
 data('lineupHistory').then(doc=>{
  const r=doc.managers.find(x=>x.manager===name);
  if(r&&Number.isFinite(r.averageHindsightAccuracy))lineupHost.innerHTML='<div class="gm-efficiency"><div><strong>'+n(r.averageHindsightAccuracy)+'%</strong><small>Hindsight efficiency · 2020–25</small></div><progress value="'+r.averageHindsightAccuracy+'" max="100" aria-label="Hindsight efficiency"></progress></div><small>'+r.comparableWeeks+' of '+r.observedWeeks+' weeks comparable. Pregame availability is incomplete. Excluded from GM grades.</small>';
 }).catch(()=>{}).finally(()=>{lineupHost.innerHTML+=link('../analytics/manager-lineup-research.html?season=career&manager='+encodeURIComponent(name),'Start/Sit history')});
 if(seasons){
  const panel=host.querySelector('#gm-history');
  panel.addEventListener('click',e=>{
   const jump=e.target.closest('button[data-jump]');
   if(!jump)return;
   let target=host.querySelector(jump.dataset.jump);
   if(!target)return;
   if(target.id==='draft-receipts'){
    const year=panel.querySelector('#gm-period').value;
    const group=[...host.querySelectorAll('.gm-draft-archive > details')].find(d=>d.querySelector('summary span')?.textContent===year&&d.querySelector('.row'));
    if(group)target=group;
   }
   if(target.tagName==='DETAILS'){target.open=true;target=target.querySelector('summary')}
   target.tabIndex=-1;
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'center'});
  });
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
 const reading=location.hash==='#story';
 $('#share').textContent=reading?'Share story':'Share profile';
 const tab=tabs.find(t=>'#'+t.toLowerCase()===location.hash.split('/')[0])??tabs[0];
 document.body.classList.toggle('manager-gm-active',tab==='GM');
 document.title=name+' · '+tab+' | The Fellas';
 $('nav[aria-label="Profile chapters"]').innerHTML=tabs.map(t=>`<a href="#${t.toLowerCase()}" ${t===tab?'aria-current="page"':''}>${t}</a>`).join('');
 const host=document.createElement('div');
 if(!reading&&tab!=='GM')host.className='fr-chapter fr-'+tab.toLowerCase();
 host.textContent='Loading…';article.replaceChildren(host);
 (reading?story:[overview,seasons,records,rivals,gm][tabs.indexOf(tab)])(host).then(()=>restoreSource(host)).catch(e=>{
  console.error(e);
  if(host.textContent==='Loading…')host.replaceChildren();
  if(reading)host.innerHTML=link(archive+'#legacy-resume','Open the career story in the archive');
  const retry=document.createElement('button');retry.textContent='Retry loading '+(reading?'story':tab);retry.onclick=render;host.append(retry);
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
 $('#identity select').onchange=e=>location.assign(route(e.target.value,location.hash==='#story'?'Story':tabs.find(t=>'#'+t.toLowerCase()===location.hash.split('/')[0])||'Overview'));
 $('#share').onclick=async e=>{
  const button=e.currentTarget;
  try{if(navigator.share)await navigator.share({title:document.title,url:location.href});
   else{await navigator.clipboard.writeText(location.href);button.textContent='Link copied';setTimeout(()=>button.textContent=location.hash==='#story'?'Share story':'Share profile',2000)}}
  catch(err){if(err.name!=='AbortError')prompt('Copy profile link',location.href)}
 };
 window.addEventListener('hashchange',render);render();
}
start().catch(e=>{console.error(e);$('#identity').innerHTML='Profile unavailable. '+link(archive,'Open franchise archive')});
