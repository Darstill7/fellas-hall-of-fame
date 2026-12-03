import {loadRecordRegistryPreview,previewManagerHref} from './record-registry-preview-loader.mjs';
import {loadLeagueData,loadManagerIdentity} from './league-data.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const byId=id=>document.getElementById(id);
const value=(v,u)=>Number(v).toLocaleString('en-US',{maximumFractionDigits:3})+(u==='%'?'%':' '+u);
const labels={positive:'Achievements',shame:'Hall of Shame',neutral:'Other records'};
export async function mountRecordHoldersPreview(){
 const {registry,view}=await loadRecordRegistryPreview();
 const [rosters,identity]=await Promise.all([loadLeagueData('currentRosters'),loadManagerIdentity()]);
 const display=n=>identity.label(n)??n;
 const names=view.leaderboard().map(r=>r.manager),active=new Set(rosters.teams.map(t=>display(t.manager)));
 const nameFor=n=>n?names.find(x=>display(x)===display(n)):undefined;
 const href=n=>previewManagerHref(display(n));
 const link=(n,text)=>{const a=el('a',text??display(n));a.href=href(n);return a};
 const notice=el('p','Development preview — not published. '+view.categoryCount+' proposed unique categories · '+view.asOf,'note');
 byId('manager-record-finder').prepend(notice);
 // Hide legacy and specialty ownership sections in preview so overlapping totals cannot be mistaken for unified results.
 for(const selector of ['.legacy-record-disclosure','#new-verified-records','#opponent-scoring','#verified-streak-records','.scope-guide']){
  for(const n of document.querySelectorAll(selector))n.hidden=true;
 }
 // A featured record is selected by definition, never by a frozen holder or score.
 const feature=document.querySelector('.records-feature');
 if(feature){
  const c=view.category('career-weekly-highs');
  if(c?.holders.length&&c.leaders[0]){
   feature.querySelector('.records-feature-meta').replaceChildren(el('span','FEATURED RECORD'),el('span','SCORING / CAREER'));
   feature.querySelector('.records-feature-number').textContent=value(c.leaders[0].value,c.unit);
   feature.querySelector('h2').textContent=c.label;
   const holder=feature.querySelector('.records-feature-holder');
   const names=c.holders.map(display);
   holder.replaceChildren(el('span',names.length===1?names[0][0]:'=', 'records-feature-monogram'),el('strong',names.join(' / ')));
   const action=feature.querySelector('.records-feature-link');
   action.href='#registry-'+c.id;action.textContent='Explore ranked evidence →';
   action.onclick=()=>{family='All';query.value='';drawCatalog();byId('complete-record-index').querySelector('details').open=true};
   feature.querySelector('.records-feature-foot').textContent='Proposed career record · '+view.asOf;
  }else feature.hidden=true;
 }
 for(const a of document.querySelectorAll('a[href="#streaks-title"],a[href="#opponent-scoring"],a[href="#new-verified-records"],a[href="#verified-streak-records"]'))a.hidden=true;
 for(const n of document.querySelectorAll('.record-compare-lead,.record-compare-method'))n.textContent='Compare '+view.categoryCount+' proposed unique categories. Shared records count once for each holder; this is not a manager power ranking.';
 const searchLabel=document.querySelector('label[for="record-category-query"]');if(searchLabel)searchLabel.textContent='Search '+view.categoryCount+' proposed categories';
 const archiveLabel=document.querySelector('#complete-record-index summary small');if(archiveLabel)archiveLabel.textContent='DEVELOPMENT PREVIEW / '+view.categoryCount+' CATEGORIES';
 const chapter=document.querySelector('a[href="#complete-record-index"] strong');if(chapter)chapter.textContent='All '+view.categoryCount+' proposed categories';
 let selected=nameFor(new URLSearchParams(location.search).get('manager'))??names.find(n=>active.has(display(n)))??names[0];
 const chooser=byId('record-manager-choices'),former=byId('record-former-manager'),results=byId('record-manager-results');
 function choose(n){selected=n;const url=new URL(location.href);url.searchParams.set('manager',display(n));history.replaceState(null,'',url);drawFinder()}
 function drawFinder(){
  chooser.replaceChildren();former.replaceChildren(el('option','Former managers'));former.firstChild.value='';
  for(const n of names){
   if(active.has(display(n))){const b=el('button',display(n),'record-manager-choice');b.type='button';b.setAttribute('aria-pressed',String(n===selected));b.onclick=()=>choose(n);chooser.append(b)}
   else {const opt=el('option',display(n));opt.value=n;former.append(opt)}
  }
  former.value=active.has(display(selected))?'':selected;former.onchange=()=>{if(former.value)choose(former.value)};
  const owned=view.owned(selected);
  byId('record-manager-selected').textContent=display(selected)+' · '+owned.length+' proposed records';
  results.replaceChildren();
  for(const kind of Object.keys(labels)){
   const records=owned.filter(r=>r.classification===kind),section=el('section',undefined,'record-finder-section');
   section.append(el('h3',labels[kind]+' · '+records.length));
   const grid=el('div',undefined,'record-finder-results');
   for(const r of records){const a=el('a',undefined,'record-finder-result');a.href='#registry-'+r.id;a.onclick=()=>{family='All';query.value='';drawCatalog();byId('complete-record-index').querySelector('details').open=true};a.append(el('span',r.label,'record-finder-record'),el('strong',value(r.value,r.unit),'record-finder-value'));grid.append(a)}
   if(!records.length)grid.append(el('p','No category lead.','muted'));section.append(grid);results.append(section);
  }
  results.append(link(selected,'Explore full manager portfolio →'));
 }
 const list=byId('record-leaders'),other=byId('record-other');list.replaceChildren();other.replaceChildren();
 for(const r of view.leaderboard()){
  const a=link(r.manager);a.textContent='';a.className='leader-card';
  a.append(el('h3',display(r.manager)+(active.has(display(r.manager))?'':' · Former manager')),el('span',r.total+' proposed records','count'),el('small',r.positive+' achievements · '+r.shame+' shame · '+r.neutral+' other'));
  (r.total?list:other).append(a);
 }
 byId('leader-other').hidden=!other.children.length;
 byId('record-count-summary').textContent=view.categoryCount+' proposed unique categories · '+view.asOf+' · preview only';
 const left=byId('record-compare-left'),right=byId('record-compare-right'),comparison=byId('record-compare-results');
 for(const select of [left,right]){select.replaceChildren();for(const n of names){const o=el('option',display(n));o.value=n;select.append(o)}}
 left.value=selected;right.value=names.find(n=>n!==selected);
 function drawCompare(){
  comparison.replaceChildren();if(left.value===right.value){comparison.append(el('p','Choose two different managers.'));return}
  const c=view.compare(left.value,right.value);
  comparison.append(el('p',display(left.value)+' '+c.leftTotal+' · '+c.shared.length+' shared · '+display(right.value)+' '+c.rightTotal));
  for(const [title,rows] of [[display(left.value)+' only',c.leftOnly],['Shared',c.shared],[display(right.value)+' only',c.rightOnly]]){const section=el('section');section.append(el('h3',title+' · '+rows.length));for(const r of rows)section.append(el('p',r.label+' · '+value(r.value,r.unit)));comparison.append(section)}
 }
 left.onchange=drawCompare;right.onchange=drawCompare;
 const query=byId('record-category-query'),nav=byId('record-family-nav'),host=byId('expanded-record-categories');
 let family='All';const families=['All',...new Set(registry.categories.map(c=>c.family))];
 function drawCatalog(){
  host.replaceChildren();const words=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const cats=registry.categories.filter(c=>(family==='All'||c.family===family)&&words.every(w=>[c.label,c.family,c.id,...c.holders.map(display)].join(' ').toLowerCase().includes(w)));
  byId('record-category-results-count').textContent='Showing '+cats.length+' of '+view.categoryCount+' proposed categories';
  for(const c of cats){
   const card=el('article',undefined,'category-card');card.id='registry-'+c.id;card.append(el('h3',c.label));
   if(c.leaders.length){card.append(el('div',value(c.leaders[0].value,c.unit),'category-meta'));const owners=el('div',undefined,'category-owners');for(const n of c.holders)owners.append(link(n));card.append(owners)}
   const d=el('details');d.append(el('summary','Ranked evidence · '+c.leaders.length+' displayed of '+c.entries));
   for(const r of c.leaders){const p=el('p',r.rank+'. '+r.owners.map(display).join(' / ')+' · '+value(r.value,c.unit)+(r.year?' · '+r.year:''));d.append(p)}
   card.append(d);host.append(card);
  }
  for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.family===family));
 }
 nav.replaceChildren();for(const f of families){const b=el('button',f);b.type='button';b.dataset.family=f;b.onclick=()=>{family=f;drawCatalog()};nav.append(b)}
 query.oninput=drawCatalog;drawFinder();drawCompare();drawCatalog();
 const anchor=location.hash.slice(1);if(anchor.startsWith('registry-')&&byId(anchor)){byId('complete-record-index').querySelector('details').open=true;byId(anchor).scrollIntoView({block:'start'})}
}
