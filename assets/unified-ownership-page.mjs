import {loadUnifiedOwnership} from './unified-ownership-source.mjs';
import {ownershipLeaderboard} from './record-ownership-classification.mjs';
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const modes={overall:'Overall',positive:'Hall of Fame',infamous:'Hall of Shame',neutral:'Historical',exclusive:'Exclusive'};
export async function mountUnifiedOwnership(root){
 if(!root)return;
 try{
 const data=await loadUnifiedOwnership();
 const status=make('p',data.categoryCount+' reconciled categories · through '+data.coverage.year+' Week '+data.coverage.throughWeek,'muted');
 const nav=make('div',undefined,'record-family-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label','Ownership leaderboard view');
 const output=make('div',undefined,'ownership-board');output.setAttribute('aria-live','polite');
 let mode='overall',expanded=false;
 const requested=new URL(location.href).searchParams.get('record');
 const selected=data.categories.find(c=>c.id===requested);
 const selectedPanel=make('section',undefined,'ownership-selected-record');
 if(selected){
  selectedPanel.id='selected-official-record';selectedPanel.tabIndex=-1;
  const title=make('h2',selected.title),holder=make('p','Record holder'+(selected.holders.length>1?'s':'')+': '+selected.holders.join(' · '));
  selectedPanel.append(title,holder);
  if(Number.isFinite(selected.value))selectedPanel.append(make('strong',selected.value.toLocaleString('en-US',{maximumFractionDigits:2})+(selected.unit?' '+selected.unit:'')));
  if(selected.scope)selectedPanel.append(make('p',selected.scope,'muted'));
  const links={legendary:'legendary-records.html',postseason:'records.html#postseason-records',established:'records.html#postseason-records','weekly-specialist':'records.html#expanded-records',specialist:'record-holders.html#specialty-research'};
  const a=make('a','Explore supporting collection →');
  a.href=links[selected.source]??'records.html';
  if(selected.source==='archive'||selected.source==='recovered'){
   const {loadIndex}=await import('./league-record-mount.mjs');
   const match=(await loadIndex()).find(c=>c.id===selected.id);
   if(match){a.href=match.href;a.textContent='See ranking and evidence →'}
  }
  selectedPanel.append(a);
 }
 const buttons=Object.entries(modes).map(([key,label])=>{const button=make('button',label);button.type='button';button.addEventListener('click',()=>{mode=key;render()});nav.append(button);return [key,button]});
 const more=make('button','View all managers','ownership-more');more.type='button';more.addEventListener('click',()=>{expanded=!expanded;render();more.focus()});
 function render(){
 for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===mode));
 const board=ownershipLeaderboard(data,mode),leader=board[0],max=leader?.score||1;
 output.replaceChildren();
 const lead=make('div',undefined,'ownership-lead');lead.append(make('small',modes[mode]+' leader'),make('strong',leader.manager),make('b',String(leader.score)));output.append(lead);
 for(const row of board.slice(0,expanded?board.length:6)){
 const details=make('details',undefined,'ownership-row'),summary=make('summary');
 const identity=make('span',row.rank+'. '+row.manager,'ownership-name'),value=make('strong',String(row.score),'ownership-score'),track=make('span',undefined,'ownership-track'),fill=make('span');
 fill.style.width=(row.score/max*100)+'%';track.append(fill);track.setAttribute('aria-hidden','true');summary.append(identity,value,track);
 const records=row.records.filter(r=>mode==='overall'||(mode==='exclusive'?!r.shared:r.classification===mode));
 const list=make('ul',undefined,'ownership-records');
 for(const record of [...records].sort((a,b)=>a.title.localeCompare(b.title))){
 const li=make('li'),a=make('a',record.title+(record.shared?' · shared':''));
 a.href='?record='+encodeURIComponent(record.id)+'#selected-official-record';li.append(a);list.append(li);
 }
 details.append(summary,make('p',row.sole+' exclusive · '+row.shared+' shared overall','muted'),records.length?list:make('p','No records in this view.','muted'));output.append(details);
 }
 more.textContent=expanded?'Show top six':'View all '+board.length+' managers';more.setAttribute('aria-expanded',String(expanded));
 }
 root.replaceChildren(status,nav,output,more);if(selected)root.prepend(selectedPanel);render();if(selected){const fold=selectedPanel.closest('details');if(fold)fold.open=true;selectedPanel.focus();selectedPanel.scrollIntoView({block:'start'})}
 }catch(error){console.error('Unified ownership preview unavailable',error);root.replaceChildren(make('p','Combined ownership preview unavailable. Existing verified record collections remain accessible.','scope'))}
}
if(typeof document!=='undefined')mountUnifiedOwnership(document.getElementById('unified-ownership-preview'));
