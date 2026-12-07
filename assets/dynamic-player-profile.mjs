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
