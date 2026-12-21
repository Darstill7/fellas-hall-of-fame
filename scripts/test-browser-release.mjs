Warning: truncated output (original token count: 53597)
Total output lines: 3002

// Headless Chromium release checks: real JS, routed HTTP, responsive overflow and controls.
// CI installs playwright and Chromium before running this script.
import { chromium, webkit } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),base='/fellas-hall-of-fame/';
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(!url.pathname.startsWith(base)){res.writeHead(404);res.end();return}
 let rel;
 try{rel=decodeURIComponent(url.pathname.slice(base.length))}catch{res.writeHead(400);res.end();return}
 if(!rel||rel.endsWith('/'))rel+='index.html';
 const file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
 try{let content=await fs.readFile(file);res.writeHead(200,{'Content-Type':file.endsWith('.json')?'application/json':/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':'text/html'});res.end(content)}
 catch{res.writeHead(404);res.end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const port=server.address().port,baseUrl='http://127.0.0.1:'+port+base;
const useWebkit=process.env.FELLAS_BROWSER==='webkit';
const engine=useWebkit?'WebKit':'Chromium';
let browser;
let startupError=null;
try{browser=await (useWebkit?webkit:chromium).launch({headless:true,...(useWebkit?{}:{args:['--no-sandbox']})})}
catch(e){startupError=e}
const slugs=['stilly','stew','tom','stover','birch','tony','mitch','kuhl','jmid','scott'];
const productionApp=(await fs.readFile(path.join(root,'index.html'),'utf8')).includes('id="my-manager"');
const classicRoute=productionApp?'home-classic.html':'';
const routes=['',...(productionApp?[classicRoute]:[]),'seasons/','hall/','hall/championship-stories.html','seasons/weekly-matchup-archive.html','managers/index.html','managers/record-books.html','analytics/record-holders.html','analytics/records.html','analytics/records-archive.html','analytics/goat-debate.html','analytics/franchise-timeline.html','analytics/legacy.html','analytics/power-ratings.html','analytics/trades.html','analytics/drafts/index.html','analytics/trades/index.html','analytics/metrics.html','analytics/manager-trade-intelligence.html','analytics/manager-decision-audit.html','analytics/this-week-history.html','analytics/trade-museum.html','hall/players.html','hall/shame.html','labs/faab/index.html','labs/lineups/index.html','analytics/manager-performance-timeline.html','analytics/manager-league-benchmarks.html','analytics/franchise-encyclopedia.html','analytics/manager-report-cards.html','analytics/manager-lineup-research.html','analytics/keeper-decision-research.html','analytics/manager-madden-cards.html','analytics/historical-spreads.html','analytics/rivalries.html','analytics/awards-show.html','seasons/all-time-schedule-swap.html','seasons/espn-records.html','seasons/espn-origins.html','seasons/espn-draft-history.html','seasons/historical-awards.html','seasons/unified-record-book.html',...slugs.flatMap(s=>['managers/'+s+'/','managers/'+s+'.html'])];
const rivals=['stilly','jmid','tom','stew','scott','mitch','tony','stover','kuhl','birch'];
for(let i=0;i<rivals.length;i++)for(let j=i+1;j<rivals.length;j++)routes.push('rivalries/'+rivals[i]+'-vs-'+rivals[j]+'.html');
const preflight=process.env.FELLAS_HOME_PREFLIGHT==='1';
if(preflight)routes.splice(1);
// The punishment award and official final placement are separate source facts.
const sleeperAwardReceipts=JSON.parse(await fs.readFile(path.join(root,'data','sleeper_postseason_placement_receipts_2020_2025.json'),'utf8'));
const espnAwardReceipts=JSON.parse(await fs.readFile(path.join(root,'data','espn_shitter_of_the_year_2016_2019.json'),'utf8'));
const expectedPunishments=[...Object.entries(espnAwardReceipts.seasons).map(([year,a])=>({year:String(year),manager:a.awardWinner,era:'ESPN'})),
 ...sleeperAwardReceipts.seasons.map(s=>{
  const b=s.shitterBowl;
  if(!b||b.standings.length!==4||b.manager!==b.standings[0].manager||b.points!==b.standings[0].total)throw Error('Unverified cumulative punishment '+s.year);
  return {year:String(s.year),manager:b.manager,era:'Sleeper',points:b.points,weeks:b.weeks};
 })];
const errors=[];
const pageAudits=[];
const captureVisuals=process.env.FELLAS_VISUAL_AUDIT==='1';
let attemptedPages=0,completedPages=0;
try{
 if(startupError)throw startupError;
 for(const width of (useWebkit?[390]:[390,1280])){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
  for(const route of routes){
   attemptedPages++;
   const page=await context.newPage();
   const unexpected=[];
   const failedRequests=[];
   page.on('requestfailed',req=>failedRequests.push(req.url()+' '+req.failure()?.errorText));
   page.on('response',res=>{if(res.status()>=400)failedRequests.push(res.status()+' '+res.url())});
   page.on('pageerror',e=>unexpected.push(e.message));
   try{
   const response=await page.goto(baseUrl+route,{waitUntil:'networkidle',timeout:30000});
   if(!response?.ok())errors.push(width+' '+route+' HTTP '+response?.status());
   await page.waitForTimeout(150);
   const state=await page.evaluate(()=>({body:document.body?.innerText?.length||0,scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
   // Site-wide visual and interaction inventory. Every public route is
   // inspected at the same viewports as the functional release checks.
   const audit=await page.evaluate(()=>{
    const visible=el=>{
     const style=getComputedStyle(el),rect=el.getBoundingClientRect();
     return style.display!=='none'&&style.visibility!=='hidden'&&rect.width>0&&rect.height>0;
    };
    const heading=[...document.querySelectorAll('main h1,h1')].find(visible);
    const style=heading?getComputedStyle(heading):null;
    const fontPx=style?parseFloat(style.fontSize):0;
    const linePx=style&&style.lineHeight!=='normal'?parseFloat(style.lineHeight):null;
    const links=[...document.querySelectorAll('header a,nav a,main .actions a,main .buttons a')]
     .filter(visible).map(a=>({text:a.textContent.trim().slice(0,80),href:a.href}))
     .filter(a=>a.href).slice(0,40);
    const buttons=[...document.querySelectorAll('button,select,input,summary')].filter(visible);
    return {
     title:document.title,
     heading:heading?.textContent?.trim().replace(/\s+/g,' ').slice(0,120)||null,
     headingFontPx:fontPx,headingLinePx:linePx,
     cards:[...document.querySelectorAll('.card,.tile,.manager,.entry')].filter(visible).length,
     visibleControls:buttons.length,
     navLinks:links,
     horizontalOverflowPx:Math.max(0,document.documentElement.scrollWidth-innerWidth)
    };
   });
   const checkedLinks=[];
   for(const link of audit.navLinks){
    let url;
    try{url=new URL(link.href)}catch{continue}
    if(url.origin!==new URL(baseUrl).origin||!url.pathname.startsWith(base))continue;
    let rel=decodeURIComponent(url.pathname.slice(base.length));
    if(!rel||rel.endsWith('/'))rel+='index.html';
    // Local path resolution prevents false positives from external destinations.
    const targetPath=path.resolve(root,rel);
    let exists=false;
    if(targetPath.startsWith(root+path.sep)){
     try{exists=(await fs.stat(targetPath)).isFile()}catch{}
    }
    checkedLinks.push({label:link.text,path:rel,exists});
   }
   const auditFindings=[
    ...checkedLinks.filter(link=>!link.exists).map(link=>'Broken navigation target: '+link.path),
    ...(!audit.heading?['No visible primary page heading']:[]),
    ...(audit.headingLinePx!==null&&audit.headingLinePx<audit.headingFontPx?['Heading line-height smaller than font size']:[])
   ];
   pageAudits.push({route:route||'index.html',width,...audit,checkedLinks,findings:auditFindings});
   if(audit.heading&&audit.headingLinePx!==null&&audit.headingLinePx<audit.headingFontPx)
    errors.push(width+' '+route+' main title line-height clips text');
   if(captureVisuals&&(
    (route===''||route===classicRoute)||route==='analytics/records.html'||route==='analytics/power-ratings.html'||
    route==='analytics/manager-report-cards.html'||route==='analytics/rivalries.html'||
    route==='managers/record-books.html'||route==='rivalries/stilly-vs-jmid.html'||
    (route.startsWith('managers/')&&route.endsWith('/')&&
     ['stilly','stew','tom','stover','birch','tony','mitch','kuhl','jmid','scott'].includes(route.split('/')[1])))){
    const slug=(route||'index.html').replace(/[^a-z0-9-]+/gi,'_');
    const file=path.join(root,'data-integrity','visual-audit',engine.toLowerCase(),String(width),slug+'.png');
    await fs.mkdir(path.dirname(file),{recursive:true});
    await page.screenshot({path:file,animations:'disabled',fullPage:false});
   }
   // Shared first-visit design and keyboard navigation on core public routes.
   const isCurrentProfile=route.startsWith('managers/')&&route.endsWith('/')&&
    ['stilly','stew','tom','stover','birch','tony','mitch','kuhl','jmid','scott'].includes(route.split('/')[1]);
   const designed=route===classicRoute||isCurrentProfile||route.startsWith('rivalries/')||
    ['analytics/records.html','analytics/manager-report-cards.html','analytics/power-ratings.html',
     'analytics/rivalries.html','managers/record-books.html'].includes(route);
   if(designed){
    const design=await page.evaluate(()=>{
     const skip=document.querySelector('a.fellas-skip');
     const heading=document.querySelector('main h1,.top h1,h1');
     const destination=document.getElementById('main-content');
     const styles=[...document.querySelectorAll('link[rel="stylesheet"]')].map(x=>x.getAttribute('href')||'');
     const focus=skip?(()=>{skip.focus();return document.activeElement===skip})():false;
     return {hasScope:document.body.classList.contains('fellas-polished'),
      hasCss:styles.some(x=>x.includes('assets/fellas-ui-system.css')),
      skip:!!skip&&skip.getAttribute('href')==='#main-content'&&focus&&!!destination,
      heading:heading?.textContent?.trim()||'',
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
    });
    if(!design.hasScope||!design.hasCss||!design.skip)
     errors.push(width+' '+route+' shared design or keyboard skip navigation not mounted');
    if(!design.heading)
     errors.push(width+' '+route+' missing clear first-screen page title');
    if(width===390&&design.overflow>5)
     errors.push(width+' '+route+' shared layout horizontal overflow '+design.overflow);
    if(isCurrentProfile){
     const slug=route.split('/')[1];
     const destinations=await page.locator('header nav.navlinks[aria-label="Main"] a').evaluateAll(nodes=>
      nodes.map(a=>a.getAttribute('href')));
     const expected=['../../index.html','../../managers/','../../hall/',
      '../../managers/record-books.html?manager='+encodeURIComponent(slug==='tom'?'Thommy':slug==='jmid'?'JMid':slug[0].toUpperCase()+slug.slice(1))+'#career-first','../../seasons/2026.html'];
     if(JSON.stringify(destinations)!==JSON.stringify(expected))
      errors.push(width+' '+route+' manager primary navigation must match five key sections');
     const mobileMenu=page.locator('header.nav details.fellas-mobile-site-menu');
     if(await mobileMenu.count()!==1)
      errors.push(width+' '+route+' manager missing site navigation disclosure');
     else if(width===390){
      if(!await mobileMenu.isVisible()||
         await page.locator('header.nav nav.navlinks[aria-label="Main"]').isVisible())
       errors.push(width+' '+route+' mobile manager navigation is too crowded');
      await mobileMenu.locator(':scope > summary').click();
      const mobileHrefs=await mobileMenu.locator('nav a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
      if(JSON.stringify(mobileHrefs)!==JSON.stringify(expected)||
         !await mobileMenu.locator('nav a').first().isVisible())
       errors.push(width+' '+route+' mobile manager menu has missing destinations');
      await mobileMenu.locator(':scope > summary').press('Escape');
      if(await mobileMenu.evaluate(el=>el.open))
       errors.push(width+' '+route+' mobile manager menu does not close with Escape');
     }else if(await mobileMenu.isVisible())
      errors.push(width+' '+route+' mobile-only manager menu exposed on desktop');
    }
   }
   if(state.body<80)errors.push(width+' '+route+' blank or very little content');
   const exposedNames=await page.evaluate(()=>{
    const text=document.body?.innerText||'';
    return ['Darren Stillson','Drew Sylvester','Zach Prescott','Landon Stover','Tom Schermerhorn','Devon Halderman','Trent Koble','Brandon Evans','Alex Birch','Tony Steglich','Mitch Huppert','Cory Kuhl'].filter(name=>text.includes(name));
   });
   if(exposedNames.length)errors.push(width+' '+route+' rendered page exposes full manager names: '+exposedNames.join(', '));

   if(state.scroll>state.viewport+5)errors.push(width+' '+route+' horizontal page overflow '+state.scroll+'px at '+state.viewport+'px viewport; offenders: '+(await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+6).sort((a,b)=>b.getBoundingClientRect().right-a.getBoundingClientRect().right).slice(0,5).map(e=>e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().replaceAll(' ','.'):'')+' right='+Math.round(e.getBoundingClientRect().right)).join(', ')+'; outside-panel offenders='+[...document.querySelectorAll('body *')].filter(e=>!e.closest('#historical-record-profile')&&e.getBoundingClientRect().right>innerWidth+3).sort((a,b)=>b.getBoundingClientRect().right-a.getBoundingClientRect().right).slice(0,12).map(e=>e.tagName.toLowerCase()+'.'+(typeof e.className==='string'?e.className.trim().replaceAll(' ','.'):'')+' right='+Math.round(e.getBoundingClientRect().right)).join(', ')+'; panel ancestry='+(()=>{let e=document.querySelector('#historical-record-profile');let xs=[];for(let i=0;e&&i<6;i++,e=e.parentElement){let b=e.getBoundingClientRect(),v=getComputedStyle(e);xs.push(e.tagName.toLowerCase()+'.'+e.className+' left='+Math.round(b.left)+' right='+Math.round(b.right)+' width='+Math.round(b.width)+' overflow='+v.overflowX)}return xs.join(' | ')})())));
   for(const error of unexpected)errors.push(width+' '+route+' JS error: '+error);
   for(const failed of failedRequests)errors.push(width+' '+route+' request error: '+failed);
   if(['analytics/manager-report-cards.html','analytics/keeper-decision-research.html','analytics/manager-trade-intelligence.html','analytics/drafts/index.html','analytics/trades/index.html','labs/faab/index.html'].includes(route)){
    const shared=page.locator('link[href$="research-readability.css"]');
    if(await shared.count()!==1||
       !await page.locator('body').evaluate(el=>el.classList.contains('research-readable')))
     errors.push(width+' '+route+' research readability stylesheet missing');
    else{
     const textSpacing=await page.evaluate(()=>{
      const p=document.querySelector('p');
      if(!p)return 0;
      return parseFloat(getComputedStyle(p).lineHeight);
     });
     if(textSpacing<22)errors.push(width+' '+route+' prose line height remains cramped');
    }
   }
   if(route==='analytics/keeper-decision-research.html'){
    const rows=page.locator('#keeper-results .entry');
    if(await rows.count()!==10)errors.push(width+' keeper research expected 10 expandable managers');
    const first=rows.first();
    await first.locator('summary').click();
    if(!await first.locator('.detail').isVisible())errors.push(width+' keeper details not expandable');
    const note=await page.locator('.notice').innerText();
    if(!note.includes('not an official grade')||!note.includes('not applied'))errors.push(width+' keeper research caveats missing');
    await page.locator('#keeper-manager').selectOption('Kuhl');
    if(await rows.count()!==1||!((await rows.first().innerText()).includes('Jared Goff')))
     errors.push(width+' keeper filter or verified release evidence failed');
    if(await rows.first().evaluate(el=>el.open)||
       !await page.locator('#keeper-profile-context').isVisible()||
       await page.locator('#keeper-overall-metrics').isVisible()||
       await page.locator('#keeper-sort').isVisible()||
       !await page.locator('#keeper-profile-context a[href="../managers/kuhl/"]').isVisible()||
       !await page.locator('#keeper-profile-context a[href="keeper-decision-research.html?year=2025"]').isVisible())
     errors.push(width+' keeper manager-focused view fails to prioritize personal evidence and return navigation');
    await page.locator('#keeper-manager').selectOption('');
    await page.locator('#keeper-sort').selectOption('playoff');
    if(!((await rows.first().innerText()).includes('Thommy')))errors.push(width+' keeper championship sort failed');
    const sourceGrade=await page.evaluate(async()=>{const r=await fetch(new URL('../data/keeper_2025_website_research_v1.json',location.href));const j=await r.json();return j.rows.every(x=>x.officialKeeperDecisionGrade===null)});
    if(!sourceGrade)errors.push(width+' research page leaked official keeper grades');
    const keeperLatestWeek=await page.evaluate(async()=>{const r=await fetch(new URL('../data/keeper_2026_website_research_v1.json',location.href));return (await r.json()).throughWeek});
    if(!Number.isInteger(keeperLatestWeek)||keeperLatestWeek<8||keeperLatestWeek>14)errors.push(width+' 2026 latest keeper week invalid');
    await page.locator('#keeper-year').selectOption('2026');
    if(await rows.count()!==10)errors.push(width+' 2026 keeper research expected 10 managers');
    if(!((await page.locator('#keeper-notice').innerText()).includes('2026 is in progress')))
     errors.push(width+' 2026 in-progress warning missing');
    if(!((await rows.first().innerText()).includes('starter pts · '+keeperLatestWeek+' weeks')))
     errors.push(width+' 2026 points incorrectly presented as a scored season');
    if(!await page.locator('#keeper-sort option[value="score"]').evaluate(el=>el.disabled))
     errors.push(width+' 2026 should disable completed-season research score sorting');
    await page.locator('#keeper-manager').selectOption('Mitch');
    if(await rows.count()!==1||!((await rows.first().innerText()).includes('Jaxon Smith-Njigba')))
     errors.push(width+' 2026 manager filter did not render Mitch keeper evidence');
    const currentYear=await page.evaluate(()=>new URL(location.href).searchParams.get('year'));
    if(currentYear!=='2026')errors.push(width+' 2026 keeper year was not preserved in page URL');
    await page.goto(baseUrl+'analytics/keeper-decision-research.html?year=2026&manager=Stilly',{waitUntil:'networkidle'});
    if(await page.locator('#keeper-year').inputValue()!=='2026'||await page.locator('#keeper-manager').inputValue()!=='Stilly'||await rows.count()!==1)
     errors.push(width+' 2026 keeper season and manager deep link failed');
    if(!await page.locator('#keeper-profile-context').isVisible()||
       await rows.first().evaluate(el=>el.open)||
       !await page.locator('#keeper-profile-context a[href="../managers/stilly/"]').isVisible()||
       !await page.locator('#keeper-profile-context a[href="keeper-decision-research.html?year=2026"]').isVisible()||
       !((await page.locator('#keeper-profile-context').innerText()).includes('No completed-season score')))
     errors.push(width+' deep-linked keeper manager summary missing return path or provisional status');
    const noPartialGrade=await page.evaluate(async()=>{
     const r=await fetch(new URL('../data/keeper_2026_website_research_v1.json',location.href));
     const j=await r.json();
     return j.rows.length===10&&j.rows.every(m=>m.researchScore===null&&m.officialKeeperDecisionGrade===null);
    });
    if(!noPartialGrade)errors.push(width+' 2026 partial keeper season leaked completed season grade');
   }
   if(route.startsWith('managers/')&&slugs.includes(route.split('/')[1])&&route.endsWith('/')){
    const managerName=route.split('/')[1]==='tom'?'Tom':route.split('/')[1].charAt(0).toUpperCase()+route.split('/')[1].slice(1);
    // The legacy chapter nav was replaced with a clearer hero action.
    // Check the visible canonical Records route rather than the removed menu.
    const recordLink=page.locator('main .hero .buttons a[href*="record-books.html?manager="]');
    if(await recordLink.count()!==1||!await recordLink.isVisible())
     errors.push(width+' '+route+' missing accessible personal Records chapter action');
    const recordOverview=page.locator('[data-expanded-records-profile] .records-profile-summary');
    await recordOverview.waitFor({state:'attached',timeout:12000}).catch(()=>{});
    if(await recordOverview.count()!==1||!((await recordOverview.textContent()).includes('first-place categories')))
     errors.push(width+' '+route+' lacks an embedded verified record résumé');
    const archiveSwitcher=page.locator('details.profile-section-switcher');
    if(await archiveSwitcher.count()===1&&width===390){
     const metrics=await archiveSwitcher.evaluate(el=>({open:el.open,height:el.getBoundingClientRect().height}));
     if(metrics.open||metrics.height>86)errors.push(width+' '+route+' legacy archive navigator remains oversized on mobile');
    }
    const hierarchy=await page.evaluate(()=>{
     const hero=document.querySelector('main .hero'),action=hero?.querySelector(':scope > .buttons'),
      snapshot=hero?.querySelector(':scope > .profile-career-snapshot'),
      topics=document.querySelector('main .profile-quickstart'),
      playoff=document.getElementById('profile-playoff-resume');
     return !!hero&&!!action&&!!snapshot&&!!topics&&!!playoff&&
      hero.contains(snapshot)&&hero.contains(action)&&!hero.contains(playoff)&&
      !!(snapshot.compareDocumentPosition(action)&Node.DOCUMENT_POSITION_FOLLOWING)&&
      !!(action.compareDocumentPosition(topics)&Node.DOCUMENT_POSITION_FOLLOWING)&&
      !!(topics.compareDocumentPosition(playoff)&Node.DOCUMENT_POSITION_FOLLOWING);
    });
    if(!hierarchy)errors.push(width+' '+route+' first-screen navigation and résumé hierarchy broken');
    const switcher=page.locator('nav.hof-manager-switcher');
    if(await switcher.count()!==1||!await switcher.isVisible())
     errors.push(width+' '+route+' direct manager-to-manager navigator missing');
    else{
     const options=await switcher.locator('select.hof-manager-select option').allTextContents();
     const routes=await switcher.locator('select.hof-manager-select option').evaluateAll(nodes=>nodes.map(node=>node.value));
     if(options.length!==10||!options.includes('Thommy (Tom)')||
        !routes.includes('../tom/')||new Set(routes).size!==10)
      errors.push(width+' '+route+' manager switcher must show all ten unique profile routes');
     const selected=await switcher.locator('select').inputValue();
     const expected='../'+route.split('/')[1]+'/';
     if(selected!==expected)errors.push(width+' '+route+' manager switcher selected wrong profile: '+selected);
     for(const side of ['Previous manager:','Next manager:']){
      const link=switcher.locator('a[aria-label^="'+side+'"]');
      if(await link.count()!==1||!(await link.getAttribute('href'))?.startsWith('../'))
       errors.push(width+' '+route+' missing accessible '+side+' link');
     }
     if(width===390){
      const rects=await switcher.evaluate(el=>({right:el.getBoundingClientRect().right,
        controls:[...el.querySelectorAll('a,select')].map(node=>({height:node.getBoundingClientRect().height,right:node.getBoundingClientRect().right}))}));
      if(rects.right>width+2||rects.controls.some(t=>t.height<44||t.right>width+2))
       errors.push(width+' '+route+' manager switcher too small or mobile overflow '+JSON.stringify(rects));
     }
    }
    const hub=page.locator('.manager-home-hub');
    if(await hub.count()!==1||await hub.locator('.manager-home-hub-tile').count()!==6)
     errors.push(width+' '+route+' missing six-destination personal manager hub');
    else{
     const destinations=await hub.locator('.manager-home-hub-tile').allInnerTexts();
     for(const label of ['Career','Records','Seasons','Rivalries','Report card','Front office'])
      if(!destinations.some(x=>x.includes(label)))errors.push(width+' '+route+' lacks hub destination '+label);
     const recordHref=await hub.locator('a').filter({hasText:'Records'}).getAttribute('href');
     if(!recordHref||!recordHref.includes('manager='))errors.push(width+' '+route+' personal Records link missing manager scope');
     // Test the real journey through the manager hub, including identity aliases.
     // The Record Book must hydrate the correct portfolio rather than defaulting to Stilly.
     const managerSlug=route.split('/')[1];
     if(width===390&&['tom','jmid'].includes(managerSlug)){
      const visitor=await context.newPage();
      try{
       await visitor.goto(baseUrl+route,{waitUntil:'domcontentloaded',timeout:15000});
       await visitor.locator('.manager-home-hub-tile').filter({hasText:'Records'}).click();
       const expectedManager=managerSlug==='tom'?'Thommy':'JMid';
       await visitor.waitForURL(url=>url.pathname.endsWith('/managers/record-books.html')&&
        url.searchParams.get('manager')===expectedManager,{timeout:15000});
       await visitor.waitForFunction(name=>document.querySelector('#record-book-title')?.textContent===name+'’s record book',expectedManager,{timeout:16000});
       await visitor.locator('#expanded-manager-records .records-lab-tile').first().waitFor({state:'attached',timeout:16000});
       if(await visitor.locator('#record-book-title').innerText()!==expectedManager+'’s record book')
        errors.push(width+' '+route+' personal Record Book rendered incorrect manager');
      }finally{await visitor.close()}
     }
     if(width===390){
      const metrics=await hub.evaluate(el=>({right:el.getBoundingClientRect().right,tiles:[...el.querySelectorAll('.manager-home-hub-tile')].map(x=>x.getBoundingClientRect().height)}));
      if(metrics.right>width+2)errors.push(width+' '+route+' manager hub exceeds viewport by '+(metrics.right-width).toFixed(1)+'px');
      if(metrics.tiles.some(h=>h<60))errors.push(width+' '+route+' manager hub tap target smaller than 60px: '+JSON.stringify(metrics.tiles));
     }
    }

    // The public landing must be an editorial Hall of Fame exhibit, not a dashboard wall.
    const careerExhibit=page.locator('main > .hof-career-exhibit');
    if(await careerExhibit.count()!==1||!await careerExhibit.isVisible()||
       !(await careerExhibit.locator('h2').innerText()).includes('The story behind the record')||
       await careerExhibit.locator('p.hof-career-intro').innerText().then(x=>x.trim().length)<65||
       await careerExhibit.locator('button.hof-career-read').count()!==1)
     errors.push(width+' '+route+' missing readable Hall of Fame career exhibit');
    if(width===390){
     const layout=await page.evaluate(()=>{
      const feature=document.querySelector('.hof-career-exhibit'),hub=document.querySelector('.manager-home-hub');
      const cards=[...document.querySelectorAll('.manager-home-hub-tile')].map(el=>el.getBoundingClientRect());
      return {featureRight:feature?.getBoundingClientRect().right||0,featureWidth:feature?.getBoundingClientRect().width||0,
       cards:cards.map(c=>({left:c.left,right:c.right,height:c.height})),hubTop:hub?.getBoundingClientRect().top||0,
       featureTop:feature?.getBoundingClientRect().top||0,hubBottom:hub?.getBoundingClientRect().bottom||0};
     });
     if(layout.featureRight>width+2||layout.cards.some(c=>c.right>width+2||c.height<60)||
        layout.cards.some(c=>c.right-c.left<135)||
        layout.featureTop<layout.hubBottom-2)
      errors.push(width+' '+route+' six readable franchise destinations must precede the career story: '+JSON.stringify(layout));
     const editorialOrder=await page.evaluate(()=>{
      const season=document.querySelector('#profile-season-pulse');
      const story=document.querySelector('.hof-career-exhibit');
      const hub=document.querySelector('.manager-home-hub');
      const grid=hub?.querySelector('.manager-home-hub-grid');
      return {validOrder:!!season&&!!story&&!!hub&&
        !!(season.compareDocumentPosition(hub)&Node.DOCUMENT_POSITION_FOLLOWING)&&
        !!(hub.compareDocumentPosition(story)&Node.DOCUMENT_POSITION_FOLLOWING),
        labels:[season?.querySelector('.profile-pulse-eyebrow')?.textContent?.trim(),
          story?.querySelector('.hof-career-kicker')?.textContent?.trim(),
          hub?.querySelector('.manager-home-kicker')?.textContent?.trim()],
        columns:grid?getComputedStyle(grid).gridTemplateColumns.split(' ').length:0,
        guideLabels:hub?.querySelectorAll('.manager-home-kicker,.manager-home-chapter-label').length||0,
        guideDescription:hub?.querySelector('.manager-home-hub-note')?.textContent?.trim()||''};
     });
     if(!editorialOrder.validOrder||!editorialOrder.labels[0].startsWith('01 /')||
        !editorialOrder.labels[1].startsWith('02 /')||!editorialOrder.labels[2].startsWith('03 /')||
        editorialOrder.columns!==2||editorialOrder.guideLabels!==1||
        !editorialOrder.guideDescription.includes('Career history, records and roster decisions.'))
      errors.push(width+' '+route+' season/story/guide hierarchy or mobile columns incorrect: '+JSON.stringify(editorialOrder));
    }
    // Real first-visit journeys: curated destinations must show their content,
    // not leave the selected section suppressed by the short landing mode.
    if(route==='managers/stilly/'){
     const visitor=await context.newPage();
     try{
      await visitor.goto(baseUrl+route,{waitUntil:'networkidle',timeout:30000});
      await visitor.locator('.manager-home-hub').waitFor({state:'visible',timeout:10000});
      await visitor.locator('.manager-home-hub-grid button[data-profile-jump="seasons"]').click();
      if(!await visitor.locator('#season-history').isVisible()||
         await visitor.locator('body').evaluate(el=>el.classList.contains('profile-landing')))
       errors.push(width+' Stilly Every season hub destination failed to reveal archive');
      await visitor.locator('.manager-home-hub button').filter({hasText:'Rivalries'}).click();
      if(!await visitor.locator('#head-to-head').isVisible())
       errors.push(width+' Stilly Rivalries hub destination failed to reveal matchup explorer');
      await visitor.locator('nav.hof-manager-switcher select').selectOption('../birch/');
      await visitor.waitForURL('**/managers/birch/',{timeout:12000});
      if((await visitor.locator('main .hero h1').innerText()).trim()!=='Birch')
       errors.push(width+' direct manager switch failed to navigate from Stilly to Birch');
     }catch(error){errors.push(width+' profile first-visit navigation journey failed: '+String(error))}
     finally{await visitor.close()}
    }
    const confirmedTitles={tom:4,birch:1,tony:1,stover:1,stilly:1,scott:1};
    const confirmedCount=confirmedTitles[route.split('/')[1]]||0;
    const trophy=page.locator('#manager-championship-stories');
    if(confirmedCount){
     await trophy.waitFor({state:'visible',timeout:12000}).catch(()=>{});
     if(await trophy.count()!==1||
        await trophy.locator('.championship-ring').count()!==confirmedCount||
        await trophy.locator('.championship-title-final-score').count()!==confirmedCount)
      errors.push(width+' '+route+' championship trophy exhibit missing verified titles or final-game scores');
    }else if(await trophy.count())errors.push(width+' '+route+' falsely awards a trophy');
    const moreResearch=page.locator('details.manager-home-more');
    if(await moreResearch.count()!==1||await moreResearch.evaluate(el=>el.open))
     errors.push(width+' '+route+' advanced research menu must initially be collapsed');
    else await moreResearch.locator(':scope > summary').click();

    // Phase 2: verify the actual five-chapter layout in Chromium and WebKit.
    // The chapter design enhances existing disclosures; it must not remove
    // source sections, create horizontal overflow, or shrink touch targets.
    const chapterLayout=await page.evaluate(()=>{
     const menu=document.querySelector('#profile-features .profile-feature-groups');
     if(!menu)return null;
     const groups=[...menu.querySelectorAll(':scope > details.profile-feature-group')];
     const summaries=groups.map(g=>g.querySelector(':scope > summary'));
     const first=summaries[0];
     return {count:groups.length,
      names:summaries.map(s=>s?.querySelector('strong')?.textContent?.trim()),
      firstOpen:groups[0]?.open===true,
      counterStyle:getComputedStyle(menu).counterReset,
      numberStyle:first?getComputedStyle(first,'::before').content:'',
      grid:first?getComputedStyle(first).display:'',
      touchHeights:summaries.map(s=>Math.round(s?.getBoundingClientRect().height||0)),
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
    });
    const chapterNames=['Career & Results','Rivals & Matchups','Drafts, Trades & Pickups','Ratings & Legacy','Lineups & Keepers'];
    if(!chapterLayout||chapterLayout.count!==5||
       JSON.stringify(chapterLayout.names)!==JSON.stringify(chapterNames)||
       !chapterLayout.firstOpen||chapterLayout.grid!=='grid'||
       !chapterLayout.counterStyle.includes('fellas-profile-chapter')||
       !chapterLayout.numberStyle.includes('counter(')||
       chapterLayout.touchHeights.some(h=>h<44)||chapterLayout.overflow>2)
     errors.push(width+' '+route+' Phase 2 mobile chapter hierarchy failed: '+JSON.stringify(chapterLayout));
    // Real visitor action: keyboard-open a second chapter and verify that
    // the accordion swaps topics without leaving two sections expanded.
    if(width===390&&route==='managers/stilly/'){
     const summaries=page.locator('#profile-features details.profile-feature-group > summary');
     await summaries.nth(1).focus();
     await page.keyboard.press('Enter');
     await page.waitForFunction(()=>{
      const groups=[...document.querySelectorAll('#profile-features details.profile-feature-group')];
      return groups[1]?.open===true&&groups[0]?.open===false;
     },null,{timeout:4000}).catch(()=>{});
     const state=await page.locator('#profile-features details.profile-feature-group').evaluateAll(
      groups=>groups.map(g=>g.open));
     if(state.length!==5||state.filter(Boolean).length!==1||!state[1])
      errors.push(width+' '+route+' keyboard chapter switch failed: '+JSON.stringify(state));
     await summaries.first().focus();
     await page.keyboard.press('Enter');
     await page.waitForFunction(()=>{
      const groups=[...document.querySelectorAll('#profile-features details.profile-feature-group')];
      return groups[0]?.open===true&&groups[1]?.open===false;
     },null,{timeout:4000}).catch(()=>{});
    }
    if(captureVisuals&&width===390&&route==='managers/stilly/'){
     const screenshot=path.join(root,'data-integrity','visual-audit',engine.toLowerCase(),String(width),'stilly_research_chapters.png');
     await fs.mkdir(path.dirname(screenshot),{recursive:true});
     await page.locator('#profile-features').screenshot({path:screenshot,animations:'disabled'});
    }

    const panel=page.locator('#profile-playoff-resume');
    await panel.waitFor({state:'visible',timeout:10000});
    // Every champion's profile links directly to its verified title features.
    const championSeasons={tom:[2016,2017,2018,2024],birch:[2019],tony:[2021],stover:[2022],stilly:[2023],scott:[2025]};
    const slug=route.split('/')[1],championships=championSeasons[slug]||[];
    const chapterPanel=page.locator('#manager-championship-stories');
    if(championships.length){
     await chapterPanel.waitFor({state:'visible',timeout:12000}).catch(()=>{});
     const trophyCase=await chapterPanel.evaluate(el=>{
      const rect=el.getBoundingClientRect(),hero=document.querySelector('main .hero');
      const ringLinks=[...el.querySelectorAll('a.championship-ring')];
      return {count:Number(el.dataset.championshipCount),top:rect.top+window.scrollY,
       heroBottom:(hero?.getBoundingClientRect().bottom||0)+window.scrollY,
       right:rect.right,years:ringLinks.map(a=>Number(a.textContent.match(/20\d\d/)?.[0]||0)),
       rings:ringLinks.map(a=>({height:a.getBoundingClientRect().height,right:a.getBoundingClientRect().right})),
       tally:el.querySelector('.championship-tally strong')?.textContent?.trim()};
     });
     if(trophyCase.count!==championships.length||trophyCase.tally!==String(championships.length)||
        trophyCase.top<trophyCase.heroBottom-3||
        JSON.stringify(trophyCase.years)!==JSON.stringify([...championships].sort((a,b)=>a-b)))
      errors.push(width+' '+route+' championship trophy case incorrect identity, count, or placement: '+JSON.stringify(trophyCase));
     if(width===390&&(trophyCase.right>width+2||trophyCase.rings.some(r=>r.height<44||r.right>width+2)))
      errors.push(width+' '+route+' mobile title rings overflow or too small: '+JSON.stringify(trophyCase));
     const finalReceipts=chapterPanel.locator('.championship-title-final');
     if(await finalReceipts.count()!==championships.length||
        await finalReceipts.locator('.championship-title-final-score').count()!==championships.length)
      errors.push(width+' '+route+' trophy case must show verified final opponent and score for each title');
     const receipts=await finalReceipts.allInnerTexts();
     if(receipts.some(line=>!line.includes('TITLE GAME')||!line.includes('VS ')||(line.match(/[0-9]+[.][0-9][0-9]/g)||[]).length!==2))
      errors.push(width+' '+route+' championship final-score receipt missing context');
     const links=chapterPanel.locator('a.manager-championship-story-card');
     if(await links.count()!==championships.length)errors.push(width+' '+route+' missing verified championship season links');
     for(const year of championships)
      if(await chapterPanel.locator('a.manager-championship-story-card[href*="year='+year+'"]').count()!==1)errors.push(width+' '+route+' missing '+year+' championship story');
    }else if(await chapterPanel.count())errors.push(width+' '+route+' falsely shows a championship feature');

    const metrics=panel.locator('.profile-playoff-metric');
    if(await metrics.count()!==3)
     errors.push(width+' '+route+' missing three verified playoff résumé metrics');
    const details=panel.locator('details.profile-playoff-history');
    if(await details.count()!==1)
     errors.push(width+' '+route+' playoff history disclosure absent');
    else{
     await details.locator('summary').click();
     if(await details.locator('.profile-playoff-summary').count()!==1)
      errors.push(width+' '+route+' missing documented finishing-position summary');
     if(await details.locator('.profile-playoff-allera').count()!==1)
      errors.push(width+' '+route+' all-era final finishing summary missing');
     const rows=details.locator('.profile-playoff-timeline li');
     const shownYears=await rows.locator('.profile-finish-year').allInnerTexts();
     const finishData=await (await page.request.get(baseUrl+'data/fellas_final_placements_2016_2025_verified.json')).json();
     const manager=route.split('/')[1]==='tom'?'Thommy':route.split('/')[1]==='jmid'?'JMid':
       route.split('/')[1].charAt(0).toUpperCase()+route.split('/')[1].slice(1);
     const expectedYears=finishData.seasons.filter(x=>x.finishes.some(f=>f.manager===manager)).map(x=>String(x.year));
     if(JSON.stringify(shownYears)!==JSON.stringify(expectedYears))
      errors.push(width+' '+route+' season achievements must show only actual participation years');
     if((await details.innerText()).includes('Not in league')||(await details.innerText()).includes('Last place'))
      errors.push(width+' '+route+' season history contains absent-season or outdated Shitter copy');
     if((awa…33597 tokens truncated…ery season action did not reveal archive');
     }
     if(!await switcher.isVisible())
      errors.push(width+' '+slug+' archive navigator unreachable after opening seasons');
     else{
      if(!await switcher.evaluate(el=>el.open))
       await switcher.locator(':scope > summary').click();
      if(!await switcher.evaluate(el=>el.open))
       errors.push(width+' '+slug+' optional archive sections failed to expand');
     }
     if(width===390){
      await page.locator('[data-profile-tab="seasons"]').click();
      const seasons=page.locator('#season-history .season-accordion .season-entry');
      if(await seasons.count()<1)errors.push(width+' '+slug+' mobile season accordion missing');
      else{
       await seasons.first().locator('summary').click();
       if(!await seasons.first().locator('.season-entry-detail').isVisible())errors.push(width+' '+slug+' season details did not expand in place');
      }
     }
     await page.locator('[data-profile-tab="rivalries"]').click();
     const rivalryDisclosure=page.locator('#rivalry-analytics .profile-inline-disclosure');
     if(await rivalryDisclosure.count()!==1)errors.push(width+' '+slug+' expandable rivalry analysis missing');
     else{
      await rivalryDisclosure.locator(':scope > summary').click();
      if(!await rivalryDisclosure.locator(':scope > .profile-inline-detail').isVisible())errors.push(width+' '+slug+' rivalry details did not expand');
     }
     await page.locator('[data-profile-tab="advanced"]').click();
     const deepControls=page.locator('#franchise-legends .profile-deep-controls');
     if(await deepControls.count()!==1)errors.push(width+' '+slug+' Deep Stats expansion controls missing');
     else{
      await deepControls.locator('[data-expand-all]').click();
      if(!await page.locator('#front-office-archive .profile-deep-disclosure').evaluate(el=>el.open))errors.push(width+' '+slug+' Expand all did not open research');
      await deepControls.locator('[data-collapse-all]').click();
      if(await page.locator('#front-office-archive .profile-deep-disclosure').evaluate(el=>el.open))errors.push(width+' '+slug+' Collapse all did not close research');
     }
     const deepDisclosure=page.locator('#franchise-legends .profile-deep-disclosure');
     if(await deepDisclosure.count()!==1)errors.push(width+' '+slug+' deep research accordion missing');
     else{
      await deepDisclosure.locator(':scope > summary').click();
      if(!await deepDisclosure.locator('.profile-inline-detail').isVisible())errors.push(width+' '+slug+' player history not expanded in place');
     }
     if(width===390&&slug==='stover'){
      await page.locator('[data-profile-tab="seasons"]').click();
      await page.locator('#season-history').scrollIntoViewIfNeeded();
      const originalY=await page.evaluate(()=>window.scrollY);
      await page.goto(baseUrl+'analytics/manager-report-cards.html?manager=Stover',{waitUntil:'domcontentloaded'});
      await page.goBack({waitUntil:'networkidle'});
      // Restoration can follow browser history, BFCache, and late profile layout.
      // Require the same selected tab and actual scroll position, allowing up to 1.8s.
      await page.waitForFunction(expected=>{
       const selected=document.querySelector('[data-profile-tab="seasons"]')?.getAttribute('aria-selected')==='true';
       return selected&&Math.abs(window.scrollY-expected)<=250;
      },originalY,{timeout:1800}).catch(()=>{});
      const restored=await page.evaluate(()=>({y:window.scrollY,tab:document.querySelector('[data-profile-tab="seasons"]')?.getAttribute('aria-selected')}));
      if(restored.tab!=='true')errors.push(width+' '+slug+' returning from report lost selected season tab');
      if(Math.abs(restored.y-originalY)>250)errors.push(width+' '+slug+' returning from report lost reading position');
     }
     // Returning through BFCache may restore the selected category while
     // leaving the optional archive disclosure closed. Open it before
     // exercising its secondary controls.
     const postReturnSwitcher=page.locator('details.profile-section-switcher');
     if(!await postReturnSwitcher.isVisible())
      await page.locator('.manager-home-hub button[data-profile-jump="seasons"]').click();
     if(await postReturnSwitcher.isVisible()&&!await postReturnSwitcher.evaluate(el=>el.open))
      await postReturnSwitcher.locator(':scope > summary').click();
     if(!await postReturnSwitcher.isVisible())
      errors.push(width+' '+slug+' archive navigation unreachable after browser back');
     for(const category of ['overview','seasons','rivalries','advanced']){
      const button=page.locator('[data-manager-profile-tabs] button[data-profile-tab="'+category+'"]');
      await button.click();
      // WebKit can restore a tab from BFCache before the client-side selection
      // callback has finished; wait for the actual selected + visible state,
      // without changing the assertions or counting a timed-out state as green.
      const expectedGuide=({overview:'Career overview',seasons:'Each Year',rivalries:'Head-to-Head',advanced:'Deep Stats'})[category];
      const sectionId={overview:'franchise-story',seasons:'season-history',rivalries:'head-to-head',advanced:'franchise-encyclopedia'}[category];
      await page.waitForFunction(({tab,guide,section})=>{
       const selected=document.querySelector('[data-manager-profile-tabs] button[data-profile-tab="'+tab+'"]');
       const help=document.querySelector('.profile-tab-guide');
       const panel=document.getElementById(section);
       return selected?.getAttribute('aria-selected')==='true'&&help?.textContent?.includes(guide)&&panel&&getComputedStyle(panel).display!=='none'&&panel.getClientRects().length>0;
      },{tab:category,guide:expectedGuide,section:sectionId},{timeout:2600}).catch(()=>{});
      if(await button.getAttribute('aria-selected')!=='true')errors.push(width+' '+slug+' '+category+' tab did not activate');
      const activeGuide=await page.locator('.profile-tab-guide').innerText();
      if(!activeGuide.includes(expectedGuide))
       errors.push(width+' '+slug+' category navigation has no visible active-section explanation');
      if(!await page.locator('#'+sectionId).isVisible())errors.push(width+' '+slug+' '+category+' content hidden');
     }
    }
    if(width===390){
     await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
     await page.waitForTimeout(120);
     const nav=page.locator('#profile-navigation');
     if(!await nav.isVisible())errors.push(width+' '+slug+' section navigation unavailable');
     const positioning=await nav.evaluate(el=>getComputedStyle(el).position);
     const siteHeader=page.locator('header.nav');
     const sitePosition=await siteHeader.evaluate(el=>getComputedStyle(el).position);
     if(sitePosition!=='sticky')errors.push(width+' '+slug+' primary site header not sticky on mobile');
     if(positioning==='sticky'||positioning==='fixed')
      errors.push(width+' '+slug+' second persistent section bar overlaps reading area');
     const locationLabel=nav.locator('.profile-location-label');
     if(!await locationLabel.isVisible())errors.push(width+' '+slug+' manager and section context not visible');
     if(await page.locator('.profile-back-to-sections').isVisible())errors.push(width+' '+slug+' obsolete floating navigation overlaps sticky tabs');
    }
    const managerId=slug==='tom'?'Tom':slug==='jmid'?'JMid':slug[0].toUpperCase()+slug.slice(1);
    const awardData=(await (await page.request.get(baseUrl+'data/waiver_award_candidates.json')).json()).managers[managerId]?.[0];
    const tradeSides=(await (await page.request.get(baseUrl+'data/v9_trade_engine.json')).json()).sides;
    const tradeData=tradeSides.filter(x=>x.manager===managerId&&x.direct_edge>0).sort((a,b)=>b.direct_edge-a.direct_edge)[0];
    if(await page.locator('#franchise-encyclopedia').getAttribute('data-encyclopedia-updated')!=='yes')errors.push(width+' '+slug+' shared encyclopedia renderer did not update');
    const waiverCard=page.locator('#franchise-encyclopedia [data-encyclopedia-waiver]');
    const tradeCard=page.locator('#franchise-encyclopedia [data-encyclopedia-trade]');
    if(await waiverCard.count()!==1||!awardData)errors.push(width+' '+slug+' waiver card or source missing');
    else{
     const heading=await waiverCard.locator('h3').innerText();
     const detail=await waiverCard.locator('p').innerText();
     if(heading.trim()!==awardData.player||!detail.includes(awardData.points.toFixed(2))||
        !detail.includes('+'+awardData.par.toFixed(2))||!detail.includes(String(awardData.acquisitionType)))
      errors.push(width+' '+slug+' waiver card does not match its source');
    }
    if(await tradeCard.count()!==1||!tradeData)errors.push(width+' '+slug+' trade card or source missing');
    else{
     const heading=await tradeCard.locator('h3').innerText();
     const detail=await tradeCard.locator('p').innerText();
     if(heading.trim()!==tradeData.assets.join(' + ')||
        !detail.includes('+'+tradeData.direct_edge.toFixed(1))||
        !detail.includes(Number(tradeData.starter_points).toFixed(2)))
      errors.push(width+' '+slug+' trade card does not match its source');
    }
    // JavaScript-disabled visitors must see neutral archive navigation, never stale model claims.
    {
     const noScript=await browser.newContext({viewport:{width,height:844},javaScriptEnabled:false});
     try{
      const staticPage=await noScript.newPage();
      await staticPage.goto(baseUrl+route,{waitUntil:'load',timeout:30000});
      for(const type of ['waiver','trade']){
       const card=staticPage.locator('#franchise-encyclopedia [data-encyclopedia-'+type+']');
       if(await card.locator('h3').innerText()!==(type==='waiver'?'Player history':'Trade history')||
          !(await card.locator('p').innerText()).includes(type==='waiver'?'Explore recorded players and pickups in the full profile.':'Explore recorded trades and outcomes in the full profile.'))
        errors.push(width+' '+route+' no-JS source card exposes outdated '+type+' content');
       if(await card.locator('a[href*="../'+slug+'.html#"]').count()!==1)
        errors.push(width+' '+route+' no-JS archival '+type+' link missing');
      }
     }finally{await noScript.close()}
    }
    const encyclopedia=page.locator('#franchise-encyclopedia');
    if(await encyclopedia.count()!==1)errors.push(width+' '+slug+' missing franchise encyclopedia');
    else{
     const chapterLinks=encyclopedia.locator('a[href*="../'+slug+'.html#"]');
     if(await chapterLinks.count()!==3)errors.push(width+' '+slug+' encyclopedia missing three archive chapter links');
     const archiveResponse=await page.request.get(new URL('../'+slug+'.html',baseUrl+route).toString());
     const archiveBody=await archiveResponse.text();
     for(const fragment of ['franchise-dossier','franchise-history-v915','v9-front-office']){
      if(!archiveBody.includes('id="'+fragment+'"'))errors.push(width+' '+slug+' archive chapter target missing: '+fragment);
     }
    }
    const historyLink=page.locator('a[href="../'+slug+'.html#franchise-history-v915"]');
    if(await historyLink.count()<1)errors.push(width+' '+route+' missing deep link to historical player/waiver/trade dossier');
    else{
     const target=await page.request.get(new URL('../'+slug+'.html',baseUrl+route).toString());
     if(!target.ok()||!(await target.text()).includes('id="franchise-history-v915"'))errors.push(width+' '+route+' historical dossier target unavailable');
     await historyLink.first().click();
     await page.waitForURL('**/managers/'+slug+'.html#franchise-history-v915',{timeout:5000});
     if(!(await page.locator('#franchise-history-v915').isVisible()))errors.push(width+' '+route+' historical dossier fragment failed after click');
     await page.goBack({waitUntil:'networkidle'});
    }
    // The modern profile is the single main experience. Keep the historic
    // encyclopedia URL and deep chapter links, without a duplicate teaser.
    const dossierLink=page.locator('a[href="../'+slug+'.html"]');
    if(await page.locator('main .hero a[href="../'+slug+'.html"]').count())errors.push(width+' '+route+' historical dossier must not compete in opening hero');
    const dossierResponse=await page.request.get(new URL('../'+slug+'.html',baseUrl+route).toString());
    if(dossierResponse.status()!==200)errors.push(width+' '+route+' historical franchise dossier URL unavailable');
   }
   if(route==='analytics/awards-show.html'){
    const buttons=page.locator('#years button');
    if(await buttons.count()<2)errors.push(width+' Awards Show year buttons failed to render');
    else{
     await buttons.last().click();
     const chosen=await buttons.last().getAttribute('data-year');
     if(!(await page.locator('#heading').innerText()).includes(chosen))errors.push(width+' Awards Show year selection not reflected');
     for(const {year,manager,era,points,weeks} of expectedPunishments){
      await page.locator('#years button[data-year="'+year+'"]').click();
      const award=page.locator('#awards [data-shitter-award="'+year+'"]');
      if(await award.count()!==1||!(await award.innerText()).includes(manager)||
         !(await award.innerText()).includes(era==='ESPN'?'Last place in losers bracket':points.toFixed(2)+' points'))
       errors.push(width+' Awards Show '+year+' Shitter punishment missing or conflated with regular season');
     }
     await page.locator('#years button[data-year="2026"]').click();
     if(await page.locator('#awards [data-shitter-award]').count()!==0)
      errors.push(width+' Awards Show invented a 2026 Shitter before the season ended');
    }
   }
   if(route==='seasons/historical-awards.html'){
    const select=page.locator('#year');
    await select.waitFor({state:'visible',timeout:8000}).catch(()=>{});
    if(await select.count()===1){
     for(const {year,manager,era,points,weeks} of expectedPunishments){
      await select.selectOption(year);
      const awards=await page.locator('#awards').innerText();
      if(!awards.includes('Shitter of the Year')||!awards.includes(manager)||!awards.includes(era==='ESPN'?'Last in losers bracket':points.toFixed(2)+' cumulative points')||
         !awards.includes('The Basement'))
       errors.push(width+' '+year+' historical award list lacks separate punishment and regular-season Basement');
     }
     await select.selectOption('2026');
     if((await page.locator('#awards').innerText()).includes('Shitter of the Year'))
      errors.push(width+' historical awards invented incomplete 2026 Shitter');
    }
   }
   if(route.startsWith('managers/')&&slugs.includes(route.slice('managers/'.length,-'.html'.length))&&route.endsWith('.html')){
    const slug=route.slice('managers/'.length,-'.html'.length);
    const body=await page.locator('body').innerText();
    if(!body.includes('Franchise'))errors.push(width+' '+route+' missing legacy dossier content');
    if(!await page.locator('[data-canonical-manager-record]').count())errors.push(width+' '+route+' missing canonical career binding');
   }
   if(route==='analytics/record-holders.html'){
    const ownership=page.locator('#unified-ownership-preview');
    await ownership.locator('.ownership-row').first().waitFor({timeout:15000});
    if(await ownership.locator('.ownership-row').count()!==6)errors.push(width+' ownership preview should show six managers');
    for(const label of ['Hall of Fame','Hall of Shame','Historical','Exclusive','Overall']){
     const button=ownership.getByRole('button',{name:label,exact:true});
     await button.click();
     if(await button.getAttribute('aria-pressed')!=='true')errors.push(width+' ownership selection '+label);
     const scores=await ownership.locator('.ownership-score').allTextContents();
     if(scores.some((v,i)=>i&&Number(v)>Number(scores[i-1])))errors.push(width+' ownership ranking order '+label);
    }
    await ownership.locator('.ownership-row summary').first().click();
    if(!await ownership.locator('.ownership-row[open] .ownership-records li').count())errors.push(width+' ownership details missing');
    await ownership.locator('.ownership-more').click();
    if(await ownership.locator('.ownership-row').count()<10)errors.push(width+' full ownership leaderboard missing managers');
    await ownership.locator('.ownership-more').click();
    if(await ownership.locator('.ownership-row').count()!==6)errors.push(width+' ownership collapse failed');

    await page.locator('#record-leaders .leader-card').first().waitFor({timeout:10000});
    const cards=await page.locator('#record-leaders .leader-card').count();
    const remaining=await page.locator('#record-other .leader-card').count();
    const kinds=await page.locator('#record-categories .category-card').count();
    const expandedKinds=await page.locator('#expanded-record-categories .category-card').count();
    const tabs=page.locator('#record-family-nav button');
    const countLabel=await page.locator('#record-count-summary').innerText();
    if(expandedKinds!==44||await tabs.count()!==6||!countLabel.includes('44 expanded categories')||!countLabel.includes('16 established categories'))
     errors.push(width+' Recordholders failed to load all 44 expanded categories');
    const archiveDisclosure=page.locator('#complete-record-index details.records-archive-disclosure');
    if(await archiveDisclosure.count()===1)await archiveDisclosure.locator('summary').click();
    const career= tabs.filter({hasText:'Career ('});
    await career.click();
    const familyCount=await page.locator('#expanded-record-categories .category-card').count();
    if(familyCount<1||familyCount>=44||await career.getAttribute('aria-pressed')!=='true')
     errors.push(width+' Recordholders family filter did not change visible categories');
    await tabs.first().click();
    const restored=await page.locator('#expanded-record-categories .category-card').count();
    if(restored!==44)errors.push(width+' Recordholders failed to restore all 44 expanded records');
    const evidenceLink=page.locator('#expanded-record-categories .category-card a[href^="expanded-records.html?"]').first();
    if(await evidenceLink.count()!==1)errors.push(width+' expanded record evidence deep link missing');
    if(cards<1||cards+remaining!==14||kinds!==16)
     errors.push(width+' record holders mismatch: '+cards+' leaders, '+remaining+' remaining, '+kinds+' categories');
    const first=await page.locator('#record-leaders .leader-card').first().innerText();
    if(!first.includes('record'))
     errors.push(width+' record holder leaderboard count missing');
    const disclosures=page.locator('#record-categories .record-context');
    if(await disclosures.count()!==16)
     errors.push(width+' missing next-manager comparisons on record categories');
    else{
     // The legacy 16-category catalog is intentionally collapsed for readers.
     // Open its parent disclosure before testing a nested comparison control.
     await page.locator('details.legacy-record-disclosure').filter({has:page.locator('#record-categories')}).evaluate(element=>{element.open=true;});
     if(await page.locator('#legacy-ownership-collections').count()!==1)errors.push(width+' original collection ownership disclosure missing');
     await disclosures.first().locator('summary').click();
     const detail=await disclosures.first().innerText();
     if(!detail.includes('Next-best different manager:')||!detail.includes('Gap to the record:'))
      errors.push(width+' record comparison disclosure does not show its evidence');
    }
    const espnLast=page.locator('#espn-last-place-history');
    if(await espnLast.locator('a.placement-shame-row').count()!==4)
     errors.push(width+' missing four verified ESPN-era last-place finishes');
    const placement=page.locator('#placement-statistics');
    if(await placement.count()!==1)
     errors.push(width+' finishing-statistics comparison missing');
    else{
     await placement.locator('summary').click();
     const tableRows=await placement.locator('tbody tr').count();
     if(tableRows!==26)
      errors.push(width+' expected fourteen all-era and twelve Sleeper-era manager summaries, got '+tableRows);
    }
    const links=await page.locator('#record-leaders .leader-card').evaluateAll(nodes=>nodes.every(n=>n.getAttribute('href')?.includes('record-books.html?manager=')));
    if(!links)errors.push(width+' record holder links broken');
   }
   if(route==='managers/record-books.html'){
    const primary=width<650?page.locator('header details.compact-secondary-nav'):page.locator('header nav.records-primary-nav');
    if(await primary.count()!==1)
     errors.push(width+' Manager Record Books primary navigation missing');
    else{
     if(width<650){
      if(await primary.evaluate(el=>el.open))errors.push(width+' Manager Record Books compact navigation must start collapsed');
      await primary.locator(':scope > summary').click();
     }
     for(const href of ['../index.html','../managers/','../analytics/records.html','../analytics/record-holders.html','../analytics/manager-report-cards.html']){
      if(await primary.locator('a[href="'+href+'"]').count()!==1)
       errors.push(width+' Manager Record Books missing destination '+href);
      else if(width<650&&!await primary.locator('a[href="'+href+'"]').isVisible())
       errors.push(width+' Manager Record Books compact destination inaccessible '+href);
     }
     const tinyTargets=await primary.locator('a').evaluateAll(links=>links.filter(link=>{const r=link.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<44}).map(link=>link.textContent.trim()));
     if(tinyTargets.length)errors.push(width+' Manager Record Books links too small to tap: '+tinyTargets.join(', '));
    }
    const recordJump=page.locator('nav.record-jump-nav');
    const targets=['#owned-records','#career-first','#notable-matchups','#expanded-manager-records','#certified-manager-portfolio','#postseason-manager-panel','#opponents','#seasons'];
    // Personal record sections load from canonical JSON after the static nav
    // mounts. Let the target exist before judging a navigable anchor.
    await page.locator('#opponents').waitFor({state:'attached',timeout:7000}).catch(()=>{});
    await page.locator('#seasons').waitFor({state:'attached',timeout:7000}).catch(()=>{});
    const jumpEntries=await recordJump.locator('a').evaluateAll(links=>links.map(link=>({
     href:link.getAttribute('href'),height:Math.round(link.getBoundingClientRect().height*10)/10
    })));
    const jumpValid=await recordJump.count()===1&&jumpEntries.length===targets.length&&
      jumpEntries.every((link,i)=>link.href===targets[i]&&link.height>=44)&&
      await page.locator('#opponents').count()===1&&await page.locator('#seasons').count()===1&&await page.locator('#certified-manager-portfolio').count()===1;
    if(!jumpValid)
     errors.push(width+' record-book section navigation or tap target invalid: '+JSON.stringify({
      links:jumpEntries,expected:targets,opponents:await page.locator('#opponents').count(),
      seasons:await page.locator('#seasons').count()
     }));
    const ownershipPanel=page.locator('#unified-manager-ownership');
    await ownershipPanel.locator('.cards').waitFor({timeout:15000});
    const ownershipEvidence=await page.evaluate(async()=>{
     const {loadUnifiedOwnership}=await import(new URL('../assets/unified-ownership-source.mjs',location.href).href);
     const data=await loadUnifiedOwnership();
     return data.rows.map(({manager,total,rank,sole,shared,positive,infamous,neutral,records})=>({manager,total,rank,sole,shared,positive,infamous,neutral,ids:records.map(r=>r.id).sort()}));
    });
    const managerActionOptions=await page.locator('#manager option').evaluateAll(nodes=>nodes.map(x=>x.value));
    const currentRecordManagers={Stilly:'stilly',Stew:'stew',Thommy:'tom',Stover:'stover',Birch:'birch',Tony:'tony',Mitch:'mitch',Kuhl:'kuhl',JMid:'jmid',Scott:'scott'};
    for(const [name,slug] of Object.entries(currentRecordManagers)){
     if(!managerActionOptions.includes(name)){errors.push(width+' missing '+name+' record-book selector');continue;}
     await page.locator('#manager').selectOption(name);
     const evidence=ownershipEvidence.find(r=>r.manager===name);
     const displayed=await ownershipPanel.locator('.cards .card strong').allTextContents();
     const expectedOwnership=evidence?[String('#'+evidence.rank),...['total','sole','shared','positive','infamous','neutral'].map(k=>String(evidence[k]))]:[];
     if(JSON.stringify(displayed)!==JSON.stringify(expectedOwnership))errors.push(width+' '+name+' combined ownership summary mismatch');
     const ids=await ownershipPanel.locator('[data-unified-ownership-record]').evaluateAll(nodes=>nodes.map(n=>n.dataset.unifiedOwnershipRecord).sort());
     if(JSON.stringify(ids)!==JSON.stringify(evidence?.ids||[]))errors.push(width+' '+name+' combined ownership record IDs mismatch');
     const urls=await page.locator('#manager-destination a').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));
     if(urls.length!==2||urls[0]!=='./'+slug+'/'||urls[1]!=='../analytics/manager-report-cards.html?manager='+encodeURIComponent(name))
      errors.push(width+' '+name+' missing correct profile/report-card record-book shortcuts');
     const returnLabel=await page.locator('#manager-destination a').first().innerText();
     const title=await page.locator('#record-book-title').innerText();
     if(title!==name+'’s record book'||!returnLabel.includes('Back to '+name+'’s profile'))
      errors.push(width+' '+name+' manager identity or return link missing from personal record book');
     const nextLinks=await page.locator('#record-next-links a').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));
     if(nextLinks.length!==3||nextLinks[0]!=='./'+slug+'/'||
        nextLinks[1]!=='../analytics/manager-report-cards.html?manager='+encodeURIComponent(name)||
        nextLinks[2]!=='../analytics/record-holders.html')
      errors.push(width+' '+name+' personal records lack connected next-chapter navigation');
    }
    await page.locator('#manager').selectOption('Stilly');
    const sig=page.locator('#expanded-manager-records');
    await sig.locator('.records-lab-tile').first().waitFor({timeout:12000});
    const sigText=await sig.innerText();
    // Signature portfolio research is a separately dated archive. Check the
    // displayed disclosure against the file's actual source coverage, never
    // conflate it with the independently refreshed canonical career core.
    const archiveResponse=await page.request.get(baseUrl+'data/expanded_records_verified_v1.json');
    if(!archiveResponse.ok())errors.push(width+' expanded signature research source unavailable');
    const signatureArchive=archiveResponse.ok()?await archiveResponse.json():null;
     const researchScope=signatureArchive?.scope||'';
     const rivalWins=signatureArchive?.categories.find(c=>c.key==='rival-wins')?.leaders.filter(r=>r.manager==='Stilly').sort((a,b)=>a.rank-b.rank)[0]?.evidence?.wins;
    if(sigText.includes('undefined')||sigText.includes('NaN')||!sigText.includes('Research snapshot:')||!sigText.includes(researchScope)||
       !sigText.includes('2017 · Week 9 vs Tony · Win')||
       !sigText.includes('2017 (3rd) · 2023 (1st) · 2024 (2nd)')||
       !Number.isInteger(rivalWins)||!sigText.includes(rivalWins+' wins'))
     errors.push(width+' Stilly signature research lacks truthful source cutoff, verified game, podium, or rivalry context');
    if(width===390){
     const tiles=await sig.locator('.records-lab-tile').evaluateAll(els=>els.map(el=>({width:el.getBoundingClientRect().width,right:el.getBoundingClientRect().right})));
     if(tiles.length<6||tiles.some(x=>x.width<290||x.right>width+2))
      errors.push(width+' manager signature cards cramped or overflowing on mobile');
    }
    const career=(await (await page.request.get(baseUrl+'data/fellas-central-career-v1.json')).json()).core.managers.Stilly;
    const expected=career.w+'–'+career.l+(career.t?'–'+career.t:'');
    if(!(await page.locator('#profile').innerText()).includes(expected))errors.push(width+' historical archive did not render canonical Stilly WLT '+expected);
    const typography=await page.locator('#profile .card').first().evaluate(card=>{
     const label=card.querySelector('small'),value=card.querySelector('strong');
     if(!label||!value)return null;
     const labelBox=label.getBoundingClientRect(),valueBox=value.getBoundingClientRect();
     const computed=getComputedStyle(value);
     return {display:computed.display,lineHeight:parseFloat(computed.lineHeight),
      labelBottom:labelBox.bottom,valueTop:valueBox.top,cardRight:card.getBoundingClientRect().right,
      viewport:document.documentElement.clientWidth};
    });
    if(!typography||typography.display!=='block'||typography.lineHeight<28||
       typography.valueTop-typography.labelBottom<6||typography.cardRight>typography.viewport+2)
     errors.push(width+' career record book labels and figures remain cramped or overflow');
    const rowSpacing=await page.locator('#profile table').first().locator('tbody tr').first().locator('td').first().evaluate(cell=>{
     const cs=getComputedStyle(cell);return {lineHeight:parseFloat(cs.lineHeight),padding:parseFloat(cs.paddingTop)};
    });
    if(rowSpacing.lineHeight<20||rowSpacing.padding<11)
     errors.push(width+' career record book table typography too tight');
    if(width===390){
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+2);
     if(overflow)errors.push(width+' career record book causes full-page horizontal overflow');
    }
    // The recovered manager record archive uses Thommy, not the legacy Tom alias.
    const managerOptions=await page.locator('#manager option').evaluateAll(opts=>opts.map(x=>x.value));
    if(!managerOptions.includes('Thommy')||!managerOptions.includes('Schermerhorn')||managerOptions.includes('Tom'))
     errors.push(width+' historical record book must distinguish Thommy and Schermerhorn without ambiguous Tom');
    else{
     await page.locator('#manager').selectOption('Thommy');
     const thommyProfile=await page.locator('#profile').innerText();
     const thommyCareer=(await (await page.request.get(baseUrl+'data/fellas-central-career-v1.json')).json()).core.managers.Thommy;
     const thommyCareerRecord=thommyCareer.w+'–'+thommyCareer.l+(thommyCareer.t?'–'+thommyCareer.t:'');
     if(!thommyProfile.includes('Recorded postseason matchups')||!thommyProfile.includes(thommyCareerRecord)||
        !thommyProfile.includes('241.00')||!thommyProfile.includes('NFL Weeks 15–16 combined')||
        !((await page.locator('#manager-destination a').first().getAttribute('href'))||'').endsWith('tom/'))
      errors.push(width+' Thommy historical record must retain his own career and current profile');
     await page.locator('#manager').selectOption('Schermerhorn');
     const historicalProfile=await page.locator('#profile').innerText();
     if(!historicalProfile.includes('12–13')||!historicalProfile.includes('25 games')||
        await page.locator('#manager-destination a').count()!==0||
        !(await page.locator('#manager-destination').innerText()).includes('Historical manager'))
      errors.push(width+' Schermerhorn historical record is merged or has invalid current-profile link');
     // Linked records should retain the requested manager on initial page load.
     await page.goto(baseUrl+'managers/record-books.html?manager=Birch#owned-records',{waitUntil:'networkidle'});
     if(await page.locator('#manager').inputValue()!=='Birch'||
        (await page.locator('#record-book-title').innerText())!=='Birch’s record book'||
        !(await page.locator('#manager-destination').innerText()).includes('Back to Birch’s profile')||
        !(await page.locator('#manager-destination').innerText()).includes('View report card'))
      errors.push(width+' Birch deep-linked record book did not select correct manager and return path');
    }
   }
   if(route==='managers/stilly/'){
    // Keep a source request unresolved and ensure static archive numbers are hidden while loading.
    const slow=await context.newPage();
    let releaseSource;
    const held=new Promise(resolve=>{releaseSource=resolve});
    await slow.route('**/data/waiver_award_candidates.json',async intercepted=>{
     await held;
     try{await intercepted.continue()}catch{}
    });
    try{
     await slow.goto(baseUrl+route,{waitUntil:'domcontentloaded',timeout:30000});
     await slow.locator('#franchise-encyclopedia[data-encyclopedia-updated="loading"]').waitFor({state:'attached',timeout:5000});
     const loadingCards=await slow.locator('[data-encyclopedia-waiver], [data-encyclopedia-trade]').allInnerTexts();
     if(loadingCards.length!==2||loadingCards.some(t=>!t.includes('Loading player and trade history')))
      errors.push(width+' '+route+' source loading exposes stale highlight text');
    }finally{
     releaseSource();
     await slow.close();
    }
    // Fault injection: source failure must not leak stale hardcoded award numbers.
    const failure=await context.newPage();
    await failure.route('**/data/waiver_award_candidates.json',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"injected"}'}));
    await failure.goto(baseUrl+route,{waitUntil:'networkidle',timeout:30000});
    await failure.locator('#franchise-encyclopedia[data-encyclopedia-updated="unavailable"]').waitFor({state:'attached',timeout:8000});
    const status=await failure.locator('#franchise-encyclopedia').getAttribute('data-encyclopedia-updated');
    const waiver=await failure.locator('[data-encyclopedia-waiver]').innerText();
    const trade=await failure.locator('[data-encyclopedia-trade]').innerText();
    if(status!=='unavailable'||!waiver.includes('Pickup history unavailable')||!trade.includes('Trade history unavailable'))
     errors.push(width+' '+route+' failed-source encyclopedia did not fail closed');
    if(waiver.includes('125.20')||trade.includes('453.4')||trade.includes('198.0'))
     errors.push(width+' '+route+' failed-source encyclopedia leaked hardcoded historic evidence');
    await failure.close();
    // A 200 response with corrupt evidence is just as dangerous as an HTTP outage.
    const corrupt=await context.newPage();
    await corrupt.route('**/data/waiver_award_candidates.json',async intercepted=>{
     const original=await intercepted.fetch();
     const json=await original.json();
     json.managers.Stilly[0].points=null;
     await intercepted.fulfill({response:original,json});
    });
    await corrupt.goto(baseUrl+route,{waitUntil:'networkidle',timeout:30000});
    await corrupt.locator('#franchise-encyclopedia[data-encyclopedia-updated="unavailable"]').waitFor({state:'attached',timeout:8000});
    const corruptStatus=await corrupt.locator('#franchise-encyclopedia').getAttribute('data-encyclopedia-updated');
    const corruptText=await corrupt.locator('#franchise-encyclopedia').innerText();
    if(corruptStatus!=='unavailable'||!corruptText.includes('Pickup history unavailable')||!corruptText.includes('Trade history unavailable'))
     errors.push(width+' '+route+' malformed encyclopedia evidence did not fail closed');
    if(corruptText.includes('NaN')||corruptText.includes('125.20'))
     errors.push(width+' '+route+' malformed encyclopedia source exposed invalid or stale numbers');
    await corrupt.close();
    // Metadata can be malformed even when the measured points are valid.
    const missingType=await context.newPage();
    await missingType.route('**/data/waiver_award_candidates.json',async intercepted=>{
     const original=await intercepted.fetch();
     const json=await original.json();
     json.managers.Stilly[0].acquisitionType=null;
     await intercepted.fulfill({response:original,json});
    });
    await missingType.goto(baseUrl+route,{waitUntil:'networkidle',timeout:30000});
    await missingType.locator('#franchise-encyclopedia[data-encyclopedia-updated="unavailable"]').waitFor({state:'attached',timeout:8000});
    const missingTypeStatus=await missingType.locator('#franchise-encyclopedia').getAttribute('data-encyclopedia-updated');
    const missingTypeText=await missingType.locator('#franchise-encyclopedia').innerText();
    if(missingTypeStatus!=='unavailable'||!missingTypeText.includes('Pickup history unavailable'))
     errors.push(width+' '+route+' waiver with missing acquisition evidence did not fail closed');
    await missingType.close();
    // Verify that malformed trade-side evidence also fails closed, not just waiver data.
    const corruptTrade=await context.newPage();
    await corruptTrade.route('**/data/v9_trade_engine.json',async intercepted=>{
     const original=await intercepted.fetch();
     const json=await original.json();
     const side=json.sides.filter(x=>x.manager==='Stilly'&&x.direct_edge>0)
      .sort((a,b)=>b.direct_edge-a.direct_edge)[0];
     if(!side)throw Error('No qualifying Stilly trade-side evidence for fault injection');
     side.starter_points=null;
     await intercepted.fulfill({response:original,json});
    });
    await corruptTrade.goto(baseUrl+route,{waitUntil:'networkidle',timeout:30000});
    await corruptTrade.locator('#franchise-encyclopedia[data-encyclopedia-updated="unavailable"]').waitFor({state:'attached',timeout:8000});
    const badTradeStatus=await corruptTrade.locator('#franchise-encyclopedia').getAttribute('data-encyclopedia-updated');
    const badTradeText=await corruptTrade.locator('#franchise-encyclopedia').innerText();
    if(badTradeStatus!=='unavailable'||!badTradeText.includes('Trade history unavailable')||!badTradeText.includes('Pickup history unavailable'))
     errors.push(width+' '+route+' malformed trade evidence did not fail closed');
    if(badTradeText.includes('NaN')||badTradeText.includes('453.4'))
     errors.push(width+' '+route+' malformed trade source exposed invalid or stale numbers');
    await corruptTrade.close();
   }
   }catch(e){
    const routeName=route||'index.html';
    const message='Route audit interrupted: '+(e?.message||String(e));
    errors.push(width+' '+routeName+' route audit exception: '+(e?.stack||String(e)));
    // Preserve one audit row per attempted page, even for early navigation failures.
    if(!pageAudits.some(a=>a.route===routeName&&a.width===width))
     pageAudits.push({route:routeName,width,failed:true,findings:[message]});
   }finally{
    try{await page.close()}catch(e){errors.push(width+' '+route+' page cleanup error: '+String(e))}
    completedPages++;
   }
  }
  await context.close();
 }
}catch(e){errors.push('Fatal browser suite error: '+(e?.stack||String(e)))}finally{if(browser)try{await browser.close()}catch(e){errors.push('Browser cleanup error: '+String(e))}server.close()}
if(completedPages!==routes.length*(useWebkit?1:2))errors.push('Incomplete browser coverage: completed '+completedPages+' of '+routes.length*(useWebkit?1:2)+' planned page visits');
// Preserve machine-readable browser outcomes for failed and successful CI attempts.
await fs.mkdir(path.join(root,'data-integrity'),{recursive:true});
await fs.writeFile(path.join(root,'data-integrity',(preflight?'browser-preflight-':'browser-release-')+engine.toLowerCase()+'.json'),
 JSON.stringify({engine,viewports:useWebkit?[390]:[390,1280],plannedRoutes:routes.length,plannedPageVisits:routes.length*(useWebkit?1:2),attemptedPages,completedPages,passed:errors.length===0&&completedPages===routes.length*(useWebkit?1:2),pageAudits,errors},null,2)+'\n');
if(errors.length){console.error(engine+' browser release test FAILED:\n'+errors.map(x=>' - '+x).join('\n'));process.exitCode=1}
else console.log(engine+' browser release test PASS with JS and interactive archive checks');
