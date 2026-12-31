import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
const root=process.cwd(),prefix='/fellas-hall-of-fame/',out='/tmp/fellas-design-v31';
const engine=process.argv[2],runner={chromium,webkit}[engine];assert(runner,'Choose chromium or webkit');
await fs.mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
 try{let p=new URL(req.url,'http://localhost').pathname;if(!p.startsWith(prefix))throw Error('outside');p=decodeURIComponent(p.slice(prefix.length));if(!p||p.endsWith('/'))p+='index.html';const file=path.resolve(root,p);if(!file.startsWith(root+path.sep))throw Error('outside');const content=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(content)}catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port+prefix;
const browser=await runner.launch({headless:true,...(engine==='chromium'&&process.env.FELLAS_LOCAL_CHROME?{executablePath:process.env.FELLAS_LOCAL_CHROME,args:['--no-sandbox']}:{})});const results=[],failures=[];
const routes=[
 ['','home'],['managers/profile.html?manager=Stilly','team'],
 ['analytics/records.html','records'],['analytics/gm-report.html#gm=Stilly','office'],
 ['analytics/trade-museum.html?manager=Stilly','office'],['managers/','league'],
 ['seasons/','records'],['analytics/power-ratings.html','league'],
 ['analytics/front-office.html','office'],['analytics/find.html','search'],
 ['seasons/unified-record-book.html','records'],
 ['managers/stilly/','team'],['managers/tom/','team'],
 ['analytics/manager-report-cards.html?manager=Stilly','league'],
 ['rivalries/stilly-vs-jmid.html','records'],['analytics/rivalries.html','records'],
 ['seasons/2025.html','records'],['seasons/2026.html','league'],
 ['managers/record-books.html?manager=Stilly','records'],['analytics/expanded-records.html','records'],
 ['analytics/draft-intelligence.html','office'],['analytics/keeper-tracker.html','office'],
 ['analytics/rivalry-war-room.html?a=Stilly&b=Tony','records'],['analytics/playoff-race.html','league'],
 ['hall/players.html','records'],['labs/record-book-release-preview.html','records'],
 ['labs/player-directory-preview.html','league',true],['weekly-shitter/','home',true],['tuesday-hangover/','home',true]
];
try{
 for(const width of [320,390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage();
  for(const [route,active,keepHeading] of (width===320||width===768?routes.slice(0,2):routes)){
   const errors=[];const listener=e=>errors.push(e.message);page.on('pageerror',listener);
   try{
    await page.goto(base+(route||'?view=dashboard'),{waitUntil:'domcontentloaded'});const mast=page.locator('.fellas-v31-masthead');
    await mast.waitFor({timeout:15000});
    await page.locator('body.fellas-design-v31 link[href*="fellas-design-v31.css"],head link[href*="fellas-design-v31.css"]').first().waitFor({state:'attached'});
    // Wait for the stylesheet to apply instead of measuring its insertion frame.
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.fellas-v31-masthead')).position==='sticky');
    const nav=mast.locator('.fellas-app-nav');
    assert.deepEqual(await nav.locator('a').allTextContents(),['Home','My Team','League','Front Office','History']);
    if(active==='search'){
     assert.equal(await mast.locator('.fellas-v31-search').getAttribute('aria-current'),'page');
     assert.equal(await nav.locator('[aria-current]').count(),0);
    }else assert.equal(await nav.locator('[aria-current="page"]').getAttribute('data-app-tab'),active);
    const metric=await page.evaluate(()=>{const n=document.querySelector('.fellas-v31-masthead .fellas-app-nav'),m=document.querySelector('.fellas-v31-masthead'),s=document.querySelector('[data-fellas-v31-retired-header]'),a=[...n.querySelectorAll('a')].map(e=>{const r=e.getBoundingClientRect();return {height:r.height,width:r.width}}),r=n.getBoundingClientRect(),h=m.getBoundingClientRect();return {position:getComputedStyle(n).position,navBottom:r.bottom,navTop:r.top,mastBottom:h.bottom,viewport:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,retired:s?getComputedStyle(s).display:null,targets:a}});
    assert(metric.targets.every(t=>t.height>=44&&t.width>=44),'Small nav targets '+JSON.stringify(metric));
    assert(metric.scroll<=metric.viewport+5,'Document overflow '+JSON.stringify(metric));
    if(keepHeading){
     assert.equal(metric.retired,null,'Local heading was retired');
     assert(await page.locator('header').first().isVisible(),'Publication or research title missing');
    }else assert.equal(metric.retired,'none','Duplicate legacy header exposed');
    if(width<760){assert.equal(metric.position,'fixed');assert(Math.abs(metric.navBottom-metric.height)<=2,'Mobile nav not at bottom')}
    else{assert.equal(metric.position,'static');assert(metric.navTop>=0&&metric.navBottom<=metric.mastBottom+2,'Desktop nav outside masthead')}
    const fold=page.locator('.fellas-v31-page-links');if(await fold.count()){
     assert(!await fold.evaluate(e=>e.open),'Page links not collapsed');
     const summary=fold.locator('summary');await summary.click();assert(await fold.locator('nav a').first().isVisible());await summary.press('Escape');assert(!await fold.evaluate(e=>e.open),'Escape did not close links');
    }
    if(route===''){
     await page.locator('.hq40-briefing-item').first().waitFor({timeout:20000});
     const covers=page.locator('#news .fellas-v31-story-cover');
     await covers.first().waitFor({timeout:20000});
     await page.waitForFunction(()=>{const e=document.querySelector('#news .fellas-v31-story-cover');return e?.complete&&e.naturalWidth>0},{},{timeout:20000});
     await nav.locator('[data-app-tab=league]').click();
     await page.locator('body.league-view .standing:not(.head)').first().waitFor({state:'visible'});
     assert.equal(await page.locator('.standing:not(.head)').count(),10);
     await mast.locator('.fellas-v31-office').click();
     await page.locator('body.more-view #more a[href="analytics/front-office.html"]').waitFor({state:'visible'});
     await nav.locator('[data-app-tab=home]').click();
        await page.locator('#who:enabled').waitFor();
        await page.locator('.feature .action').waitFor();
        await page.locator('#dashboard-link').click();
        
     await page.locator('body.home-overview .hq40-briefing-item').first().waitFor({state:'visible'});
    }
    if(route.startsWith('managers/profile.html')){
     const chapters=page.locator('nav[aria-label="Profile chapters"]');
     await page.locator('.form').waitFor({state:'visible',timeout:20000});
     assert.deepEqual(await chapters.locator('a').allTextContents(),['Overview','Seasons','Records','Rivals','GM']);
     assert.deepEqual(await nav.locator('a').allTextContents(),['Home','My Team','League','Front Office','History']);
     await chapters.getByRole('link',{name:'Records',exact:true}).click();
     await page.getByRole('heading',{name:'Personal bests',exact:true}).waitFor({state:'visible'});
     assert.equal(await chapters.locator('[aria-current=page]').textContent(),'Records');
     assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-app-tab'),'team');
     await chapters.getByRole('link',{name:'Overview',exact:true}).click();
     await page.locator('.form').waitFor({state:'visible'});
    }
    if(route==='analytics/gm-report.html#gm=Stilly'){
     await page.locator('#card h2').waitFor({state:'visible',timeout:20000});
     assert.equal(await page.locator('.trend, .weeks').count(),0);
     const compare=page.locator('.owner-comparison');
     assert.equal(await compare.locator('tbody tr').count(),10);
     for(const category of ['overall','draft','keeper','trade','pickup']){
      await compare.locator('[data-compare="'+category+'"]').click();
      assert.equal(await compare.locator('[data-compare="'+category+'"]').getAttribute('aria-pressed'),'true');
      const scores=(await compare.locator('tbody tr td:last-child').allTextContents()).map(Number).filter(Number.isFinite);
      assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
      assert.equal(await compare.locator('tbody tr[aria-current=true] th').textContent(),'Stilly ›');
      assert.equal(await compare.locator('tbody tr:first-child td:first-child').textContent(),'#1');
     }
     await compare.locator('[data-compare=trade]').click();
     assert.equal(await compare.locator('tbody tr[aria-current=true] td:last-child').textContent(),'83.49');
     await page.locator('#period').selectOption('9');
     assert.match(await compare.innerText(),/Through Week 9/);
     assert.equal(await page.locator('.trend, .weeks').count(),0);
     await page.locator('#period').selectOption('0');
     await page.getByRole('button',{name:'View Trades owner rankings',exact:true}).click();
     assert.equal(await page.locator('#metric').inputValue(),'trade');
     assert.equal(await page.locator('.leaders tbody tr').count(),10);
     await page.locator('.leaders button[data-manager=Stilly]').click();
     await page.locator('.owner-comparison tbody tr[aria-current=true]').waitFor();

     await page.locator('details:has(#receipts) > summary').click();
     const pick=page.locator('#receipts .move').filter({has:page.locator('b',{hasText:/^Davante Adams$/})});
     await pick.waitFor({state:'visible'});
     assert.equal(await pick.locator('.move-decision strong').textContent(),'+9.5');
     assert.match(await pick.innerText(),/Draft rank #27 of 130.*Overall grade impact \+0\.95/s);
     const draftLink=new URL(await pick.locator('.decision-source[href*="drafts.html"]').getAttribute('href'),page.url());
     assert.equal(draftLink.searchParams.get('year'),'2026');
     assert.equal(draftLink.searchParams.get('manager'),'Stilly');
     assert.equal(draftLink.searchParams.get('q'),'Davante Adams');
     await pick.locator('summary').click();
     assert.match(await pick.innerText(),/Draft category impact \+2\.37/);
     assert.equal(await page.locator('.grade-summary .big').textContent(),'B−');
     await page.locator('#receipts button[data-filter=trade]').click();
     assert.equal(await page.locator('#receipts [data-trade-decision]').first().getAttribute('data-trade-decision'),'1413584172332654592');
     const chase=page.locator('#receipts [data-trade-decision="1413584172332654592"]');
     assert.equal(await chase.locator('.gm-trade-grade strong').textContent(),'B+');
     assert.equal(await chase.locator('.gm-trade-score').textContent(),'89.65/100');
     assert.equal(await chase.locator('.gm-trade-status').textContent(),'Provisional · Through Week 14');
     assert.equal(await chase.locator('[data-metric=decision]').textContent(),'+6.4');
     assert.equal(await chase.locator('[data-metric=overall]').textContent(),'+0.64');
     assert.equal(await chase.locator('[data-metric=rank]').textContent(),'#4 of 26');
     assert.deepEqual(await chase.locator('.incoming li').allTextContents(),['Devaughn Vele',"Ja'Marr Chase"]);
     assert.deepEqual(await chase.locator('.outgoing li').allTextContents(),['Breece Hall','Davante Adams','George Kittle']);
     assert.match(await chase.locator('.gm-trade-peers').innerText(),/JMid B-/);
     await chase.locator('.gm-trade-explanation summary').click();
     assert(await chase.locator('.gm-trade-explanation[open] p').isVisible());
     await chase.locator('.gm-trade-explanation summary').click();
     await chase.locator('.gm-trade-link').click();
     await page.locator('#detail[open] .tm-side[data-owner=Stilly] .tm-grade-label').waitFor();
     assert.match(await page.locator('#detail .tm-side[data-owner=Stilly] .tm-grade-label').first().innerText(),/B\+ · 89\.65\/100 · Provisional/);
     await page.locator('#detail .tm-side[data-owner=Stilly]').getByRole('link',{name:'View this GM trade decision'}).click();
     await page.locator('#receipts [data-trade-decision="1413584172332654592"]').waitFor();
     assert.equal(await page.locator('#receipts button[data-filter=trade]').getAttribute('aria-pressed'),'true');
     assert.equal(await page.locator('#receipts [data-trade-decision="1413584172332654592"] .gm-trade-grade strong').textContent(),'B+');

     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+5));
    }
    if(route==='managers/stilly/'||route==='managers/tom/'){
     const owner=route.includes('tom/')?'Thommy':'Stilly';
     await page.locator('.profile-madden-header').waitFor({state:'visible',timeout:15000});
     const quick=page.locator('.fellas-v31-franchise a');
     assert.deepEqual(await quick.evaluateAll(as=>as.map(a=>a.hash)),['#overview','#gm','#story']);
     for(const a of await quick.all())assert.equal(new URL(await a.getAttribute('href')).searchParams.get('manager'),owner);
    }
    if(route.startsWith('analytics/manager-report-cards.html')){
     await page.locator('[data-report-return-profile]').waitFor({state:'visible',timeout:15000});
     await page.locator('[data-report-all-managers]').waitFor({state:'visible',timeout:15000});
    }
    if(route==='analytics/power-ratings.html'){
     await page.locator('[data-rating-manager]').first().waitFor({timeout:20000});
     const guide=JSON.parse(await fs.readFile('data/fellas-central-season-guide-v1.json','utf8'));const latest=Math.max(...Object.keys(guide).map(Number));
     const weeks=guide[latest].standings.map(x=>x.games);
     assert.equal(await page.locator('#rating-coverage-week').textContent(),weeks.every(x=>x===weeks[0])?'Week '+weeks[0]:'Mixed coverage');
    }
    if(route==='seasons/unified-record-book.html'){
     await page.waitForFunction(()=>document.querySelector('#unified-coverage')?.textContent.includes('Verified regular season through Week'));
    }
    assert.deepEqual(errors,[]);results.push({width,route,...metric});
    await page.screenshot({path:out+'/'+engine+'-'+width+'-'+(route||'home').replace(/[^a-z0-9]+/gi,'-')+'.png',animations:'disabled'});
   }catch(err){failures.push({width,route,error:err.stack||String(err)});await page.screenshot({path:out+'/'+engine+'-'+width+'-FAIL-'+(route||'home').replace(/[^a-z0-9]+/gi,'-')+'.png',timeout:5000}).catch(()=>{});}
   finally{page.off('pageerror',listener)}
  }
  // Actual clean-URL navigation, not just unit tests on the alias helper.
  if(width===390){
   for(const [source,target] of [['home/index.html?entry=alias#news','index.html?entry=alias#news'],['seasons/2025/?entry=alias#standings','seasons/2025.html?entry=alias#standings'],['rivalries/stilly-vs-jmid/?entry=alias#main-content','rivalries/stilly-vs-jmid.html?entry=alias#main-content']]){
    try{await page.goto(base+source,{waitUntil:'domcontentloaded'});await page.waitForURL(base+target,{timeout:20000});results.push({width,source,target});}catch(err){failures.push({width,source,error:err.stack||String(err)})}
   }
  }
  await context.close();
 }
}finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await fs.writeFile(out+'/'+engine+'-report.json',JSON.stringify({engine,results,failures},null,2))}
assert.equal(failures.length,0,JSON.stringify(failures));console.log('PASS: Fellas 3.1 responsive shell and canonical URL journeys',engine,results.length);
