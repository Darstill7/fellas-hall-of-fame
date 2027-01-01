import {chromium,webkit} from 'playwright';
import http from 'node:http';import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.cwd(),prefix='/fellas-hall-of-fame/',out='/tmp/fellas-experience-v60',engine=process.argv[2],runner={chromium,webkit}[engine];
assert(runner,'Choose chromium or webkit');await fs.mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{try{let url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith(prefix))throw Error('outside');let rel=decodeURIComponent(url.pathname.slice(prefix.length));if(!rel||rel.endsWith('/'))rel+='index.html';let file=path.resolve(root,rel);if(!file.startsWith(root+path.sep))throw Error('outside');let body=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await runner.launch({headless:true});const failures=[],metrics=[];
const bounded=async(p,ms,label)=>{let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' exceeded '+ms+'ms')),ms)})])}finally{clearTimeout(timer)}};
try{for(const width of [320,390,1280]){
 let context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});let page=await context.newPage();let damaged=false;
 async function visit(route,ready){await page.goto(base+route,{waitUntil:'domcontentloaded'});await page.locator(ready).first().waitFor({timeout:20000});await page.locator('.fellas-app-nav').waitFor();assert.equal(await page.locator('.fellas-app-nav a').count(),5);assert.deepEqual(await page.locator('.fellas-app-nav a').allTextContents(),['Home','My Team','League','Front Office','History']);assert.equal(await page.locator('.fellas-app-nav a[aria-current]').count(),1);const d=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));assert(d.scroll<=d.viewport+6,'Horizontal overflow '+JSON.stringify(d));metrics.push({width,route,...d});await page.screenshot({path:out+'/'+engine+'-'+width+'-'+(route||'home').replace(/[^a-z0-9]+/gi,'-')+'.png',animations:'disabled'});}
 async function check(name,fn){console.log('START',engine,width,name);try{if(name!=='home'){if(damaged){await bounded(context.close(),8000,'Damaged context close');context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});await context.addInitScript(()=>{try{if(!localStorage.getItem('fellas.franchise.v1'))localStorage.setItem('fellas.franchise.v1','Stilly')}catch{}});damaged=false;}else await bounded(page.close({runBeforeUnload:false}),8000,'Previous page close');page=await context.newPage();}page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(25000);await fn();console.log('PASS',engine,width,name)}catch(e){damaged=true;failures.push({width,name,error:String(e),url:page.url()});console.log('FAIL',engine,width,name,String(e));await bounded(page.screenshot({path:out+'/'+engine+'-'+width+'-failure-'+name+'.png',timeout:5000}),7000,'Failure screenshot').catch(e=>console.log('Screenshot unavailable',String(e)))}}
 await check('home',async()=>{await page.goto(base+'legacy-home.html');
 await page.locator('#who:enabled').waitFor();
 assert.equal(await page.locator('#quick a').count(),3);
 assert.equal(await page.locator('.nav a').count(),5);
 await visit('?view=dashboard','.hq40-briefing-item');await page.locator('#my-manager').selectOption('Stilly');await page.locator('.hq60-next').waitFor();assert(!await page.locator('.standing:not(.head)').first().isVisible());assert.match(await page.locator('[data-hq60-records]').getAttribute('href'),/manager=Stilly/);await page.locator('.fellas-app-nav [data-app-tab=league]').click();await page.locator('.standing:not(.head)').first().waitFor();assert.equal(await page.locator('.standing:not(.head)').count(),10);assert(!await page.locator('#matchups').isVisible());assert(!await page.locator('.league-depth').evaluate(e=>e.open));await page.locator('[data-league-view=scores]').click();await page.locator('#matchups .matchup').first().waitFor();assert(!await page.locator('#standings').isVisible());assert.equal(await page.locator('[data-league-view=scores]').getAttribute('aria-current'),'page');assert.equal(await page.locator('.fellas-app-nav [data-app-tab=league]').getAttribute('aria-current'),'page');await page.goBack({waitUntil:'commit'});await page.locator('.standing:not(.head)').first().waitFor();assert.equal(new URL(page.url()).hash,'#league');await page.locator('.fellas-v31-actions a[href$="#more"]').click();await page.locator('#more .more-links').first().waitFor();await page.locator('.fellas-app-nav [data-app-tab=home]').click();await page.waitForURL(u=>u.pathname.endsWith('/legacy-home.html'));await page.locator('#who:enabled').waitFor();assert.equal(await page.locator('#who').inputValue(),'Stilly');assert.equal(await page.locator('.nav a[aria-current="page"]').innerText(),'Home');await page.locator('#dashboard-link').click();await page.locator('.hq70-franchise-link').waitFor();assert.equal(await page.locator('.hq70-franchise-link').getAttribute('href'),'managers/profile.html?manager=Stilly');await page.locator('.fellas-app-nav [data-app-tab=home]').click();await page.locator('#who:enabled').waitFor();const profile=page.locator('#identity h1 a');assert.equal(await profile.getAttribute('href'),'managers/profile.html?manager=Stilly');console.log('FRANCHISE LINK',engine,width,await profile.getAttribute('href'));await Promise.all([page.waitForURL(url=>url.pathname.endsWith('/managers/profile.html')&&url.searchParams.get('manager')==='Stilly',{waitUntil:'commit',timeout:25000}),profile.click({timeout:15000})]);await page.locator('.form').waitFor();assert.equal(await page.locator('h1').textContent(),'Stilly');assert.equal(await page.locator('nav[aria-label="Profile chapters"] a').count(),5);await page.locator('#archive').click();await page.waitForURL(url=>url.pathname.endsWith('/managers/stilly/'));await page.locator('.manager-home-hub').waitFor({timeout:20000});assert.equal(await page.locator('.manager-home-hub-tile').count(),6);});
 await check('franchise',async()=>{await visit('managers/stilly/','.manager-home-hub');assert(await page.locator('[data-profile-owned-records]').isVisible());assert.equal(await page.locator('.manager-home-hub-tile').count(),6);assert.match(await page.locator('.manager-home-trade-research a').getAttribute('href'),/trade-museum.html\?manager=Stilly/);await page.locator('.manager-home-more > summary').click();assert(await page.locator('.profile-ranked-trade-research').isVisible());});
 await check('trades',async()=>{await visit('analytics/trade-museum.html','#results .tm-card');assert(await page.locator('.tm-grade-label').count()>0);assert(!await page.locator('#scope').isVisible());await page.locator('.tm60-filter-fold > summary').click();assert(await page.locator('#scope').isVisible());await page.locator('#manager').selectOption('Stilly');await page.locator('.tm60-partners > summary').click();await page.locator('.tm-h2h-pair summary').first().click();await page.locator('.tm-h2h-pair[open] [data-h2h-trade]').first().click();assert(await page.locator('#detail').isVisible());assert(await page.locator('#detail .tm-grade-detail').count()>0);await page.locator('#close').click();});
 await check('records',async()=>{await visit('analytics/records.html','#personal-record-entry');assert(await page.locator('#record-book-v30-discovery').isVisible());assert(!await page.locator('[data-collection=highest-scoring-matchups]').evaluate(e=>e.open));await page.locator('a.pathfinder-item[href="#highest-scoring-matchups"]').click();await page.locator('#highest-scoring-matchups').waitFor();assert(await page.locator('[data-collection=highest-scoring-matchups]').evaluate(e=>e.open));});

 await check('playoff-personal',async()=>{
  await visit('analytics/playoff-race.html?manager=Thommy','#personal-summary article');
  assert.match(await page.locator('#path-manager option:checked').textContent(),/Thommy/);
  const values=await page.locator('#path-manager option').evaluateAll(es=>es.map(e=>e.value));
  assert(values.includes('Stilly'));await page.locator('#path-manager').selectOption('Stilly');
  assert.equal(new URL(page.url()).searchParams.get('manager'),'Stilly');
  assert.equal(await page.evaluate(()=>localStorage.getItem('fellas.franchise.v1')),'Stilly');
  await page.reload();await page.locator('#personal-summary article').first().waitFor();assert.equal(await page.locator('#path-manager').inputValue(),'Stilly');
 });
 await check('rivalry',async()=>{
  await visit('analytics/rivalry-war-room.html?a=Stilly&b=Stew','#games .game');
  const a=await page.locator('#a').inputValue(),b=await page.locator('#b').inputValue();assert.notEqual(a,b);
  await page.locator('#swap').click();assert.equal(await page.locator('#a').inputValue(),b);assert.equal(await page.locator('#b').inputValue(),a);
 });
 await check('season-library',async()=>{
  await visit('seasons/index.html','#standings tr');
  await page.locator('.season-year-fold>summary').click();assert(await page.locator('#season-buttons').isVisible());
  await page.locator('#season').selectOption('2025');assert.equal(new URL(page.url()).searchParams.get('year'),'2025');
 });
 await check('press-box',async()=>{
  await visit('analytics/sportscenter.html','#recap-scores .score');
  assert.equal(await page.locator('.press-publications a').count(),2);
  assert(!await page.locator('.press-archive').evaluate(e=>e.open));await page.locator('.press-archive>summary').click();assert(await page.locator('#week10-feature-title').isVisible());
 });
 for(const route of ['tuesday-hangover/2026-week-11.html','tuesday-hangover/2026-week-12.html','weekly-shitter/issue-02.html','weekly-shitter/issue-03.html']){
  await check('editorial-'+route.replace(/[^a-z0-9]+/gi,'-'),async()=>{
   await page.goto(base+route,{waitUntil:'domcontentloaded'});const contents=page.locator('.edition-contents');await contents.waitFor();assert(!await contents.evaluate(e=>e.open));
   const summary=contents.locator('summary');await summary.focus();await page.keyboard.press('Enter');assert(await contents.evaluate(e=>e.open));
   const link=contents.locator('a').first(),hash=await link.getAttribute('href');await link.click();assert.equal(new URL(page.url()).hash,hash);
   assert(await page.locator(hash).isVisible());assert.equal(await page.locator('#share').count(),1);assert.equal(await page.locator('#copy').count(),1);
   const d=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));assert(d.scroll<=d.viewport+6,'Editorial overflow '+JSON.stringify(d));metrics.push({width,route,...d});
   await page.screenshot({path:out+'/'+engine+'-'+width+'-'+route.replace(/[^a-z0-9]+/gi,'-')+'.png',animations:'disabled'});
  });
 }
 await bounded(context.close(),10000,'Context close');
}}finally{await bounded(browser.close(),10000,'Browser close').catch(e=>{failures.push({error:String(e)})});server.closeAllConnections();await new Promise(r=>server.close(r));await fs.writeFile(out+'/report.json',JSON.stringify({engine,metrics,failures},null,2))}
assert.equal(failures.length,0,JSON.stringify(failures));
