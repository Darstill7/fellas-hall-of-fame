// Approved Fellas 3.1 product shell. Existing page data and local navigation stay owned
// by their original modules. Legacy navigation is folded only on verified header layouts.
import {fellasLeague,managerSlug} from './league-config.mjs';
const owners=new Map(fellasLeague.managers.map(name=>['managers/'+managerSlug(name)+'/index.html',name]));
const root=new URL('../',import.meta.url);
const ROUTES={
  'history.html':null,
  'managers/record-books.html':'header',
  'seasons/espn-origins.html':'header',
  'hall/players.html':'nav.nav',
  'hall/championship-stories.html':'header.top',
  'analytics/playoff-history.html':'header.mast',
  'analytics/record-stories.html':'header.mast',
  'analytics/rivalry-war-room.html':'header.fellas-unified-nav',
  'analytics/expanded-records.html':'nav[aria-label="Primary navigation"]',
  'analytics/playoff-race.html':'nav.nav',
  'analytics/sportscenter.html':'nav.nav',
  'analytics/drafts.html':'nav.nav',
  'analytics/draft-intelligence.html':'header',
  'analytics/draft-value-lab.html':'header.mast',
  'analytics/keeper-tracker.html':'header',
  'analytics/schedule-matrix.html':'header',
  'analytics/offseason.html':'header',
  'labs/record-book-release-preview.html':'header.masthead',
  // Keep research headings, disclosures, issue titles and local jump links.
  'labs/scoped-record-preview.html':null,
  'labs/player-directory-preview.html':null,
  'labs/player-record-preview.html':null,
  'labs/historical-research-preview.html':null,
  'analytics/draft-value-2.html':null,
  'tuesday-hangover/index.html':null,
  'weekly-shitter/index.html':null,
  ...Object.fromEntries([...owners.keys()].map(route=>[route,'header.nav'])),
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['seasons/'+(2020+i)+'.html','nav.nav'])),
  'analytics/rivalries.html':'nav.nav',
  'analytics/manager-report-cards.html':'nav.report-top-nav',
  'index.html':'header',
  'managers/profile.html':'header',
  'analytics/front-office.html':'header',
  'analytics/find.html':'header',
  'analytics/gm-report.html':'header',
  'analytics/records.html':'header.nav',
  'analytics/record-holders.html':'header',
  'analytics/power-ratings.html':'header',
  'analytics/trade-museum.html':'header.fellas-unified-nav',
  'hall/index.html':'header.nav',
  'seasons/index.html':'header.fellas-seasons-header',
  'managers/index.html':'header',
  'seasons/unified-record-book.html':'header',
  'seasons/all-time-schedule-swap.html':'header',
};
export function normalizeShellRoute(path){
 return path===''?'index.html':path.endsWith('/')?path+'index.html':path;
}
export function canonicalAlias(path){
 const rivalry=path.match(/^rivalries\/([a-z0-9]+-vs-[a-z0-9]+)\/(?:index\.html)?$/);
 if(rivalry)return 'rivalries/'+rivalry[1]+'.html';
 const year=path.match(/^seasons\/(202[0-6])\/(?:index\.html)?$/);
 if(year)return 'seasons/'+year[1]+'.html';
 if(path==='home/'||path==='home/index.html')return 'index.html';
 return null;
}
const el=(doc,tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
function link(doc,label,href,cls){
 const a=el(doc,'a',cls,label);a.href=new URL(href,root).href;return a;
}
function icon(doc){
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const path=doc.createElementNS(ns,'path');path.setAttribute('d','M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0');
 svg.append(path);return svg;
}
export function canonicalAliasURL(current,base=root){
 const url=new URL(current),prefix=new URL(base).pathname;
 if(url.origin!==new URL(base).origin||!url.pathname.startsWith(prefix))return null;
 const route=canonicalAlias(url.pathname.slice(prefix.length));
 if(!route)return null;
 const next=new URL(route,base);next.search=url.search;next.hash=url.hash;return next;
}
function urlKey(href){
 const u=new URL(href);
 return u.origin+u.pathname.replace(/\/index\.html$/,'/')+u.search+u.hash;
}
const routeLinks=(doc,source,nav)=>{
 const seen=new Set([...nav.querySelectorAll('a[href]')].map(a=>urlKey(a.href)));
 for(const dest of ['index.html','index.html#main','analytics/find.html','analytics/front-office.html'])seen.add(urlKey(new URL(dest,root)));
 const retained=[];
 for(const a of source.querySelectorAll('a[href]')){
  const label=a.textContent.trim().replace(/\s+/g,' '),href=a.href;
  if(!label||seen.has(urlKey(href)))continue;
  seen.add(urlKey(href));
  const copy=el(doc,'a','',label);copy.href=href;
  if(a.hasAttribute('aria-current'))copy.setAttribute('aria-current',a.getAttribute('aria-current'));
  if(a.target){copy.target=a.target;copy.rel=a.rel||'noopener'}
  retained.push(copy);
 }
 return retained;
};
/** Mount one responsive primary navigation (desktop masthead, fixed mobile bar).
 * Retire only listed, inspected global headers. Keep source markup for no-JS fallback;
 * all non-duplicated destinations remain available in the page links disclosure.
 */
export function mountDesignShell(doc,nav,path){
 const route=normalizeShellRoute(path);
 // Stage the approved experience on inspected core headers first. Other page
 // families keep their proven v34 shell until the next template migration.
 const pair=/^rivalries\/[a-z0-9]+-vs-[a-z0-9]+\.html$/.test(route)&&doc.body.hasAttribute('data-rivalry-pair');
 if(!pair&&!Object.hasOwn(ROUTES,route)||doc.querySelector('.fellas-v31-masthead'))return;
 doc.body.classList.add('fellas-design-v31');
 doc.body.dataset.designRoute=route;
 // Style loads after the established surface CSS; don't touch old preview shell.
 const css=el(doc,'link');css.rel='stylesheet';css.href=new URL('assets/fellas-design-v31.css',root);doc.head.append(css);
 const mast=el(doc,'div','fellas-v31-masthead');
 mast.setAttribute('role','banner');mast.setAttribute('aria-label','The Fellas');
 const inner=el(doc,'div','fellas-v31-inner');
 const brand=link(doc,'','index.html#main','fellas-v31-brand');
 brand.setAttribute('aria-label','The Fellas home');
 brand.append(el(doc,'span','fellas-v31-crest','F'),el(doc,'span','','THE FELLAS'));
 const actions=el(doc,'div','fellas-v31-actions');
 const office=link(doc,'Menu','index.html#more','fellas-v31-office');
 const search=link(doc,'','analytics/find.html','fellas-v31-search');
 search.setAttribute('aria-label','Search the league');search.append(icon(doc),el(doc,'span','','Search'));
 if(route==='analytics/find.html')search.setAttribute('aria-current','page');
 actions.append(office,search);
 inner.append(brand,nav,actions);mast.append(inner);
 // Keep a keyboard skip link first. Inserting before the old header also works
 // for archives where the page heading is a header and must never be retired.
 const first=[...doc.body.children].find(n=>!n.matches('a.skip,a.fellas-skip,a.skip-link,a.audit-skip,a.museum-skip,script,style'));
 if(first)first.before(mast);else doc.body.prepend(mast);
 const selector=pair?'nav.nav':ROUTES[route];
 const source=selector?doc.querySelector(selector):null;
 if(source&&!source.querySelector('h1,h2,form,input,select,button,[role=status]')){
  const report=route==='analytics/manager-report-cards.html';
  const originals=[source];
  if(pair||['analytics/rivalries.html','analytics/drafts.html','hall/players.html'].includes(route)||/^seasons\/20\d\d\.html$/.test(route)){
   originals.push(...doc.querySelectorAll('details.mobile-menu,.mobile-dock'));
  }
  const group=el(doc,'div');
  for(const menu of originals){
   for(const a of menu.querySelectorAll('a[href]:not([data-report-return-profile]):not([data-report-all-managers])'))group.append(a.cloneNode(true));
  }
  const links=routeLinks(doc,group,nav);
  const owner=owners.get(route);
  if(owner){
   const quick=el(doc,'div','fellas-v31-franchise');
   const manager=encodeURIComponent(owner);
   quick.append(link(doc,'Profile','managers/profile.html?manager='+manager+'#overview'),
    link(doc,'GM grades','managers/profile.html?manager='+manager+'#gm'),
    link(doc,'Career story','managers/profile.html?manager='+manager+'#story'));
   quick.setAttribute('role','navigation');quick.setAttribute('aria-label',owner+' shortcuts');
   mast.after(quick);
  }
  // Research/preview status is meaningful. Preserve it independently of the masthead.
  if(route==='analytics/gm-report.html'){
   const status=source.querySelector('.tag')?.textContent.trim();
   if(status)mast.after(el(doc,'p','fellas-v31-context',status));
  }
  if(links.length){
   const fold=el(doc,'details','fellas-v31-page-links');
   const summary=el(doc,'summary','','Related pages');
   const menu=el(doc,'nav','fellas-v31-page-links-list');menu.setAttribute('aria-label','Related navigation');
   menu.append(...links);fold.append(summary,menu);mast.after(fold);
   fold.addEventListener('keydown',e=>{if(e.key==='Escape'&&fold.open){fold.open=false;summary.focus()}});
  }
  // The report loader adds contextual return links asynchronously.
  const retired=report?source.querySelectorAll('a:not([data-report-return-profile]):not([data-report-all-managers])'):originals;
  for(const old of retired){old.setAttribute('data-fellas-v31-retired-header','');old.hidden=true}
 }
 // Existing skip targets and page-level tabs/filters remain unchanged. The
 // masthead provides search and front office links on every enrolled route.
}
