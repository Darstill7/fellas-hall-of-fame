// Dynamic player profile model. All statistics remain scoped to observed evidence.
import {buildPlayerMilestoneWatch} from './player-milestone-watch.mjs';
import {recordDisplayTitle} from './record-display-language.mjs';
import {fellasLeague,normalizeManager,managerSlug} from './league-config.mjs';
import {playerRecordPortfolio} from './player-record-preview.mjs';
export function buildPlayerProfile(career,records,rosters,playerId){
 const id=String(playerId),p=career.players.find(x=>x.playerId===id);
 if(!p)return null;
 if(career.coverage.year!==records.coverage.ledgerYear||career.coverage.throughWeek!==records.coverage.ledgerWeek)throw Error('Player profile coverage mismatch');
 const achievements=playerRecordPortfolio(records,id);
 const milestones=buildPlayerMilestoneWatch(career,rosters).filter(x=>x.playerId===id);
 const rosterValid=rosters?.season===career.coverage.year&&rosters.teams?.length===10&&rosters.teams.every(t=>t.startersWeek===career.coverage.throughWeek+1&&Array.isArray(t.starters)&&Array.isArray(t.bench));
 const owners=rosterValid?rosters.teams.filter(t=>[...t.starters,...t.bench,...(t.reserve??[]),...(t.taxi??[])].some(x=>String(x.id)===id)):[];
 const currentManager=owners.length===1?normalizeManager(owners[0].manager):null;
 return {snapshot:rosters?.collectedAt?.slice(0,10),playerId:id,name:p.name,position:p.position,currentManager,rosterKnown:rosterValid&&owners.length<=1,scope:career.scope,coverage:career.coverage,starts:p.starts,points:p.points,seasons:p.seasons,managerProduction:p.managerProduction,recent:p.recent,achievements,milestones,recordCategories:records.categories,seasonRankings:p.seasonRankings??[]};
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function renderDynamicPlayerProfile(host,profile){
 host.replaceChildren();
 if(!profile){host.append(el('p','No qualifying observed regular-season starter history.'));return;}
 const hero=el('div',null,'player-profile-hero');hero.append(el('p','PLAYER PROFILE','player-kicker'),el('h2',profile.name+' · '+profile.position));const metrics=el('div',null,'player-metrics');for(const [value,label] of [[fmt(profile.points),'Starter points'],[fmt(profile.starts),'Starts'],[fmt(profile.points/profile.starts),'Points per start']]){const stat=el('div');stat.append(el('strong',value),el('small',label));metrics.append(stat)}if(profile.rosterKnown)hero.append(el('p',profile.currentManager?'Rostered by '+profile.currentManager+(profile.snapshot?' · '+profile.snapshot:''):'Unrostered in this snapshot','player-roster-status'));
 hero.append(metrics);host.append(hero);
 const finishes=[...profile.seasonRankings].sort((a,b)=>b.year-a.year);
 if(finishes.length){
  const section=el('section',null,'player-season-finishes');section.append(el('h3','NFL fantasy season finishes'),el('p','Sleeper default half-PPR · completed NFL seasons and approved current weeks · QB, RB, WR, TE and D/ST. Separate from Fellas starter production.','player-context'));
  const complete=finishes.filter(r=>r.complete);
  if(complete.length){const best=[...complete].sort((a,b)=>a.positionRank-b.positionRank||b.year-a.year)[0],summary=el('div',null,'player-metrics');for(const [value,label] of [[best.position+best.positionRank,'Best positional finish'],['#'+Math.min(...complete.map(r=>r.overallRank)),'Best overall finish'],[String(complete.filter(r=>r.positionRank<=10).length),'Top-10 position seasons']]){const stat=el('div');stat.append(el('strong',value),el('small',label));summary.append(stat)}section.append(summary)}
  const table=el('table',null,'player-production-table'),head=el('thead'),tr=el('tr');for(const name of ['Year','Position','Overall','Points','PPG']){const th=el('th',name);th.scope='col';tr.append(th)}head.append(tr);table.append(head);const body=el('tbody');
  for(const r of finishes){const row=el('tr');for(const v of [r.year+(r.complete?'':'*'),r.position+r.positionRank,'#'+r.overallRank,fmt(r.points),fmt(r.pointsPerGame)])row.append(el('td',String(v)));body.append(row)}table.append(body);section.append(table);if(finishes.some(r=>!r.complete))section.append(el('p','*Provisional through Week '+profile.coverage.throughWeek+'.','player-context'));host.append(section)
 }
 const seasons=[...profile.seasons].sort((a,b)=>a.year-b.year);
 if(seasons.length){const trend=el('section',null,'player-season-trend');trend.append(el('h3','Career scoring by season'),el('p','Observed regular-season starter points · partial seasons are not normalized.','player-context'));const bars=el('div',null,'player-season-bars');const scale=Math.max(1,...seasons.map(r=>Math.abs(r.points)));
 for(const r of seasons){const row=el('div',null,'player-season-bar'),track=el('div',null,'player-season-track'),fill=el('span');fill.style.width=(Math.abs(r.points)/scale*100)+'%';if(r.points<0)fill.className='negative';track.setAttribute('aria-hidden','true');track.append(fill);row.append(el('span',String(r.year)),track,el('strong',fmt(r.points)));bars.append(row)}trend.append(bars);host.append(trend)}
 if(profile.achievements?.records.some(r=>r.holder)){const a=el('section',null,'player-achievements');a.append(el('h3','Championship achievements'));for(const r of profile.achievements.records.filter(r=>r.holder)){const row=el('a',null,'player-achievement-row');row.href='player-record-preview.html?record='+encodeURIComponent(r.id);row.append(el('span',recordDisplayTitle(profile.recordCategories.find(c=>c.id===r.id)??r)),el('strong',fmt(r.value)+' '+r.unit));a.append(row)}host.append(a)}
 if(profile.milestones.length){
  const watch=el('section',null,'player-milestone-watch');watch.append(el('h3','Upcoming Milestone Watch'));
  for(const m of profile.milestones){
   const article=el('article');article.append(el('strong',m.kind==='record-challenge'?'Challenge the observed career '+m.metric+' record':fmt(m.target)+' career '+m.metric),el('p',fmt(m.current)+' / '+fmt(m.target)+' '+m.unit));
   if(m.kind==='record-challenge')article.append(el('p',m.holders.map(h=>h.name).join(' · ')+' holds the current mark'),el('p',fmt(m.gap)+' to tie · '+fmt(m.breakGap)+' to break'));
   else article.append(el('p',fmt(m.gap)+' '+m.unit+' away'));
   article.append(el('small',m.qualification+' Through Week '+m.throughWeek+'.'));watch.append(article);
  }host.append(watch);
 }
 for(const [title,rows,key] of [['Season production',profile.seasons,'year'],['Production by manager',profile.managerProduction,'manager']]){
  const section=el('section');section.append(el('h3',title));const table=el('table',null,'player-production-table'),head=el('thead'),tr=el('tr');for(const name of [key==='year'?'Season':'Manager','Points','Starts','Pts/start']){const th=el('th',name);th.scope='col';tr.append(th)}head.append(tr);table.append(head);const body=el('tbody');for(const r of rows){const row=el('tr');const first=el('td');const manager=normalizeManager(r[key]);if(key==='manager'&&fellasLeague.managers.includes(manager)){const link=el('a',manager);link.href='../managers/'+managerSlug(manager)+'/';first.append(link)}else first.textContent=String(r[key]);row.append(first);for(const value of [fmt(r.points),r.starts,fmt(r.points/r.starts)])row.append(el('td',String(value)));body.append(row)}table.append(body);section.append(table);host.append(section);
 }
 
}

export function validatePlayerCareer(data,certified){
 const c=data?.coverage;
 if(data?.schema!=='fellas-central-player-career-preview-v1'||data.status!=='development-preview-not-published'||!data.scope||!Array.isArray(data.players)||!data.players.length||c?.year!==certified.coverage.year||c.throughWeek!==certified.coverage.throughWeek||c.starterObservations+(c.emptySlots??0)!==9*c.acceptedLineups)throw Error('Invalid player career or coverage');
 const ids=new Set();let starts=0;
 for(const p of data.players){
  if(!p.playerId||ids.has(p.playerId)||!p.name||!Number.isInteger(p.starts)||p.starts<1||!Number.isFinite(p.points)||!Array.isArray(p.seasons)||!Array.isArray(p.managerProduction)||!Array.isArray(p.recent))throw Error('Invalid player career entry');
  if(p.seasonRankings!==undefined){
   if(!Array.isArray(p.seasonRankings))throw Error('Invalid NFL ranking list');
   const years=new Set();
   for(const r of p.seasonRankings){
    if(!Number.isInteger(r.year)||r.year<2019||r.year>c.year||years.has(r.year)||!['QB','RB','WR','TE','DEF'].includes(r.position)||r.scoring!=='half-ppr'||typeof r.complete!=='boolean'||!Number.isInteger(r.throughWeek)||r.throughWeek<1||r.throughWeek>(r.year<=2020?17:18)||!Number.isInteger(r.games)||r.games<1||r.games>r.throughWeek||!Number.isFinite(r.points)||!Number.isFinite(r.pointsPerGame)||Math.abs(r.pointsPerGame-Math.round(Math.round(r.points*100)/r.games)/100)>1e-8||!Number.isInteger(r.overallRank)||!Number.isInteger(r.positionRank)||r.positionRank<1||r.overallRank<r.positionRank)throw Error('Invalid NFL season ranking '+p.playerId);
    if(r.complete?r.throughWeek!==(r.year<=2020?17:18):r.year!==c.year||r.throughWeek!==c.throughWeek)throw Error('Stale NFL season ranking '+p.playerId);
    if((r.playerId==='OAK'?'LV':r.playerId)!==(p.playerId==='OAK'?'LV':p.playerId))throw Error('NFL ranking identity mismatch');
    years.add(r.year);
   }
  }
  ids.add(p.playerId);starts+=p.starts;
  for(const rows of [p.seasons,p.managerProduction])if(rows.reduce((n,r)=>n+r.starts,0)!==p.starts||rows.reduce((n,r)=>n+Math.round(r.points*100),0)!==Math.round(p.points*100))throw Error('Player production reconciliation failure '+p.playerId);
 }
 if(starts!==c.starterObservations)throw Error('Player career total mismatch');
 return data;
}
export function mountPlayerDirectory(host,career,records,rosters){
 const search=el('input');search.type='search';search.id='player-directory-search';search.placeholder='Search players by name';
 const label=el('label','Find a player');label.htmlFor=search.id;
 const status=el('p',null,'player-directory-status');status.setAttribute('role','status');
 const directory=el('div',null,'player-directory-discovery'),list=el('div',null,'player-directory-list'),profile=el('section',null,'dynamic-player-profile');profile.id='dynamic-player-profile';
 const more=el('button','Show more players','player-more');more.type='button';
 const back=el('button','← Back to player database','player-back');back.type='button';
 const positions=el('div',null,'player-position-tabs');positions.setAttribute('role','group');positions.setAttribute('aria-label','Filter by position');
 const sort=el('select');sort.id='player-directory-sort';for(const [key,title] of [['points','Starter points'],['starts','Starts'],['average','Points per start'],['name','Player name']])sort.append(new Option(title,key));
 const sortLabel=el('label','Sort by');sortLabel.htmlFor=sort.id;const sortField=el('div');sortField.append(sortLabel,sort);
 const searchField=el('div');searchField.append(label,search);const toolbar=el('div',null,'player-directory-toolbar');toolbar.append(searchField,sortField);
 let limit=20,position='',lastSelected=null;
 function state(){const url=new URL(location.href);return url.searchParams}
 const franchise=el('select');franchise.id='player-manager';franchise.add(new Option('All managers',''));
 for(const name of [...new Set(career.players.flatMap(p=>p.managerProduction.map(r=>r.manager)))].sort())franchise.add(new Option(name,name));
 const managerField=el('div'),managerLabel=el('label','Started by');managerLabel.htmlFor=franchise.id;managerField.append(managerLabel,franchise);toolbar.append(managerField);
 franchise.onchange=()=>{limit=20;paint();persist()};
 const params=state();franchise.value=params.get('manager')??'';if(franchise.selectedIndex<0)franchise.value='';search.value=params.get('q')??'';position=params.get('position')??'';sort.value=params.get('sort')??'points';if(!sort.value)sort.value='points';
 const stage=el('div',null,'pa-stage');
 const regular=el('button','Regular season'),post=el('button','Playoffs · 2020–25');
 stage.append(regular,post);
 let playoffs=params.get('stage')==='playoffs',leaders=null,failed=false;
 function change(value){playoffs=value;limit=20;paint();persist()}
 regular.onclick=()=>change(false);post.onclick=()=>change(true);
 Promise.all([import('./league-data.mjs').then(m=>m.loadLeagueData('playerPostseason')),import('./player-playoffs.mjs')]).then(([index,m])=>{
  leaders=m.playoffLeaders(index);if(playoffs)paint();
 }).catch(()=>{failed=true;if(playoffs)paint()});
 const allPositions=['',...new Set(career.players.map(p=>p.position))];if(!allPositions.includes(position))position='';
 for(const pos of allPositions){const b=el('button',pos||'All');b.type='button';b.dataset.position=pos;b.addEventListener('click',()=>{position=pos;limit=20;paint();persist()});positions.append(b)}
 function persist(id=null,push=false){const url=new URL(location.href);url.searchParams.delete('compare');url.searchParams.delete('season');for(const [key,v] of [['stage',playoffs?'playoffs':''],['manager',franchise.value],['q',search.value.trim()],['position',position],['sort',sort.value==='points'?'':sort.value],['player',id]]){if(v)url.searchParams.set(key,v);else url.searchParams.delete(key)}history[push?'pushState':'replaceState'](null,'',url)}
 function open(id,push=true){
  const p=buildPlayerProfile(career,records,rosters,id);renderDynamicPlayerProfile(profile,p);
  document.title=(p?p.name+' · '+p.position:'Player database')+' | The Fellas';
  if(p){const hero=profile.firstElementChild;import('./player-detail.mjs').then(m=>{if(hero.parentNode===profile)m.enhance(profile,p)}).catch(()=>{if(hero.parentNode===profile)profile.append(el('p','Game log and history unavailable.'))})}
  else {const rostered=rosters?.teams?.flatMap(t=>['starters','bench','reserve','taxi'].flatMap(slot=>(t[slot]??[]).filter(r=>r.id===id&&id!=='0').map(r=>({manager:t.manager,name:r.name}))))??[];
   if(rostered.length===1){
    profile.prepend(el('h2',rostered[0].name+' · '+rostered[0].manager));
    const moves=el('section');moves.append(el('h3','Roster history'));profile.append(moves);
    import('./player-detail.mjs').then(m=>m.rosterHistory(moves,{playerId:id,currentManager:rostered[0].manager}));
   }else{
    const initial=profile.firstElementChild;
    import('./player-archive.mjs').then(m=>{if(initial.parentNode===profile)return m.mountArchive(profile,id)}).catch(()=>{if(initial.parentNode===profile)initial.textContent='Postseason archive unavailable.'});
   }}
 
  directory.hidden=true;back.hidden=false;profile.hidden=false;lastSelected=id;if(push)persist(id,true);
  profile.tabIndex=-1;profile.focus({preventScroll:true});back.scrollIntoView({block:'start'});
 }
 function close(push=true){
  document.title='Player Database | The Fellas';directory.hidden=false;back.hidden=true;profile.hidden=true;if(push)persist(null,true);
  paint();const button=[...list.children].find(b=>b.dataset.playerId===lastSelected);(button||search).focus();
 }
 function paint(){
  for(const b of positions.children)b.setAttribute('aria-pressed',String(b.dataset.position===position));
  const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.'’−-]/g,'');
  const terms=clean(search.value).trim().split(/\s+/).filter(Boolean);
  const production=p=>franchise.value?p.managerProduction.find(r=>r.manager===franchise.value):p;
  const metric=p=>{const r=production(p);return sort.value==='average'?r.points/r.starts:sort.value==='starts'?r.starts:r.points};
  regular.setAttribute('aria-pressed',String(!playoffs));post.setAttribute('aria-pressed',String(playoffs));
  if(playoffs&&!leaders){list.replaceChildren();more.hidden=true;status.textContent=failed?'Playoff history unavailable.':'Loading playoff starts…';return}
  const rows=(playoffs?leaders:career.players).filter(p=>production(p)&&(!position||p.position===position)&&terms.every(t=>clean(p.name+' '+p.position).includes(t))).sort((a,b)=>sort.value==='name'?a.name.localeCompare(b.name):metric(b)-metric(a)||a.name.localeCompare(b.name));
  list.replaceChildren();status.textContent='Showing '+Math.min(limit,rows.length)+' of '+rows.length+' players';more.hidden=rows.length<=limit;
  for(const [i,p] of rows.slice(0,limit).entries()){const b=el('button',null,'player-leader-row');b.type='button';b.dataset.playerId=p.playerId;const name=el('span',null,'player-leader-name');name.append(el('strong',p.name),el('small',fmt(production(p).starts)+(production(p).starts===1?' start':' starts')+(franchise.value?' · '+franchise.value:'')));const value=el('span',null,'player-leader-value');value.append(el('strong',fmt(metric(p))),el('small',sort.value==='starts'?'starts':sort.value==='average'?'pts/start':'pts'));b.append(el('span',sort.value==='name'?'':String(rows.findIndex(x=>metric(x)===metric(p))+1).padStart(2,'0'),'player-leader-rank'),el('span',p.position,'player-position'),name,value,el('span','›','player-leader-chevron'));b.addEventListener('click',()=>open(p.playerId));list.append(b)}
  if(!rows.length)list.append(el('p','No matching players. Change your search or position filter.'));
 }
 search.addEventListener('input',()=>{limit=20;paint();persist()});sort.addEventListener('change',()=>{limit=20;paint();persist()});more.addEventListener('click',()=>{limit+=20;paint()});back.addEventListener('click',()=>close());
 window.addEventListener('popstate',()=>{const p=state();playoffs=p.get('stage')==='playoffs';franchise.value=p.get('manager')??'';if(franchise.selectedIndex<0)franchise.value='';search.value=p.get('q')??'';position=p.get('position')??'';sort.value=p.get('sort')??'points';if(!sort.value)sort.value='points';if(!allPositions.includes(position))position='';const id=p.get('player');if(id)open(id,false);else close(false)});
 directory.append(stage,toolbar,positions,status,list,more);host.append(directory,back,profile);back.hidden=true;profile.hidden=true;paint();
 const id=params.get('player');if(id)open(id,false);
}
