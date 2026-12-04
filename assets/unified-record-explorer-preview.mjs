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
 const controls=append(el('div',null,'ure-controls'),field('Search',query),field('Ownership type',type),field('Category',family),field('Portfolio',owner),field('Owned records only',owned));
 const summary=el('p',null,'ure-summary');summary.setAttribute('role','status');
 const rankings=el('section',null,'ure-ranking'),results=el('section',null,'ure-results');
 const more=el('button','Show more records','ure-more');more.type='button';
 root.replaceChildren(banner,controls,rankings,summary,results,more);
 function choices(){
  const families=[...new Set(data.records.filter(r=>r.ownerType===state.ownerType).map(r=>r.family))].sort();
  family.replaceChildren(...[['','All categories'],...families.map(f=>[f,f])].map(([v,t])=>{const o=el('option',t);o.value=v;return o}));family.value=state.family;
  const people=data.profiles.filter(p=>p.ownerType===state.ownerType).sort((a,b)=>a.name.localeCompare(b.name));
  owner.replaceChildren(...[['','All owners'],...people.map(p=>[p.owner,p.name])].map(([v,t])=>{const o=el('option',t);o.value=v;return o}));owner.value=state.owner;
 }
 function render(){
  owned.disabled=!state.owner;if(!state.owner){owned.checked=false;state.ownedOnly=false}
  const matching=filterRecords(data,state),visible=matching.slice(0,state.page*24);
  rankings.replaceChildren(el('h2',state.owner?'Personal record portfolio':'Record ownership leaders'));
  const portfolio=data.profiles.find(p=>p.ownerType===state.ownerType&&p.owner===state.owner);
  if(portfolio){
   const o=data.ownership.find(o=>o.ownerType===portfolio.ownerType&&o.owner===portfolio.owner);
   rankings.append(el('p',portfolio.name+' · '+portfolio.owned+' owned records · '+portfolio.records.length+' ranked categories'));
   const metrics=el('div',null,'ure-portfolio-metrics');
   for(const [label,value] of [['Sole records',o?.sole??0],['Shared records',o?.shared??0],['Ownership rank',o?'#'+o.rank:'—']]){const m=el('div');append(m,el('strong',String(value)),el('span',label));metrics.append(m)}
   rankings.append(metrics);
   rankings.append(el('p','Personal bests are ranked against all eligible historical performances. Only rank #1 earns record ownership.','ure-explanation'));
  }
  else{
   const list=el('ol',null,'ure-leaders');
   const allOwners=ownershipRows(data,state.ownerType);
   for(const o of allOwners.slice(0,state.showAllOwners?allOwners.length:3)){const li=el('li');const b=el('button',o.rank+'. '+o.name+' — '+o.owned+' records');b.type='button';b.addEventListener('click',()=>{state.owner=o.owner;owner.value=o.owner;state.page=1;render()});li.append(b);list.append(li)}
   rankings.append(list);
   if(allOwners.length>3){const toggle=el('button',state.showAllOwners?'Show fewer owners':'Show all '+allOwners.length+' record owners','ure-owner-toggle');toggle.type='button';toggle.setAttribute('aria-expanded',String(state.showAllOwners));toggle.addEventListener('click',()=>{state.showAllOwners=!state.showAllOwners;render();rankings.querySelector('.ure-owner-toggle')?.focus()});rankings.append(toggle)}
  }
  summary.textContent=matching.length+' matching records · Showing '+visible.length;
  results.replaceChildren();
  for(const {record:r,personal:p} of visible){
   const card=el('details',null,'ure-record');
   const head=el('summary');append(head,el('span',r.family,'ure-family'),el('strong',r.title),el('span',p?'Personal rank #'+p.rank+' · '+p.value+' '+r.unit:r.holders[0].value+' '+r.unit+' · '+[...new Set(r.holders.map(h=>h.name??h.owner))].join(', '),'ure-mark'));card.append(head);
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
