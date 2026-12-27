import {mountDesignShell} from './fellas-design-v31.mjs';
import {fellasLeague,normalizeManager} from './league-config.mjs';
// Production app shell; secondary pages opt in through app=1.
const root=new URL('../',import.meta.url);
const tabs=[['team','My Team','home-app-preview.html#main','M3 10 12 3l9 7v10h-6v-6H9v6H3z'],['league','League','home-app-preview.html#league','M4 20V10m8 10V4m8 16V7'],['managers','Managers','managers/?app=1','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8 3 4 4'],['news','News','home-app-preview.html#news','M4 4h16v16H4zM8 8h8M8 12h8M8 16h5'],['more','More','home-app-preview.html#more','M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z']];
const primaryTabs=[['home','Home','index.html#main','M3 10 12 3l9 7v10h-6v-6H9v6H3z'],['team','My Team','index.html#my-team-section','M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z'],['league','League','index.html#league','M4 20V10m8 10V4m8 16V7'],['records','Legacy','analytics/records.html?app=1','M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v6m-5 0h10'],['more','More','index.html#more','M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z']];
export function primarySectionFor(path,hash=''){if(['','index.html'].includes(path))return ({'#my-team-section':'team','#my-team':'team','#league':'league','#league-scores':'league','#standings-heading':'league','#matchups-heading':'league','#more':'more'})[hash]||'home';if(path==='seasons/unified-record-book.html'||/^labs\/(record-book-release|scoped-record|player-record|player-directory|historical-research)-preview\.html$/.test(path)||path==='managers/record-books.html'||path.startsWith('hall/')||path==='analytics/playoff-history.html'||path==='analytics/expanded-records.html'||/^analytics\/record(?:s|-[^/]+)\.html$/.test(path))return 'records';if(path==='managers/'||path==='managers/index.html'||path==='seasons/2026.html'||path==='analytics/sportscenter.html'||path==='analytics/playoff-race.html')return 'league';if(path.startsWith('managers/'))return 'team';if(path.startsWith('rivalries/')||path.startsWith('seasons/')||['analytics/rivalry-war-room.html','analytics/rivalries.html','analytics/schedule-matrix.html'].includes(path))return 'league';if(/^(weekly-shitter|tuesday-hangover|shitter)\//.test(path))return 'home';return 'more'}
export function sectionFor(path,hash=''){if(['','index.html','home-app-preview.html'].includes(path))return ({'#league':'league','#news':'news','#more':'more'})[hash]||'team';if(path.startsWith('managers/'))return path.includes('record-books')?'more':'managers';if(/^(weekly-shitter|tuesday-hangover)\//.test(path))return 'news';if(path==='seasons/2026.html')return 'league';return 'more'}

// Keep adjacent archives one tap apart, without replacing their filters or deep links.
const chapters=[
 [['Managers','managers/'],['Report cards','analytics/manager-report-cards.html'],['GM preview','analytics/gm-report.html'],['Ratings','analytics/power-ratings.html'],['Rivalries','analytics/rivalries.html']],
 [['Drafts','analytics/drafts.html'],['Value 2.0','analytics/draft-value-2.html'],['Analysis','analytics/draft-intelligence.html'],['Trades','analytics/trade-museum.html'],['Keepers','analytics/keeper-tracker.html'],['Offseason','analytics/offseason.html']],
 [['Records','analytics/records.html'],['Holders','analytics/record-holders.html'],['Managers','analytics/expanded-records.html'],['Players','labs/player-record-preview.html']],
 [['Seasons','seasons/'],['2026','seasons/2026.html'],['Origins','seasons/espn-origins.html'],['Schedule','analytics/schedule-matrix.html']],
 [['Hall of Fame','hall/'],['Playoffs','analytics/playoff-history.html'],['Champions','hall/championship-stories.html'],['Player Hall','hall/players.html']]
];
function addChapters(path){
 const rivalry=path.startsWith('rivalries/')||path==='analytics/rivalry-war-room.html';
 const here=rivalry?'analytics/rivalries.html':path.replace(/\/index\.html$/,'/');
 const group=chapters.find(items=>items.some(([,href])=>href===here));
 if(!group)return;
 const start=document.querySelector('main')||document.querySelector('header.top');
 if(!start)return;
 const bar=document.createElement('div');bar.className='league-chapters';
 const menu=document.createElement('nav');menu.setAttribute('aria-label','Related pages');
 const back=document.createElement('a');back.className='franchise-return';back.hidden=true;
 const context=new URL(location.href).searchParams.get('manager');
 const picker=document.querySelector('#report-manager-select, #manager');
 const previous=document.referrer?new URL(document.referrer):null;
 const fromProfile=previous?.origin===root.origin&&previous.pathname===new URL('managers/profile.html',root).pathname?previous.searchParams.get('manager'):null;
 function sync(){
  const owner=normalizeManager(picker?.value&&picker.value!=='all'?picker.value:context||fromProfile||'');
  const known=fellasLeague.managers.includes(owner);
  back.hidden=!known;
  if(known){
   back.href=new URL('managers/profile.html?manager='+encodeURIComponent(owner)+(group===chapters[1]?'#gm':here==='analytics/rivalries.html'?'#rivals':'#overview'),root);
   back.textContent='← '+owner+'’s profile';
  }
  for(const a of menu.children){
   const target=new URL(a.dataset.route,root);
   if(known&&a.dataset.route==='analytics/gm-report.html')target.hash='gm='+encodeURIComponent(owner);
   if(known&&['analytics/trade-museum.html','analytics/keeper-tracker.html','analytics/manager-report-cards.html'].includes(a.dataset.route))target.searchParams.set('manager',owner);
   a.href=target.href;
  }
 }
 for(const [label,href] of group){
  const a=document.createElement('a');a.textContent=label;a.dataset.route=href;
  if(href===here)a.setAttribute('aria-current','page');
  menu.append(a);
 }
 if(group===chapters[1]){
  const office=document.createElement('a');
  office.className='franchise-return';
  office.href=new URL('analytics/front-office.html',root).href;
  office.textContent='← Front Office';
  bar.append(office);
 }
 bar.append(back,menu);start.before(bar);sync();
 picker?.addEventListener('change',sync);
 window.addEventListener('pageshow',sync);
}

if(typeof document!=='undefined'){
 const relative=location.pathname.slice(root.pathname.length),isPreview=relative==='home-app-preview.html',isProductionHome=relative===''||relative==='index.html',isHome=isPreview||isProductionHome;
 if(!document.querySelector('.fellas-app-nav')){
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('assets/app-shell-v34.css',root);document.head.append(css);document.body.classList.add('fellas-app-mode');
 const modern=!isPreview&&new URL(location.href).searchParams.get('shell')!=='preview';
 if(modern)document.body.classList.add('fellas-universal-shell');
 if(modern){
  const view=isProductionHome?'league':relative==='managers/profile.html'?'profile':/^(analytics|managers|seasons|labs|hall|rivalries)\//.test(relative)?'archive':'';
  if(view)document.body.dataset.view=view;
  // The report already has its own six local tabs.
  if(relative!=='analytics/gm-report.html')addChapters(relative);
 }
 if(modern&&(isProductionHome||['analytics/front-office.html','analytics/gm-report.html','analytics/find.html','analytics/records.html','analytics/record-holders.html','analytics/draft-intelligence.html','analytics/drafts.html','analytics/trade-museum.html'].includes(relative)))document.body.classList.add('fellas-desktop-shell');
 const nav=document.createElement('nav');nav.className='fellas-app-nav';nav.setAttribute('aria-label','Primary app navigation');
 const ns='http://www.w3.org/2000/svg';for(const [key,label,target,d] of (modern?primaryTabs:tabs)){const a=document.createElement('a');a.dataset.appTab=key;a.href=modern?new URL(target,root).href:target.startsWith('home-app-preview.html#')?(isHome?target.slice(target.indexOf('#')):new URL('home-app-preview.html'+target.slice(target.indexOf('#')),root).href):new URL(target,root).href;if(!modern&&!target.startsWith('home-app-preview.html#')){const u=new URL(a.href);u.searchParams.set('shell','preview');a.href=u.href}const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p);const span=document.createElement('span');span.textContent=label;a.append(svg,span);nav.append(a)}
 // Only the explicitly stored franchise preference travels between surfaces.
 const isResearchPage=relative.startsWith('labs/')&&primarySectionFor(relative)==='records';
 let researchReady=isResearchPage;const syncLegacy=()=>{if(!modern)return;const a=nav.querySelector('[data-app-tab="records"]');if(!a)return;const u=new URL(researchReady?'labs/record-book-release-preview.html?app=1':'analytics/records.html?app=1',root);try{const name=normalizeManager(localStorage.getItem(fellasLeague.preferenceKey)||'');if(fellasLeague.managers.includes(name))u.searchParams.set('manager',name)}catch{}a.href=u.href};
 syncLegacy();
 // Do not fetch the research bundle on every unrelated page. The official archive is the safe gateway; research pages can return directly to their hub.
 if(modern&&relative==='analytics/records.html')import('./league-data.mjs').then(m=>m.loadLeagueData('nextMajorResearchBundle')).then(()=>{researchReady=true;syncLegacy()}).catch(()=>{});window.addEventListener('storage',syncLegacy);window.addEventListener('pageshow',syncLegacy);document.addEventListener('change',e=>{if(e.target?.id==='my-manager')queueMicrotask(syncLegacy)});
 // Hide only explicitly identified duplicate global menus on mobile.
 if(modern)for(const menu of document.querySelectorAll('nav')){if(menu.classList.contains('bottom-nav')||menu.classList.contains('profile-crumbs'))continue;const links=[...menu.querySelectorAll('a[href]')];const label=menu.getAttribute('aria-label')||'';if(/^(Main|Main navigation|Records navigation|Manager directory navigation|Season archive navigation)$/i.test(label)&&links.some(a=>a.textContent.trim()==='Home')&&links.length>=4)menu.dataset.globalNavDuplicate='';}
 if(modern)for(const fold of document.querySelectorAll('header details.compact-secondary-nav')){const links=[...fold.querySelectorAll('a[href]')];if(links.length&&links.every(a=>a.closest('nav[data-global-nav-duplicate]')))fold.dataset.globalNavDuplicate='';}
 // Label scrollable table regions for keyboard users without adding tab stops to fitting tables.
 if(modern){
 const tables=[...document.querySelectorAll('main :is(.table-wrap,.tablewrap,.records-table-wrap)')].filter(el=>el.querySelector('table'));
 const owned=new WeakSet();
 const syncTables=()=>{for(const el of tables){const overflow=el.scrollWidth>el.clientWidth+2;if(overflow&&!el.hasAttribute('tabindex')){el.tabIndex=0;owned.add(el)}else if(!overflow&&owned.has(el)){el.removeAttribute('tabindex');owned.delete(el)}if(!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')){const caption=el.querySelector('caption')?.textContent.trim();const heading=el.closest('section')?.querySelector('h2,h3')?.textContent.trim();el.setAttribute('aria-label',caption||heading||'Scrollable statistics table');if(!el.hasAttribute('role'))el.setAttribute('role','region')}}};
 syncTables();window.addEventListener('resize',syncTables,{passive:true});
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(syncTables);for(const el of tables){observer.observe(el);observer.observe(el.querySelector('table'))}}
 }
 // Leave primary tab order and the five phone targets intact.
 if(modern&&document.body.classList.contains('fellas-desktop-shell')&&!isProductionHome){
  const tools=document.createElement('nav');
  tools.className='league-shortcuts';
  tools.setAttribute('aria-label','Quick access');
  for(const [label,path] of [['Search','analytics/find.html'],['Front Office','analytics/front-office.html'],['Scores','index.html#league-scores']]){
   const a=document.createElement('a');
   a.textContent=label;
   a.href=new URL(path,root).href;
   if(relative===path)a.setAttribute('aria-current','page');
   tools.append(a);
  }
  document.body.append(tools);
 }
 const existing=document.querySelector('.bottom-nav');if(existing)existing.replaceWith(nav);else document.body.append(nav);
 if(modern)mountDesignShell(document,nav,relative);
 const update=()=>{const current=modern?primarySectionFor(relative,location.hash):sectionFor(relative,location.hash);for(const a of nav.querySelectorAll('a')){if(a.dataset.appTab===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}};update();addEventListener('hashchange',update);
 if(modern&&isProductionHome)nav.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||e.button!==0||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const u=new URL(a.href);if(!['index.html',''].includes(u.pathname.slice(root.pathname.length)))return;e.preventDefault();const target=new URL(location.href);target.hash=u.hash;if(location.hash!==target.hash)location.hash=target.hash;else dispatchEvent(new HashChangeEvent('hashchange'));if(document.body.classList.contains('league-hq-v40')){window.scrollTo({top:0,behavior:'instant'});const heading=document.querySelector('.edition h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}else document.getElementById(u.hash.slice(1))?.scrollIntoView({block:'start'});});
 const supported=new Set(["managers/stew/","managers/stew/index.html","managers/tom/","managers/tom/index.html","managers/mitch/","managers/mitch/index.html","managers/jmid/","managers/jmid/index.html","managers/scott/","managers/scott/index.html","managers/stover/","managers/stover/index.html","managers/kuhl/","managers/kuhl/index.html","managers/tony/","managers/tony/index.html","managers/birch/","managers/birch/index.html",'seasons/2026.html','managers/','managers/index.html','managers/stilly/','managers/stilly/index.html','analytics/records.html','analytics/record-holders.html','managers/record-books.html','analytics/trade-museum.html','tuesday-hangover/','tuesday-hangover/index.html','weekly-shitter/','weekly-shitter/index.html','hall/','hall/index.html','hall/championship-stories.html','seasons/','seasons/index.html','analytics/rivalry-war-room.html','analytics/playoff-race.html','analytics/sportscenter.html','labs/record-book-release-preview.html','labs/scoped-record-preview.html','labs/player-record-preview.html','labs/player-directory-preview.html','labs/historical-research-preview.html']);
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a||a.closest('.fellas-app-nav')||e.button!==0||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;const u=new URL(a.href);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname)||!supported.has(u.pathname.slice(root.pathname.length)))return;u.searchParams.set('app','1');if(!modern)u.searchParams.set('shell','preview');if(a.href!==u.href)a.href=u.href},true);
 }
}
