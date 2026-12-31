import {loadLeagueData} from './league-data.mjs';
import {buildOffseasonPlanner} from './offseason-planner.mjs';
import {fellasLeague,normalizeManager} from './league-config.mjs';

const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
function link(text,url){const a=node('a',text);a.href=url;return a}
function manager(name){
 const m=normalizeManager(name);
 return fellasLeague.managers.includes(m)?link(m,'../managers/profile.html?manager='+encodeURIComponent(m)):node('span',m);
}
function grid(head,rows){
 const table=node('table',null,'player-production-table'),tr=table.createTHead().insertRow();
 for(const name of head){const th=node('th',name);th.scope='col';tr.append(th)}
 const body=table.createTBody();
 for(const values of rows){const row=body.insertRow();for(const value of values)row.insertCell().append(value)}
 return table;
}
function select(label,options){
 const field=node('label',label),input=node('select');field.append(input);
 for(const [key,title] of options)input.add(new Option(title,key));
 return {field,input};
}
function gameLink(r,label){
 const owner=normalizeManager(r.manager),other=normalizeManager(r.opponent);
 const active=[owner,other].find(m=>fellasLeague.managers.includes(m));
 if(!active)return node('span',label);
 const a=link(label,'../managers/profile.html?manager='+encodeURIComponent(active)+'#seasons/'+r.year+'/'+r.week);
 a.className='pp-match';a.setAttribute('aria-label',r.year+' Week '+r.week+' · '+owner+' vs '+other+' · View matchup');
 return a;
}
function log(section,rows){
 const choices=(key,title)=>[['',title],...[...new Set(rows.map(r=>r[key]))].sort((a,b)=>key==='year'?b-a:a.localeCompare(b)).map(v=>[v,v])];
 const year=select('Season',choices('year','All seasons')),owner=select('Manager',choices('manager','All managers'));
 const order=select('Order',[['new','Latest'],['high','Highest'],['low','Lowest']]);
 const filters=node('div',null,'pp-filters'),summary=node('p',null,'pp-summary'),out=node('div'),more=node('button','Show more starts','player-more');
 summary.role='status';filters.append(year.field,owner.field,order.field);
 section.append(filters,summary,out,more);
 let limit=8;
 function draw(){
  const found=rows.filter(r=>(!year.input.value||String(r.year)===year.input.value)&&(!owner.input.value||r.manager===owner.input.value));
  found.sort((a,b)=>(order.input.value==='high'?b.points-a.points:order.input.value==='low'?a.points-b.points:0)||b.year-a.year||b.week-a.week);
  const sum=found.reduce((s,r)=>s+Math.round(r.points*100),0)/100;
  summary.textContent=found.length?found.length+' '+(found.length===1?'start':'starts')+' · '+fmt(sum)+' pts · '+fmt(sum/found.length)+' per start':'No starts for these filters.';
  out.replaceChildren();more.hidden=found.length<=limit;
  if(found.length)out.append(grid(['Week','Manager','Against','Pts'],found.slice(0,limit).map(r=>[gameLink(r,r.year+' W'+r.week),manager(r.manager),manager(r.opponent),fmt(r.points)])));
 }
 filters.onchange=()=>{limit=8;draw()};more.onclick=()=>{limit+=12;draw()};draw();
 return value=>{
  year.input.value=String(value);owner.input.value='';order.input.value='new';
  limit=8;draw();jump(section);
 };
}
export function eventsFor(id,drafts,adds,trades){
 const events=[];
 for(const d of drafts.rows)if(d.provider==='sleeper'&&String(d.playerId)===id)
  events.push({decision:'draft/'+id,year:d.year,date:String(d.year),kind:d.keeper?'Kept':'Drafted',label:'Round '+d.round+' · Pick '+d.overall,owner:d.manager});
 for(const a of adds.rows)if(a.receipt.players?.some(p=>String(p.id)===id))
  events.push({decision:a.receipt.id+'/'+id,year:a.year,date:a.receipt.date,kind:a.receipt.type==='waiver'?'Waivers':'Added',label:'Week '+a.receipt.week+(a.bid!=null?' · $'+a.bid:''),owner:a.manager});
 for(const t of trades)for(const side of t.sides)if(side.source_status==='VERIFIED_SOURCE'&&side.incoming?.some(p=>String(p.id)===id)){
  const from=t.sides.filter(s=>s.outgoing?.some(p=>String(p.id)===id));
  events.push({date:t.date,kind:'Traded',label:from.length===1?'From '+from[0].manager:'Trade receipt',owner:side.manager,trade:t.id});
 }
 return events.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
async function historyPanel(section,id){
 const [drafts,adds,trades]=await Promise.all(['playerDraftHistory','acquisitionReceipts','trades'].map(loadLeagueData));
 const events=eventsFor(id,drafts,adds,trades);
 const eligible=new Set();
 const actions=new Map();
 function showDecision(e,action){
  if(e.decision&&eligible.has([e.year,e.owner,e.decision].join('|')))action.append(link('GM decision ›','../analytics/gm-report.html#'+new URLSearchParams({gm:e.owner,year:e.year,decision:e.decision})));
 }
 section.append(node('p','Sleeper drafts and keepers from '+drafts.rows.filter(d=>d.provider==='sleeper').map(d=>d.year).filter((y,i,a)=>a.indexOf(y)===i).join(', ')+'. Recorded pickups and trades may leave gaps between owners.','player-context'));
 const list=node('ol',null,'pp-history');section.append(list);
 const paint=kind=>{
  actions.clear();list.replaceChildren();
  for(const e of events.filter(e=>!kind||e.kind===kind)){
   const row=node('li'),action=node('div'),title=node('div',null,'pp-event');title.append(node('strong',e.kind),manager(e.owner));action.append(title);row.dataset.kind=e.kind;
   action.append(e.trade?link(e.label+' · Trade details & grades ›','../analytics/trade-museum.html?manager='+encodeURIComponent(e.owner)+'&trade='+encodeURIComponent(e.trade)):node('small',e.label));
   actions.set(e,action);showDecision(e,action);
   row.append(node('time',e.date),action);list.append(row);
  }
  if(!list.children.length)list.append(node('li','No matching receipts.'));
 };
 if(events.length>5){const filter=select('Activity',[['','All activity'],...[...new Set(events.map(e=>e.kind))].map(x=>[x,x])]);filter.input.onchange=()=>paint(filter.input.value);list.before(filter.field)}
 paint('');
 if(!events.some(e=>e.decision))return;
 // Only fetch the full league grading inputs when someone reads roster history.
 const observer=new IntersectionObserver(async entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  observer.disconnect();
  const gm=await loadLeagueData('gmGradesPreview').catch(()=>null);
  if(!gm||!section.isConnected)return;
  for(const s of gm.seasons)for(const r of s.receipts)if(String(r.id)===id&&r.source!=='trade')eligible.add([s.year,r.manager,r.tx+'/'+id].join('|'));
  actions.forEach((action,e)=>showDecision(e,action));
 });
 observer.observe(list);
}
function jump(target){
 target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
}

