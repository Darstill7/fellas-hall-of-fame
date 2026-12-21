import {loadLeagueData} from './league-data.mjs';
import {buildOffseasonPlanner,assessOffseasonPair,pairInventory} from './offseason-planner.mjs';
import {fellasLeague} from './league-config.mjs';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const position=$('position'),franchise=$('franchise'),chosen=new Set();
const label={conditional:'Conditional cost fit',unresolved:'Needs review',conflict:'Conflict',empty:'No selections'};
const basis={conditional_acquisition_cost:'Waiver / free agent',conditional_inherited_acquisition_cost:'Inherited acquisition cost',conditional_inherited_keeper_cost:'Inherited keeper cost',conditional_traded_draft_cost:'Traded draft selection',conditional_draft_cost:'Original draft selection',unresolved:'Cost unverified'};
const cost=r=>r.conditionalRound===null?'—':'R'+r.conditionalRound;
const tenure=r=>r.tenureStatus==='missing_history'?'Tenure review · '+r.missingTenureYear+' missing':r.tenureStatus==='review_reacquisition'?'Tenure review · reacquired':r.tenureStatus==='exhausted'?'Keeper tenure exhausted':r.recordedConsecutiveSelections+' recorded keeper years';
let planner;
function selectManager(name){
 franchise.value=name;position.value='';chosen.clear();const q=new URLSearchParams(location.search);q.set('manager',name);history.replaceState(null,'','?'+q);draw();
}
function toggle(id){if(chosen.has(id))chosen.delete(id);else if(chosen.size<2)chosen.add(id);draw()}
function draw(){
 const m=planner.managers.find(r=>r.manager===franchise.value);if(!m)return;
 const filtered=m.rows.filter(r=>!position.value||r.position===position.value).sort((a,b)=>(a.conditionalRound??Infinity)-(b.conditionalRound??Infinity)||a.player.localeCompare(b.player));
 $('metrics').replaceChildren(...[[m.rows.length,'Roster assets'],[m.knownCosts,'Conditional costs'],['$'+m.remaining2026,'2026 FAAB remaining']].map(([value,label])=>{const n=node('div',null,'metric');n.append(node('b',value),node('span',label));return n}));
 $('count').textContent=filtered.length+' of '+m.rows.length+' players · sorted by round';
 $('players').replaceChildren(...filtered.map(r=>{
  const line=node('div',null,'player');line.dataset.playerId=r.playerId;
  const info=node('div');info.append(node('strong',r.player),node('small',r.position+' · '+(basis[r.costBasis]??'Unverified')),node('small',tenure(r)));
  const button=node('button',chosen.has(r.playerId)?'Remove':'Select','choose');button.type='button';button.setAttribute('aria-label',(chosen.has(r.playerId)?'Remove ':'Select ')+r.player);button.setAttribute('aria-pressed',String(chosen.has(r.playerId)));button.disabled=!chosen.has(r.playerId)&&chosen.size>=2;
  button.addEventListener('click',()=>{toggle(r.playerId);$('players').querySelector('[data-player-id="'+r.playerId+'"] button')?.focus()});
  line.append(info,node('span',cost(r),'cost'),button);return line;
 }));
 const selected=m.rows.filter(r=>chosen.has(r.playerId));
 $('shortlist').replaceChildren(...(selected.length?selected.map(r=>{const n=node('div',null,'selection');const info=node('div');info.append(node('b',r.player),node('small',tenure(r),'muted'));n.append(info,node('strong',cost(r),'cost'));return n}):[node('p','No players selected.','muted')]));
 const result=assessOffseasonPair(planner,m.manager,[...chosen]);
 const status=$('assessment');status.dataset.status=result.status;status.replaceChildren(node('strong',label[result.status]),node('span',result.reason));
 if(result.rounds?.length)status.append(node('p','Provisional draft cost: '+result.rounds.map(r=>'R'+r).join(' + '),'muted'));
 $('clear').disabled=!chosen.size;
}
Promise.all(['keeperCandidates','keeperSelections','keeperRules','rosterBudget'].map(loadLeagueData)).then(([c,s,r,b])=>{
 planner=buildOffseasonPlanner(c,s,r,b);
 const choice=new URLSearchParams(location.search).get('manager');
 for(const name of fellasLeague.managers)franchise.append(new Option(name,name));
 for(const p of [...new Set(planner.rows.map(r=>r.position))].sort())position.append(new Option(p,p));
 $('history-coverage').textContent='Complete keeper archives: '+planner.completeKeeperYears.join(', ')+'. The final 2027 keeper deadline has not been confirmed.';
 const time=Date.parse(planner.observedAt);
 $('status').textContent='Roster observed '+planner.observedAt.slice(0,10)+(Date.now()-time>86400000?' · Older snapshot. Verify recent changes in Sleeper.':'')+' · 2027 eligibility pending.';
 $('league-rows').replaceChildren(...planner.managers.map(m=>{
  const tr=node('tr'),first=node('th'),button=node('button',m.manager);first.scope='row';button.type='button';button.addEventListener('click',()=>{selectManager(m.manager);franchise.focus()});first.append(button);tr.append(first);
  const counts=pairInventory(planner,m.manager);for(const x of ['conditional','unresolved','conflict'])tr.append(node('td',counts[x]));return tr;
 }));
 $('planner').hidden=false;selectManager(fellasLeague.managers.includes(choice)?choice:fellasLeague.managers[0]);
 franchise.addEventListener('change',()=>selectManager(franchise.value));position.addEventListener('change',draw);$('clear').addEventListener('click',()=>{chosen.clear();draw()});
}).catch(()=>{$('status').textContent='Verified offseason evidence is unavailable. The historical keeper ledger remains accessible.';$('planner').hidden=true});
