import {chromium,webkit} from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fellasLeague} from '../assets/league-config.mjs';
const root=process.cwd(),prefix='/fellas-hall-of-fame/',out='data-integrity/league-hq-v40';
await fs.mkdir(out,{recursive:true});
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(!p.startsWith(prefix))throw Error('outside');p=p.slice(prefix.length);if(!p||p.endsWith('/'))p+='index.html';const f=path.resolve(root,p);if(!f.startsWith(root+path.sep))throw Error('outside');const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(bytes)}catch{if(!res.headersSent)res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+prefix;
const results=[],failures=[];
try{
 for(const [engine,runner] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await runner.launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox']}:{})});
 try{for(const width of [320,390,430,1280]){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));const meta={engine,width};
 try{
 await page.goto(url+'?view=dashboard',{waitUntil:'domcontentloaded'});
 await page.locator('.hq40-briefing-item:visible').first().waitFor({timeout:20000});
 assert.deepEqual(await page.locator('.fellas-app-nav a span').allTextContents(),['Home','My Team','League','Front Office','History']);
 const picker=page.locator('#my-manager');
 for(const name of fellasLeague.managers){await picker.selectOption(name);await page.locator('.hq40-legacy-glance').waitFor({state:'attached',timeout:15000});assert.match(await page.locator('.personal-top').innerText(),new RegExp(name));assert.equal(new URLSearchParams(new URL(await page.locator('.hq40-franchise-actions a[href*="gm-report.html"]').evaluate(a=>a.href)).hash.slice(1)).get('gm'),name)}
 await picker.selectOption('Stilly');await page.locator('.hq40-legacy-glance').waitFor({state:'attached'});
 assert(!await page.locator('.hq60-history-fold').evaluate(e=>e.open));await page.locator('.hq60-history-fold>summary').click();
 await page.locator('#hq40-history').waitFor();assert(await page.locator('#hq40-history button').last().isEnabled());
 await page.locator('#hq40-history button').last().click();assert.match(await page.locator('.hq40-history-controls [role=status]').innerText(),/^2 of/);
 assert(await page.locator('#hq40-competition').isHidden());assert(await page.locator('.hq40-recent-form').isHidden());
 const checkOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Horizontal document overflow');
 // Capture real viewports independently of full-page screenshot stitching.
 const viewportEvidence=async(route)=>{
   // Recompute the reachable scroll range while disclosure layout settles.
   // WebKit can apply a deferred fragment/focus scroll after the first request.
   const position=async(top,stage)=>{
     let observed;
     for(let attempt=0;attempt<5;attempt++){
       observed=await page.evaluate(async requested=>{
         const scroller=document.scrollingElement;
         const target=Math.min(requested,Math.max(0,scroller.scrollHeight-scroller.clientHeight));
         window.scrollTo({left:0,top:target,behavior:'instant'});
         await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
         return {target,actual:scrollY,max:Math.max(0,scroller.scrollHeight-scroller.clientHeight)};
       },top);
       if(Math.abs(observed.actual-observed.target)<3)break;
     }
     assert(Math.abs(observed.actual-observed.target)<3,route+' '+stage+' scroll position: '+JSON.stringify(observed));
     if(top>0&&observed.max>=50)assert(observed.actual>=Math.min(top,observed.max)-3,route+' did not scroll');
     console.log('SCROLL',engine,width,route,stage,JSON.stringify(observed));
   };
   await position(0,'top');
   const nav=page.locator('.fellas-app-nav');
   const verify=async()=>{
     const b=await nav.boundingBox();
     assert(b,'Navigation absent');
     const v=page.viewportSize();
     assert(b.x>=-2&&b.y>=-2&&b.x+b.width<=v.width+2&&b.y+b.height<=v.height+2,'Navigation outside viewport');
     if(width>=760){const mast=await page.locator('.fellas-v31-masthead').boundingBox();assert(mast&&Math.abs(mast.y)<=2&&b.y>=mast.y&&b.y+b.height<=mast.y+mast.height+2&&b.x>=mast.x&&b.x+b.width<=mast.x+mast.width+2,'Desktop navigation not contained in sticky masthead')}
     else assert(Math.abs(b.y+b.height-v.height)<=2,'Mobile navigation not anchored to bottom');
     const hit=await nav.locator('a[aria-current]').evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
     assert(hit,'Active navigation target obstructed');
   };
   await verify();
   await page.screenshot({path:out+'/'+engine+'-'+width+'-'+route+'-viewport-top.png',animations:'disabled'});
   await position(650,'scrolled');
   await verify();
   await page.screenshot({path:out+'/'+engine+'-'+width+'-'+route+'-viewport-scroll.png',animations:'disabled'});
   await position(0,'reset');
 };

 await checkOverflow();
 await viewportEvidence('hq');await page.screenshot({path:out+'/'+engine+'-'+width+'-hq.png',fullPage:true});
 await page.locator('[data-app-tab=team]').click();await page.locator('.hq40-recent-form').waitFor();assert(await page.locator('#hq40-history').isHidden());assert(await page.locator('#news').isHidden());assert.equal(await page.locator('[data-app-tab=team]').getAttribute('aria-current'),'page');await checkOverflow();await viewportEvidence('franchise');await page.screenshot({path:out+'/'+engine+'-'+width+'-franchise.png',fullPage:true});
 await page.locator('[data-app-tab=league]').click();await page.locator('body.league-standings-view').waitFor({timeout:5000});assert.equal(await page.locator('.league-depth').evaluate(e=>e.open),false);await page.locator('.league-depth > summary').click();await page.locator('#hq40-competition').waitFor();assert.equal(await page.locator('.hq40-seed').count(),10);assert.equal(await page.locator('.hq40-competition-row').count(),10);assert(await page.locator('#my-team-section').isHidden());await page.locator('#hq40-compare-sort').selectOption('allplay');await page.locator('.hq40-competition-row summary').first().click();assert(await page.locator('.hq40-competition-row[open]').count());await checkOverflow();await viewportEvidence('league');await page.screenshot({path:out+'/'+engine+'-'+width+'-league.png',fullPage:true});
 await page.locator('.fellas-v31-actions a[href$="#more"]').click();await page.locator('.more-groups').waitFor({state:'visible',timeout:5000});assert.equal(new URL(page.url()).hash,'#more');assert.equal(await page.locator('.fellas-v31-actions a[href$="#more"]').getAttribute('aria-current'),'page');assert(await page.locator('#hq40-competition').isHidden());await checkOverflow();
 await page.locator('[data-app-tab=records]').click();await page.locator('#personal[href*="manager=Stilly"]').waitFor();await page.locator('main a#book').click();await page.waitForURL(u=>u.pathname.endsWith('/labs/record-book-release-preview.html'),{waitUntil:'networkidle'});
 await page.locator('a.official-primary').click();
 await page.waitForURL(u=>u.pathname.endsWith('/analytics/records.html'));await page.locator('#rb30-manager').waitFor();assert.equal(await page.locator('#rb30-manager').inputValue(),'Stilly');assert.equal(await page.locator('[data-app-tab=records]').getAttribute('aria-current'),'page');
 await page.locator('[data-app-tab=home]').click();
        await page.locator('#who:enabled').waitFor();
        await page.locator('.feature .action').waitFor();
        await page.locator('#dashboard-link').click();
        await page.locator('body.home-overview').waitFor();await page.locator('#hq40-briefing .hq40-briefing-item:visible').first().waitFor();assert.equal(await page.locator('#my-manager').inputValue(),'Stilly');assert.equal(await page.locator('[data-app-tab=home]').getAttribute('aria-current'),'page');assert(await page.locator('.hq60-has-team .hq40-briefing-item[data-briefing-id=rivalry]').count()===0||await page.locator('.hq60-has-team .hq40-briefing-item[data-briefing-id=rivalry]').isHidden(),'Duplicate rivalry teaser should remain hidden');
 assert.deepEqual(errors,[]);results.push({...meta,mode:'normal',managerSelections:10});
 }catch(e){failures.push({...meta,mode:'normal',error:String(e)});await page.screenshot({path:out+'/'+engine+'-'+width+'-failure.png',fullPage:true}).catch(()=>{})}
 await ctx.close();
 }}finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
await fs.writeFile(out+'/results.json',JSON.stringify({results,failures},null,2));console.log(JSON.stringify({results,failures},null,2));assert.equal(failures.length,0);