// The bar measures Fellas points. The adjacent rank uses the full NFL player pool.
function seasonExplorer(section,p,showYear){
 const bars=section.querySelector('.player-season-bars');
 const seasons=[...p.seasons].sort((a,b)=>b.year-a.year);
 const peak=Math.max(1,...seasons.map(r=>Math.abs(r.points)));
 const ranks=new Map(p.seasonRankings.map(r=>[r.year,r]));
 section.querySelector('.player-context').textContent='Select a year for its starts. Bars show Fellas starter points. NFL ranks use Sleeper half-PPR.';
 const metric=select('Chart metric',[['points','Total points'],['average','Points per start']]);
 bars.before(metric.field);
 if(seasons.length>1){
  const compare=node('details',null,'pp-compare'),inputs=node('div',null,'pp-pair'),out=node('div');
  const fields=['First season','Second season'].map((label,i)=>{
   const field=select(label,seasons.map(r=>[r.year,r.year]));
   field.input.selectedIndex=i;inputs.append(field.field);return field.input;
  });
  function compareYears(){
   const [a,b]=fields.map(f=>seasons.find(y=>String(y.year)===f.value));
   if(a===b){out.replaceChildren(node('p','Choose two different seasons.'));return}
   const rows=[['Starter points',fmt(a.points),fmt(b.points)],['Starts',a.starts,b.starts],['Pts/start',fmt(a.points/a.starts),fmt(b.points/b.starts)]];
   const rank=y=>{const r=ranks.get(y.year);return r?r.position+r.positionRank+(r.complete?'':'*'):'—'};
   rows.push(['NFL position',rank(a),rank(b)]);
   out.replaceChildren(grid(['Metric',a.year,b.year],rows));
   if([a,b].some(y=>ranks.get(y.year)?.complete===false))out.append(node('small','*Provisional through Week '+p.coverage.throughWeek));
  }
  out.setAttribute('aria-live','polite');inputs.onchange=compareYears;
  compare.append(node('summary','Compare two seasons'),inputs,out);compareYears();metric.field.before(compare);
 }
 function paint(){
  const average=metric.input.value==='average';
  const scale=average?Math.max(1,...seasons.map(r=>Math.abs(r.points/r.starts))):peak;
  bars.replaceChildren();
  for(const r of seasons){
   const value=average?r.points/r.starts:r.points,rank=ranks.get(r.year);
   const b=node('button',null,'pp-year'),track=node('span',null,'player-season-track'),fill=node('span');
   b.type='button';b.onclick=()=>showYear(r.year);
   fill.style.width=Math.abs(value)/scale*100+'%';if(value<0)fill.className='negative';
   track.setAttribute('aria-hidden','true');track.append(fill);
   const line=node('small',r.starts+(r.starts===1?' start':' starts')+(rank?' · '+rank.position+rank.positionRank+' · #'+rank.overallRank+' overall'+(rank.complete?'':' through W'+p.coverage.throughWeek):''));
   b.append(node('strong',r.year),node('b',fmt(value)+(average?' per start':' pts')),line,track);bars.append(b);
  }
 }
 metric.input.onchange=paint;paint();
}
export function enhance(host,p){
 const hero=host.querySelector('.player-profile-hero');
 const roster=hero.querySelector('.player-roster-status');
 if(roster&&p.currentManager)roster.replaceChildren('Rostered by ',manager(p.currentManager),p.snapshot?' · '+p.snapshot:'');
 const nav=node('nav',null,'pp-nav');nav.setAttribute('aria-label','Player sections');
 const games=node('section'),moves=node('section');
 games.append(node('h3','Game log'));moves.append(node('h3','Roster history'));
 const season=host.querySelector('.player-season-trend'),ranks=host.querySelector('.player-season-finishes');
 const tables=[...host.querySelectorAll(':scope > section')].filter(s=>!s.className);
 const highlights=node('div',null,'pp-extremes');
 const pending=node('p','Loading verified starts…','player-context');
 games.append(pending);
 const awards=host.querySelector('.player-achievements');
 let watch=host.querySelector('.player-milestone-watch');
 if(!watch){
  // Career totals are useful even when no short-term forecast qualifies.
  watch=node('details',null,'pp-goals');
  watch.append(node('summary','Career milestones'));
  for(const [value,step,unit] of [[p.starts,25,'starts'],[p.points,500,'points']]){
   const target=Math.max(step,(Math.floor(value/step)+1)*step);
   const bar=node('progress');bar.max=target;bar.value=Math.max(0,value);
   bar.setAttribute('aria-label','Career '+unit);
   watch.append(node('p',fmt(target-value)+' more '+unit+' to reach '+fmt(target)),bar);
  }
  watch.append(node('small','Fellas regular-season starts only.'));
 }
 hero.querySelector('.player-kicker').textContent='The Fellas · Player profile';
 const best=[...p.seasonRankings].filter(r=>r.complete).sort((a,b)=>a.positionRank-b.positionRank||b.year-a.year)[0];
 if(best){
  const badge=node('button','Best NFL finish · '+best.year+' '+best.position+best.positionRank+' · #'+best.overallRank+' overall','pp-best');
  badge.type='button';badge.onclick=()=>jump(ranks);hero.append(badge);
 }
 for(const a of tables[1]?.querySelectorAll('a')??[])a.href='../managers/profile.html?manager='+encodeURIComponent(a.textContent);
 watch.querySelectorAll('article').forEach((article,i)=>{
  const m=p.milestones[i],bar=node('progress');bar.max=m.target;bar.value=m.current;
  bar.setAttribute('aria-label',article.firstChild.textContent);article.firstChild.after(bar);
 });
 if(tables[0]&&season){
  const fold=node('details',null,'pp-season-table');
  fold.append(node('summary','Full season statistics'),tables[0]);season.append(fold);
  tables[0]=null;
 }
 hero.after(nav);host.append(...[watch,highlights,awards,season,...tables,games,ranks,moves].filter(Boolean));
 for(const [title,target] of [['Overview',hero],['Milestones',watch],['Seasons',season],['Managers',tables[1]],['Game log',games],['NFL ranks',ranks],['History',moves]]){
  if(!target)continue;
  const b=node('button',title);b.type='button';b.onclick=()=>{if(target.tagName==='DETAILS')target.open=true;jump(target)};nav.append(b);
 }
 import('./player-archive.mjs').then(m=>m.mountArchive(host,p.playerId,nav,ranks||moves)).catch(()=>{if(nav.isConnected)nav.after(node('p','Postseason archive unavailable.','player-context'))});
 const meta=node('p','Fellas regular season · '+p.coverage.years[0]+'–'+p.coverage.year+' W'+p.coverage.throughWeek,'pp-meta');
 hero.append(meta);
 const share=node('button','Copy link','pp-copy');share.type='button';
 share.onclick=async()=>{const url=new URL(location.href);url.hash='';for(const key of ['q','sort','manager','position'])url.searchParams.delete(key);url.searchParams.set('player',p.playerId);
  try{await navigator.clipboard.writeText(url.href);share.textContent='Copied'}catch{const field=node('input');field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','Player link');hero.append(field);field.select();share.remove()}};
 hero.prepend(share);
 loadLeagueData('playerStartIndex').then(index=>{
  const rows=index.get(p.playerId);if(!rows)throw Error('Incomplete history');
  pending.remove();const showYear=log(games,rows);
  if(season)seasonExplorer(season,p,showYear);
  for(const [label,metric] of [['Highest start',Math.max],['Lowest start',Math.min]]){
   const value=metric(...rows.map(r=>r.points)),ties=rows.filter(r=>r.points===value),r=ties.at(-1);
   const card=node('div');card.append(node('small',label),node('strong',fmt(value)+' pts'),gameLink(r,r.year+' W'+r.week+' · '+r.manager),node('small','vs '+r.opponent+(ties.length>1?' · '+ties.length+' tied':'')));highlights.append(card);
   if(rows.length===1){card.firstChild.textContent='Only recorded start';break}
  }
 }).catch(()=>{pending.textContent='Full log unavailable. Latest recorded starts shown below.';if(p.recent.length)games.append(grid(['Week','Manager','Pts'],[...p.recent].reverse().map(r=>[r.year+' W'+r.week,manager(r.manager),fmt(r.points)])))});
 rosterHistory(moves,p);
}
export function rosterHistory(moves,p){
 historyPanel(moves,p.playerId).catch(()=>moves.append(node('p','Roster receipts unavailable.')));
 if(p.currentManager)Promise.all(['keeperCandidates','keeperSelections','keeperRules','rosterBudget'].map(loadLeagueData)).then(args=>{
  const planner=buildOffseasonPlanner(...args),r=planner.rows.find(x=>x.playerId===p.playerId&&x.manager===p.currentManager);
  if(!r)return;
  const label=r.tenureStatus==='exhausted'?'Tenure exhausted':r.conditionalRound==null?'Round pending review':'Conditional round '+r.conditionalRound+(r.tenureStatus!=='known'?' · Tenure under review':'');
  moves.querySelector('h3').after(node('p',planner.season+' keeper · '+label,'pp-summary'));
 }).catch(()=>moves.append(node('p','Keeper round unavailable.','player-context')));
}
