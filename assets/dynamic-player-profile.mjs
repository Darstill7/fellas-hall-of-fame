// Dynamic player profile model. All statistics remain scoped to observed evidence.
import {buildPlayerMilestoneWatch} from './player-milestone-watch.mjs';
import {playerRecordPortfolio} from './player-record-preview.mjs';
export function buildPlayerProfile(career,records,rosters,playerId){
 const id=String(playerId),p=career.players.find(x=>x.playerId===id);
 if(!p)return null;
 if(career.coverage.year!==records.coverage.ledgerYear||career.coverage.throughWeek!==records.coverage.ledgerWeek)throw Error('Player profile coverage mismatch');
 const achievements=playerRecordPortfolio(records,id);
 const milestones=buildPlayerMilestoneWatch(career,rosters).filter(x=>x.playerId===id);
 return {playerId:id,name:p.name,position:p.position,scope:career.scope,coverage:career.coverage,starts:p.starts,points:p.points,seasons:p.seasons,managerProduction:p.managerProduction,recent:p.recent,achievements,milestones};
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function renderDynamicPlayerProfile(host,profile){
 host.replaceChildren();
 if(!profile){host.append(el('p','No qualifying observed regular-season starter history.'));return;}
 host.append(el('h2',profile.name+' · '+profile.position),el('p',fmt(profile.points)+' observed career starter points · '+profile.starts+' starts'),el('p',profile.scope));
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
  const section=el('section');section.append(el('h3',title));const list=el('ul');for(const r of rows)list.append(el('li',r[key]+' · '+fmt(r.points)+' pts · '+r.starts+' starts'));section.append(list);host.append(section);
 }
 if(profile.achievements){const a=el('section');a.append(el('h3','Championship achievements'),el('p',profile.achievements.recordCount+' scoped player records held'));const list=el('ul');for(const r of profile.achievements.records.filter(r=>r.holder))list.append(el('li',r.title+' · '+fmt(r.value)+' '+r.unit));a.append(list);host.append(a)}
}

export function validatePlayerCareer(data,certified){
 const c=data?.coverage;
 if(data?.schema!=='fellas-central-player-career-preview-v1'||data.status!=='development-preview-not-published'||!data.scope||!Array.isArray(data.players)||!data.players.length||c?.year!==certified.coverage.year||c.throughWeek!==certified.coverage.throughWeek||c.starterObservations!==9*c.acceptedLineups)throw Error('Invalid player career or coverage');
 const ids=new Set();let starts=0;
 for(const p of data.players){
  if(!p.playerId||ids.has(p.playerId)||!p.name||!Number.isInteger(p.starts)||p.starts<1||!Number.isFinite(p.points)||!Array.isArray(p.seasons)||!Array.isArray(p.managerProduction)||!Array.isArray(p.recent))throw Error('Invalid player career entry');
  ids.add(p.playerId);starts+=p.starts;
  for(const rows of [p.seasons,p.managerProduction])if(rows.reduce((n,r)=>n+r.starts,0)!==p.starts||rows.reduce((n,r)=>n+Math.round(r.points*100),0)!==Math.round(p.points*100))throw Error('Player production reconciliation failure '+p.playerId);
 }
 if(starts!==c.starterObservations)throw Error('Player career total mismatch');
 return data;
}
export function mountPlayerDirectory(host,career,records,rosters){
 const search=el('input');search.type='search';search.id='player-directory-search';search.placeholder='Find a player by name';
 const label=el('label','Find a player');label.htmlFor=search.id;
 const status=el('p');status.setAttribute('role','status');
 const list=el('div',null,'player-directory-list'),profile=el('section',null,'dynamic-player-profile');profile.id='dynamic-player-profile';
 const more=el('button','Show more players');more.type='button';
 let limit=20;
 function open(id){
  const p=buildPlayerProfile(career,records,rosters,id);renderDynamicPlayerProfile(profile,p);
  const url=new URL(location.href);url.searchParams.set('player',id);history.replaceState(null,'',url);
  profile.tabIndex=-1;profile.focus();
 }
 function paint(){
  const terms=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const rows=career.players.filter(p=>terms.every(t=>(p.name+' '+p.position).toLowerCase().includes(t))).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
  list.replaceChildren();status.textContent='Showing '+Math.min(limit,rows.length)+' of '+rows.length+' players';more.hidden=rows.length<=limit;
  for(const p of rows.slice(0,limit)){const b=el('button',p.name+' · '+p.position+' · '+fmt(p.points)+' pts');b.type='button';b.dataset.playerId=p.playerId;b.addEventListener('click',()=>open(p.playerId));list.append(b)}
 }
 search.addEventListener('input',()=>{limit=20;paint()});more.addEventListener('click',()=>{limit+=20;paint()});
 host.append(label,search,status,list,more,profile);paint();
 const id=new URL(location.href).searchParams.get('player');if(id)open(id);
}
