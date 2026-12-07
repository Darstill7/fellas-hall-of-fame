import {recordDisplayTitle,managerRecordContext} from './record-display-language.mjs';
// Scoped Record Book preview; no official ownership mutation.
export const familyLabel=c=>c.family==='transaction'?'Historical transactions':c.family==='waiver-production'?'Post-waiver production':c.family==='lineup'?'Lineup hindsight':c.id.startsWith('faab-')?'Waivers & FAAB':c.id.startsWith('keeper-')?'Keeper production':c.id.startsWith('draft-')?'Draft peer returns':c.family==='championship-keeper'?'Championship lineups':'Positional scoring';
const norm=s=>String(s??'').trim().toLowerCase();
export function validateScopedPreview(data,certified,{historical=false}={}){
 const count=historical?45:140,schema=historical?'fellas-central-historical-research-preview-v1':'fellas-central-scoped-record-preview-v1',publication=historical?'historical-research-preview':'scoped-preview';
 if(data?.schema!==schema||data.status!=='development-preview-not-published'||data.officialOwnershipCredits!==0||data.categoryCount!==count||data.categories?.length!==count)throw Error('Invalid scoped preview');
 for(const k of ['year','throughWeek','regularMatchups','completeScoringWeeks'])if(!Number.isInteger(data.coverage?.[k])||data.coverage[k]!==certified?.coverage?.[k])throw Error('Scoped preview coverage mismatch');
 const ids=new Set();
 for(const c of data.categories){
  if(!c.id||ids.has(c.id)||!c.title||!c.scope||!c.unit||!Number.isFinite(c.value)||!['high','low'].includes(c.direction)||c.ownershipEligible!==false||c.publication!==publication||!Number.isInteger(c.entries)||c.entries<1||!c.personalBests?.length||!c.holders?.length)throw Error('Invalid scoped category '+c.id);
  ids.add(c.id);const names=new Set();let rank=0,previous;
  for(const [i,r] of c.personalBests.entries()){
   if(!r.manager||names.has(r.manager)||!Number.isFinite(r.value)||(i&&(c.direction==='high'?r.value>previous:r.value<previous)))throw Error('Invalid scoped ranking '+c.id);
   names.add(r.manager);if(i===0||r.value!==previous)rank=i+1;if(rank!==r.rank)throw Error('Invalid competition rank '+c.id);previous=r.value;
  }
  if(c.value!==c.personalBests[0].value||JSON.stringify([...c.holders].sort())!==JSON.stringify(c.personalBests.filter(r=>r.rank===1).map(r=>r.manager).sort()))throw Error('Scoped holder mismatch '+c.id);
 }
 if(historical){for(const [family,n] of Object.entries({'transaction':24,'waiver-production':5,'lineup':16}))if(data.familyCounts?.[family]!==n||data.categories.filter(c=>c.family===family).length!==n)throw Error('Historical research family mismatch');if(data.ownership)throw Error('Historical research cannot award ownership');return data;}
 const o=data.ownership;if(o?.schema!=='fellas-scoped-ownership-preview-v1'||o.officialOwnershipCreditsAdded!==0||o.officialCategoryCount!==154||o.scopedCategoryCount!==140||!Array.isArray(o.rows)||o.rows.reduce((n,r)=>n+r.scopedTotal,0)!==o.scopedCredits)throw Error('Invalid scoped ownership comparison');
 return data;
}
export function filterScopedRecords(categories,{query='',family='',manager='',mode='holders'}={}){
 const terms=norm(query).split(/\s+/).filter(Boolean);
 return categories.filter(c=>(!family||familyLabel(c)===family)&&(!manager||(mode==='portfolio'?c.personalBests.some(r=>r.manager===manager):c.holders.includes(manager)))&&terms.every(t=>norm([recordDisplayTitle(c),c.title,c.scope,c.id,familyLabel(c),...c.holders].join(' ')).includes(t)));
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function mountScopedPreview(host,data){
 if(!host||host.dataset.mounted)return;host.dataset.mounted='yes';
 const coverage=el('p',data.categoryCount+' records · Through '+data.coverage.year+' Week '+data.coverage.throughWeek,'rb30-status');
 const status=el('p',null,'rb30-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const controls=el('div',null,'rb30-controls');
 const search=el('input');search.type='search';search.id='scoped-search';search.placeholder='Search records, holders or rules';
 const family=el('select');family.id='scoped-family';family.append(new Option('All families',''));for(const v of [...new Set(data.categories.map(familyLabel))].sort())family.append(new Option(v,v));
 const manager=el('select');manager.id='scoped-manager';manager.append(new Option('All managers',''));for(const v of [...new Set(data.categories.flatMap(c=>c.personalBests.map(r=>r.manager)))].sort())manager.append(new Option(v,v));
 const mode=el('select');mode.id='scoped-mode';mode.append(new Option('Records held','holders'),new Option('Manager portfolio','portfolio'));
 for(const [label,input] of [['Search',search],['Record family',family],['Manager',manager],['Manager view',mode]]){const field=el('div'),l=el('label',label);l.htmlFor=input.id;field.append(l,input);controls.append(field)}
 const results=el('div',null,'rb30-results'),more=el('button','Show more','rb30-more');more.type='button';let limit=12;
 const view=el('select');view.id='scoped-layout';view.append(new Option('Cards','cards'),new Option('Compact list','compact'));
 const viewLabel=el('label','Layout');viewLabel.htmlFor=view.id;const viewField=el('div',null,'record-layout-field');viewField.append(viewLabel,view);
 const bar=el('div',null,'record-results-bar');bar.append(status,viewField);
 const params=new URL(location.href).searchParams;
 for(const [key,input] of [['q',search],['family',family],['manager',manager],['mode',mode],['layout',view]]){if(params.has(key)){const v=params.get(key);if(input===search||[...input.options].some(o=>o.value===v))input.value=v;}}
 const recordId=params.get('record');let selected=recordId;
 if(selected&&data.categories.some(c=>c.id===selected)){search.value='';family.value='';manager.value='';mode.value='holders';limit=Math.max(12,data.categories.findIndex(c=>c.id===selected)+1)}
 function persist(){const url=new URL(location.href);for(const [key,v] of [['q',search.value.trim()],['family',family.value],['manager',manager.value],['mode',mode.value==='holders'?'':mode.value],['layout',view.value==='cards'?'':view.value],['record',selected]]){if(v)url.searchParams.set(key,v);else url.searchParams.delete(key)}history.replaceState(null,'',url)}
 function recordLink(id){const a=el('a','Link to record','record-share-link');const url=new URL(location.href);url.search='';url.searchParams.set('record',id);a.href=url.href;return a}
 view.addEventListener('change',()=>{results.dataset.layout=view.value;persist()});
 function paint(){
  const rows=filterScopedRecords(data.categories,{query:search.value,family:family.value,manager:manager.value,mode:mode.value});
  status.textContent='Showing '+Math.min(limit,rows.length)+' of '+rows.length+' matching records';results.replaceChildren();results.dataset.layout=view.value;
  for(const c of rows.slice(0,limit)){
   const card=el('article',null,'rb30-result');card.dataset.scopedRecord=c.id;if(c.id===selected)card.classList.add('record-selected');
   const scope=el('details',null,'record-qualification');scope.append(el('summary','Eligibility & sample'),el('p',c.scope),el('small',c.entries+' qualifying observations'));
   const ranking=el('details');ranking.append(el('summary','Manager rankings ('+c.personalBests.length+')'));
   const list=el('ol',null,'rb30-ranking-list');
   for(const r of c.personalBests){const item=el('li'),copy=el('div');copy.append(el('strong',r.manager),el('small',r.rank===1?'Scoped record holder':fmt(Math.abs(c.value-r.value))+' '+c.unit+' from record'));item.append(el('span','#'+r.rank),copy,el('strong',fmt(r.value)));if(r.manager===manager.value)item.classList.add('rb30-ranking-selected');list.append(item)}
   ranking.append(list);
   const title=el('h2',recordDisplayTitle(c));title.className='scoped-record-title';
   const mark=el('div',null,'record-mark');mark.append(el('strong',fmt(c.value)),el('small',c.unit));
   const holder=el('div',null,'record-holder');holder.append(el('small',c.holders.length>1?'Shared record':'Record holder'),el('strong',c.holders.join(' · ')));
   const context=managerRecordContext(c);if(context)holder.append(el('small',context,'record-context'));
   const head=el('div',null,'record-card-head');head.append(el('small',familyLabel(c),'record-kicker'),title);
   card.append(head,mark,holder,scope,ranking,recordLink(c.id));if(c.id===selected)ranking.open=true;
   if(manager.value&&mode.value==='portfolio'){const own=c.personalBests.find(r=>r.manager===manager.value);if(own)card.append(el('p',own.manager+': #'+own.rank+' · '+fmt(own.value)+' '+c.unit,'rb30-status'))}
   results.append(card);
  }
  if(!rows.length)results.append(el('p','No matching records. Try changing your filters.'));
  more.hidden=rows.length<=limit;more.textContent='Show '+Math.min(12,Math.max(0,rows.length-limit))+' more records';
 }
 for(const input of [search,family,manager,mode])input.addEventListener(input===search?'input':'change',()=>{limit=12;selected=null;paint();persist()});
 more.addEventListener('click',()=>{const old=limit;limit+=12;paint();const next=results.children[old];if(next){next.tabIndex=-1;next.focus()}});
 if(data.ownership){
 const board=el('details');board.append(el('summary','Compare official and scoped ownership standings'));
 const table=el('table',null,'scoped-ownership-table'),head=el('thead'),hr=el('tr');
 for(const label of ['Manager','Official records','Scoped records','Scoped rank']){const th=el('th',label);th.scope='col';hr.append(th)}head.append(hr);table.append(head);
 const body=el('tbody');
 for(const r of data.ownership.rows){const tr=el('tr');for(const v of [r.manager,r.officialTotal,r.scopedTotal,r.scopedRank])tr.append(el('td',String(v)));body.append(tr)}table.append(body);
 board.append(el('p','Separate standings, not additive official credits. Tied holders each receive one scoped credit. Historical eligibility varies.'),table);
 host.append(coverage,board);
 }else host.append(coverage);
 host.append(controls,bar,results,more);paint();if(selected){const card=[...results.children].find(c=>c.dataset.scopedRecord===selected);if(card){card.tabIndex=-1;card.focus();card.scrollIntoView({block:'start'})}}
}
