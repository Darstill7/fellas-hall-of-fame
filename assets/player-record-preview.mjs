import {recordDisplayTitle,playerRecordContext} from './record-display-language.mjs';
// Player-owned championship research; separate from manager ownership.
export function validatePlayerRecordPreview(data,certified){
 if(data?.schema!=='fellas-central-player-record-preview-v1'||data.status!=='development-preview-not-published'||data.categoryCount!==19||data.categories?.length!==19||data.managerOwnershipCreditsAdded!==0||!Array.isArray(data.players))throw Error('Invalid player record preview');
 const cov=data.coverage;
 if(cov?.ledgerYear!==certified.coverage.year||cov?.ledgerWeek!==certified.coverage.throughWeek||!Number.isInteger(cov.observed)||cov.observed!==cov.linked+cov.unresolved)throw Error('Player record coverage mismatch');
 const players=new Map(data.players.map(p=>[p.playerId,p]));if(players.size!==data.players.length)throw Error('Duplicate player identity');
 const ids=new Set(),expected=new Map();
 for(const c of data.categories){
  if(!c.id||ids.has(c.id)||c.ownerType!=='player'||c.managerOwnershipEligible!==false||!c.scope||!['high','low'].includes(c.direction)||!c.rankings?.length||!c.holders?.length)throw Error('Invalid player category '+c.id);
  ids.add(c.id);const seen=new Set();let previous,rank;
  for(const [i,r] of c.rankings.entries()){
   if(!players.has(r.playerId)||seen.has(r.playerId)||!Number.isFinite(r.value)||!r.evidence?.length||(i&&(c.direction==='high'?r.value>previous:r.value<previous)))throw Error('Invalid player ranking '+c.id);
   seen.add(r.playerId);if(i===0||r.value!==previous)rank=i+1;if(r.rank!==rank)throw Error('Player rank mismatch');previous=r.value;
   if(!expected.has(r.playerId))expected.set(r.playerId,[]);
   expected.get(r.playerId).push(JSON.stringify([c.id,r.rank,r.value,c.unit,r.rank===1]));
  }
  if(c.value!==c.rankings[0].value||JSON.stringify([...c.holders].sort())!==JSON.stringify(c.rankings.filter(r=>r.rank===1).map(r=>r.playerId).sort()))throw Error('Player holder mismatch');
 }
 for(const p of data.players){
  if(!p.name||!Array.isArray(p.records)||p.recordCount!==p.records.filter(r=>r.holder).length||JSON.stringify(p.records.map(r=>JSON.stringify([r.id,r.rank,r.value,r.unit,r.holder])).sort())!==JSON.stringify((expected.get(p.playerId)??[]).sort()))throw Error('Player portfolio mismatch '+p.playerId);
 }
 return data;
}
const norm=x=>String(x??'').trim().toLowerCase();
export function filterPlayerRecords(data,{query='',playerId='',mode='holders'}={}){
 const terms=norm(query).split(/\s+/).filter(Boolean);
 return data.categories.filter(c=>(!playerId||(mode==='portfolio'?c.rankings.some(r=>r.playerId===playerId):c.holders.includes(playerId)))&&terms.every(t=>norm([recordDisplayTitle(c),c.title,c.scope,...c.rankings.filter(r=>r.rank===1).map(r=>r.name)].join(' ')).includes(t)));
}
export function playerRecordPortfolio(data,playerId){return data.players.find(p=>p.playerId===String(playerId))??null}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function renderPlayerRecordPortfolio(host,data,playerId){
 host.replaceChildren();const p=playerRecordPortfolio(data,playerId);
 host.append(el('h2','Championship record portfolio'));
 if(!p){host.append(el('p','No qualifying linked championship starter observations.'));return;}
 const intro=el('p'),profile=el('a',p.name);profile.href='player-directory-preview.html?player='+encodeURIComponent(p.playerId);
 intro.append(profile,' · '+p.recordCount+' scoped records held · '+p.records.length+' qualifying categories');host.append(intro);
 const list=el('ul');for(const r of p.records){const li=el('li',recordDisplayTitle(data.categories.find(c=>c.id===r.id)??r)+' — #'+r.rank+' · '+fmt(r.value)+' '+r.unit+(r.holder?' · Record holder':''));list.append(li)}host.append(list);
}
export function mountPlayerRecordPreview(host,data){
 if(!host||host.dataset.mounted)return;host.dataset.mounted='yes';
 const controls=el('div',null,'rb30-controls'),search=el('input'),player=el('select'),mode=el('select');
 search.type='search';search.id='player-record-search';search.placeholder='Search records or holders';
 player.id='player-record-player';player.append(new Option('All players',''));for(const p of [...data.players].sort((a,b)=>a.name.localeCompare(b.name)||a.playerId.localeCompare(b.playerId)))player.append(new Option(p.name,p.playerId));
 mode.id='player-record-mode';mode.append(new Option('Records held','holders'),new Option('Player portfolio','portfolio'));
 for(const [label,input] of [['Search',search],['Player',player],['View',mode]]){const field=el('div'),l=el('label',label);l.htmlFor=input.id;field.append(l,input);controls.append(field)}
 const status=el('p');status.setAttribute('aria-live','polite');status.setAttribute('role','status');
 const portfolio=el('section',null,'player-portfolio'),results=el('div',null,'rb30-results');
 const view=el('select');view.id='player-record-layout';view.append(new Option('Cards','cards'),new Option('Compact list','compact'));
 const viewLabel=el('label','Layout');viewLabel.htmlFor=view.id;const field=el('div',null,'record-layout-field');field.append(viewLabel,view);
 const bar=el('div',null,'record-results-bar');bar.append(status,field);
 const params=new URL(location.href).searchParams;let selected=params.get('record');
 for(const [key,input] of [['q',search],['player',player],['mode',mode],['layout',view]]){if(params.has(key)){const v=params.get(key);if(input===search||[...input.options].some(o=>o.value===v))input.value=v}}
 if(selected&&data.categories.some(c=>c.id===selected)){search.value='';player.value='';mode.value='holders'}
 function persist(){const url=new URL(location.href);for(const [key,v] of [['q',search.value.trim()],['player',player.value],['mode',mode.value==='holders'?'':mode.value],['layout',view.value==='cards'?'':view.value],['record',selected]]){if(v)url.searchParams.set(key,v);else url.searchParams.delete(key)}history.replaceState(null,'',url)}
 view.addEventListener('change',()=>{results.dataset.layout=view.value;persist()});
 function paint(){
  const rows=filterPlayerRecords(data,{query:search.value,playerId:player.value,mode:mode.value});
  status.textContent=rows.length+' matching player records';results.replaceChildren();results.dataset.layout=view.value;portfolio.hidden=!player.value||mode.value!=='portfolio';
  if(!portfolio.hidden)renderPlayerRecordPortfolio(portfolio,data,player.value);else portfolio.replaceChildren();
  for(const c of rows){
   const card=el('article',null,'rb30-result');card.dataset.playerRecord=c.id;if(c.id===selected)card.classList.add('record-selected');
   const qualification=el('details',null,'record-qualification');qualification.append(el('summary','Eligibility & sample'),el('p',c.scope),el('small',c.entries+' qualifying observations'));
   const rankings=el('details');rankings.append(el('summary','Player rankings ('+c.rankings.length+')'));
   const list=el('ol',null,'rb30-ranking-list');
   for(const r of c.rankings){const li=el('li'),detail=el('div');const link=el('a',r.name);link.href='player-directory-preview.html?player='+encodeURIComponent(r.playerId);detail.append(link,el('small',r.evidence.map(e=>e.year+' W'+e.week+' · '+e.manager).join(' / ')));li.append(el('span','#'+r.rank),detail,el('strong',fmt(r.value)));if(r.playerId===player.value)li.classList.add('rb30-ranking-selected');list.append(li)}
   rankings.append(list);
   const head=el('div',null,'record-card-head');head.append(el('small','Championship performances','record-kicker'),el('h2',recordDisplayTitle(c),'scoped-record-title'));
   const mark=el('div',null,'record-mark');mark.append(el('strong',fmt(c.value)),el('small',c.unit));
   const holder=el('div',null,'record-holder');holder.append(el('small',c.holders.length>1?'Shared record':'Record holder'));const holders=el('strong');for(const [i,r] of c.rankings.filter(r=>r.rank===1).entries()){if(i)holders.append(document.createTextNode(' · '));const a=el('a',r.name);a.href='player-directory-preview.html?player='+encodeURIComponent(r.playerId);holders.append(a)}holder.append(holders);const context=playerRecordContext(c);if(context)holder.append(el('small',context,'record-context'));
   const link=el('a','Link to record','record-share-link'),url=new URL(location.href);url.search='';url.searchParams.set('record',c.id);link.href=url.href;
   card.append(head,mark,holder,qualification,rankings,link);if(c.id===selected)rankings.open=true;results.append(card);
  }
  if(!rows.length)results.append(el('p','No matching player records.'));
 }
 for(const input of [search,player,mode])input.addEventListener(input===search?'input':'change',()=>{selected=null;paint();persist()});
 host.append(el('p',data.coverage.years.join(', ')+' · '+data.coverage.linked+' linked starter observations · '+data.coverage.unresolved+' unresolved'),controls,bar,portfolio,results);paint();if(selected){const card=[...results.children].find(c=>c.dataset.playerRecord===selected);if(card){card.tabIndex=-1;card.focus();card.scrollIntoView({block:'start'})}}
}
