// Shared, dependency-free research preview controller. No production data fallback.
const normalize=x=>String(x??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim();
const normOwner=x=>normalize(x)==='tom'?'Thommy':x;
export function filterRecords(data,{query='',family='',ownerType='manager',owner='',ownedOnly=false}={}){
 const terms=normalize(query).split(/\s+/).filter(Boolean);
 const profile=owner?data.profiles.find(p=>p.ownerType===ownerType&&normalize(p.owner)===normalize(normOwner(owner))):null;
 const marks=new Map((profile?.records??[]).map(r=>[r.id,r]));
 return data.records.filter(r=>{
  if(r.ownerType!==ownerType||family&&r.family!==family||owner&&!marks.has(r.id)||ownedOnly&&marks.get(r.id)?.rank!==1)return false;
  const hay=normalize([r.id,r.title,r.family,r.scope,...r.aliases,...r.holders.flatMap(h=>[h.owner,h.name,h.player]),profile?.name].join(' '));
  return terms.every(t=>hay.includes(t));
 }).map(r=>({record:r,personal:marks.get(r.id)??null}));
}
export function ownershipRows(data,type){return data.ownership.filter(o=>o.ownerType===type).sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));}
export function validatePreview(data){
 if(data?.schema!=='fellas-unified-record-book-preview-v1'||data.status!=='research-only-not-published'||!Array.isArray(data.records)||!Array.isArray(data.profiles)||!Array.isArray(data.ownership))throw Error('Invalid research preview data');
 if(new Set(data.records.map(r=>r.id)).size!==data.records.length)throw Error('Duplicate record definitions');
 return data;
}
export function mountRecordExplorer(root,raw,{initialOwner='',initialType='manager'}={}){
 const data=validatePreview(raw),doc=root.ownerDocument;
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const append=(parent,...nodes)=>{parent.append(...nodes);return parent};
 const field=(label,control)=>append(el('label',null,'ure-field'),el('span',label),control);
 const select=(label,choices)=>{const n=el('select');n.setAttribute('aria-label',label);for(const [value,name] of choices){const o=el('option',name);o.value=value;n.append(o)}return n};
 const state={query:'',family:'',ownerType:initialType,owner:normOwner(initialOwner),ownedOnly:false,page:1,showAllOwners:false};
 const banner=el('p','Research preview · Not published · Through '+data.latest.year+' Week '+data.latest.week,'ure-notice');
 const query=el('input');query.type='search';query.placeholder='Search records or record holders';query.setAttribute('aria-label','Search records');
 const type=select('Record ownership type',[['manager','Managers'],['player','NFL players']]);type.value=state.ownerType;
 const family=select('Record category',[['','All categories']]);
 const owner=select('Personal portfolio',[['','All owners']]);
 const owned=el('input');owned.type='checkbox';
 const tabs=el('div',null,'ure-type-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Browse record owners');
 const typeButtons=[['manager','Managers'],['player','NFL players']].map(([v,t])=>{const b=el('button',t);b.type='button';b.addEventListener('click',()=>{type.value=v;type.dispatchEvent(new Event('change'))});tabs.append(b);return [v,b]});
 const filterPanel=el('div',null,'ure-filter-panel');
 const filterToggle=el('button','Filters', 'ure-filter-toggle');filterToggle.type='button';filterToggle.setAttribute('aria-expanded','false');filterToggle.setAttribute('aria-controls','ure-extra-filters');filterPanel.id='ure-extra-filters';
 // Native selects remain accessible for keyboard users and existing integrations.
 filterPanel.append(field('Ownership type',type),field('Category',family),field('Portfolio',owner),field('Owned records only',owned));
 filterToggle.addEventListener('click',()=>{const open=filterToggle.getAttribute('aria-expanded')!=='true';filterToggle.setAttribute('aria-expanded',String(open));filterPanel.classList.toggle('ure-expanded',open)});
 const searchRow=append(el('div',null,'ure-search-row'),field('Search',query),filterToggle);
 const controls=append(el('div',null,'ure-controls'),searchRow,tabs,filterPanel);
 const categoryChips=el('div',null,'ure-chips');categoryChips.setAttribute('role','group');categoryChips.setAttribute('aria-label','Quick record categories');controls.append(categoryChips);
 const portfolioTabs=el('div',null,'ure-portfolio-tabs');portfolioTabs.setAttribute('role','group');portfolioTabs.setAttribute('aria-label','Portfolio view');
 const ownedTab=el('button','Owned records'),bestTab=el('button','Personal bests');for(const b of [ownedTab,bestTab]){b.type='button';portfolioTabs.append(b)}
 ownedTab.addEventListener('click',()=>{owned.checked=true;owned.dispatchEvent(new Event('change'))});bestTab.addEventListener('click',()=>{owned.checked=false;owned.dispatchEvent(new Event('change'))});
 const summary=el('p',null,'ure-summary');summary.setAttribute('role','status');
 const rankings=el('section',null,'ure-ranking'),results=el('section',null,'ure-results');
 const more=el('button','Show more records','ure-more');more.type='button';
 root.replaceChildren(banner,controls,rankings,portfolioTabs,summary,results,more);
 function choices(){
  const families=[...new Set(data.records.filter(r=>r.ownerType===state.ownerType).map(r=>r.family))].sort();
  family.replaceChildren(...[['','All categories'],...families.map(f=>[f,f])].map(([v,t])=>{const o=el('option',t);o.value=v;return o}));family.value=state.family;
  const people=data.profiles.filter(p=>p.ownerType===state.ownerType).sort((a,b)=>a.name.localeCompare(b.name));
  owner.replaceChildren(...[['','All owners'],...people.map(p=>[p.owner,p.name])].map(([v,t])=>{const o=el('option',t);o.value=v;return o}));owner.value=state.owner;
 }
 function render(){
  owned.disabled=!state.owner;if(!state.owner){owned.checked=false;state.ownedOnly=false}
  for(const [v,b] of typeButtons)b.setAttribute('aria-pressed',String(v===state.ownerType));
  categoryChips.replaceChildren(...Array.from(family.options).map(o=>{const b=el('button',o.textContent);b.type='button';b.setAttribute('aria-pressed',String(o.value===state.family));b.addEventListener('click',()=>{family.value=o.value;family.dispatchEvent(new Event('change'));[...categoryChips.children].find(n=>n.textContent===o.textContent)?.focus({preventScroll:true})});return b}));
  portfolioTabs.hidden=!state.owner;ownedTab.setAttribute('aria-pressed',String(state.ownedOnly));bestTab.setAttribute('aria-pressed',String(!state.ownedOnly));
  const matching=filterRecords(data,state);
  if(state.owner)matching.sort((a,b)=>a.personal.rank-b.personal.rank||a.record.title.localeCompare(b.record.title));
  const visible=matching.slice(0,state.page*24);
  rankings.replaceChildren(el('h2',state.owner?'Personal record portfolio':'Record ownership leaders'));
  const portfolio=data.profiles.find(p=>p.ownerType===state.ownerType&&p.owner===state.owner);
  if(portfolio){
   const o=data.ownership.find(o=>o.ownerType===portfolio.ownerType&&o.owner===portfolio.owner);
   rankings.append(el('p',portfolio.name+' · '+portfolio.owned+' owned records · '+portfolio.records.length+' ranked categories','ure-portfolio-name'));
   const metrics=el('div',null,'ure-portfolio-metrics');
   for(const [label,value] of [['Owned records',portfolio.owned],['Sole records',o?.sole??0],['Shared records',o?.shared??0],['Ownership rank',o?'#'+o.rank:'—']]){const m=el('div');append(m,el('strong',String(value)),el('span',label));metrics.append(m)}
   rankings.append(metrics);
   rankings.append(el('p','Personal bests are ranked against all eligible historical performances. Only rank #1 earns record ownership.','ure-explanation'));
  }
  else{
   const list=el('ol',null,'ure-leaders');
   const allOwners=ownershipRows(data,state.ownerType);
   for(const o of allOwners.slice(0,state.showAllOwners?allOwners.length:3)){const li=el('li');const b=el('button');b.type='button';b.setAttribute('aria-label',o.rank+'. '+o.name+' — '+o.owned+' records');append(b,el('span','#'+o.rank,'ure-owner-rank'),el('strong',o.name),el('span',o.owned+' records','ure-owner-count'));b.addEventListener('click',()=>{state.owner=o.owner;owner.value=o.owner;state.page=1;render()});li.append(b);list.append(li)}
   rankings.append(list);
   if(allOwners.length>3){const toggle=el('button',state.showAllOwners?'Show fewer owners':'Show all '+allOwners.length+' record owners','ure-owner-toggle');toggle.type='button';toggle.setAttribute('aria-expanded',String(state.showAllOwners));toggle.addEventListener('click',()=>{state.showAllOwners=!state.showAllOwners;render();rankings.querySelector('.ure-owner-toggle')?.focus()});rankings.append(toggle)}
  }
  summary.replaceChildren(el('strong',state.owner?(state.ownedOnly?'Owned records':'Personal bests'):'Explore records'),el('span',matching.length+' results · '+visible.length+' shown'));
  results.replaceChildren();
  for(const {record:r,personal:p} of visible){
   const card=el('details',null,'ure-record');
   const head=el('summary'),mark=p?.marks[0]??r.holders[0];
   const left=append(el('div',null,'ure-record-copy'),el('span',r.family,'ure-family'),el('strong',r.title));
   const context=p?'Personal best':[...new Set(r.holders.map(h=>h.name??h.owner))].join(', ');
   left.append(el('span',[context,mark.year,mark.week?'W'+mark.week:null].filter(Boolean).join(' · '),'ure-context'));
   const right=el('div',null,'ure-record-value');
   if(p)right.append(el('span','#'+p.rank,p.owned?'ure-rank ure-first':'ure-rank'));
   right.append(el('strong',new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(p?p.value:mark.value),'ure-number'),el('span',r.unit,'ure-unit'));
   append(head,left,right);card.append(head);
   const body=el('div',null,'ure-detail');append(body,el('p',r.scope),el('p',r.entries+' eligible performances'));
   if(p)body.append(el('p',p.owned?'Record holder':'Personal best: '+p.value+' '+r.unit));
   const list=el('ol');for(const h of (p?p.marks:r.leaders)){list.append(el('li','#'+h.rank+' · '+(h.name??h.owner)+' · '+h.value+' '+r.unit+[h.year,h.week?'Week '+h.week:null,h.player,h.manager?'Managed by '+h.manager:null,h.opponent?'vs '+h.opponent:null].filter(Boolean).map(x=>' · '+x).join('')))}body.append(list);card.append(body);results.append(card);
  }
  if(!visible.length)results.append(el('p','No matching records. Try another filter.'));
  more.hidden=visible.length>=matching.length;
 }
 function change(){state.page=1;render()}
 query.addEventListener('input',()=>{state.query=query.value;change()});
 type.addEventListener('change',()=>{state.ownerType=type.value;state.showAllOwners=false;state.family='';state.owner='';state.ownedOnly=false;owned.checked=false;choices();change()});
 family.addEventListener('change',()=>{state.family=family.value;change()});
 owner.addEventListener('change',()=>{state.owner=owner.value;change()});
 owned.addEventListener('change',()=>{state.ownedOnly=owned.checked;change()});
 more.addEventListener('click',()=>{state.page++;render()});
 choices();render();
 return {state,render};
}
