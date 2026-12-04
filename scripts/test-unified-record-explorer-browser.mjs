import {chromium,webkit} from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),prefix='/fellas-hall-of-fame/',out='data-integrity/unified-record-browser';
await fs.mkdir(out,{recursive:true});
const data=JSON.parse(await fs.readFile('data-integrity/unified-record-book-preview-v1.json','utf8'));
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(!p.startsWith(prefix))throw Error('outside');p=p.slice(prefix.length);if(!p||p.endsWith('/'))p+='index.html';const f=path.resolve(root,p);if(!f.startsWith(root+path.sep))throw Error('outside');const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(bytes)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix,url=base+'analytics/unified-record-book-preview.html';
const results=[],failures=[];
try{
 for(const [engine,runner] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await runner.launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox']}:{})});
  try{
   for(const width of [320,390,430,1280]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage(),meta={engine,width};
    try{
     await page.goto(url+'?owner=Tom',{waitUntil:'domcontentloaded'});
     const host=page.locator('#unified-record-explorer'),cards=host.locator('.ure-record'),owner=host.getByRole('combobox',{name:'Personal portfolio'}),type=host.getByRole('combobox',{name:'Record ownership type'}),family=host.getByRole('combobox',{name:'Record category'}),search=host.getByRole('searchbox'),owned=host.getByRole('checkbox'),more=host.getByRole('button',{name:'Show more records'});
     await cards.first().waitFor({timeout:20000});
     const filterToggle=host.getByRole('button',{name:'Filters',exact:true});
     if(width<=700){assert(await filterToggle.isVisible());assert(await owner.isHidden());await filterToggle.click();assert(await owner.isVisible());}
     else assert(await owner.isVisible());
     assert.equal(await owner.inputValue(),'Thommy');
     const p=data.profiles.find(p=>p.ownerType==='manager'&&p.owner==='Thommy');
     assert.match(await host.locator('.ure-ranking').innerText(),new RegExp(p.owned+' owned records'));
     await owned.check();assert.equal(await cards.count(),Math.min(p.owned,24));
     await owned.uncheck();
     for(const person of data.profiles.filter(p=>p.ownerType==='manager')){
      await owner.selectOption(person.owner);
      assert.match(await host.locator('.ure-ranking').innerText(),new RegExp(person.owned+' owned records'));
      await owned.check();assert.equal(await cards.count(),Math.min(person.owned,24));await owned.uncheck();
     }
     await owner.selectOption('');assert(await owned.isDisabled());
     const leaders=host.locator('.ure-leaders li');assert.equal(await leaders.count(),3);
     await host.getByRole('button',{name:/Show all .* record owners/}).click();assert.equal(await leaders.count(),data.ownership.filter(o=>o.ownerType==='manager').length);
     await host.getByRole('button',{name:'Show fewer owners'}).click();assert.equal(await leaders.count(),3);
     await search.fill('lowest regular-season score');
     const lowest=data.records.find(r=>r.id==='lowest-score');
     const exact=cards.filter({has:page.getByText(lowest.title,{exact:true})});
     assert.equal(await exact.count(),1,'Search must surface the exact lowest-score category among related results');
     await exact.locator('summary').focus();await page.keyboard.press('Enter');assert(await exact.evaluate(e=>e.open));
     assert.match(await exact.innerText(),/43\.84/);
     await search.fill('nonexistent-record-987654321');assert.equal(await cards.count(),0);
     await search.fill('');assert.equal(await cards.count(),24);
     const group=data.records.find(r=>r.ownerType==='manager').family;
     await family.selectOption(group);assert.equal(await cards.count(),Math.min(24,data.records.filter(r=>r.ownerType==='manager'&&r.family===group).length));
     await family.selectOption('');
     await more.click();assert.equal(await cards.count(),48);
     await host.getByRole('button',{name:'NFL players',exact:true}).click();assert.equal(await cards.count(),19);
     assert.equal(await owner.inputValue(),'');
     await host.getByRole('button',{name:'Managers',exact:true}).click();assert.equal(await cards.count(),24);
     assert.equal(await host.getByRole('button',{name:'Managers',exact:true}).getAttribute('aria-pressed'),'true');
     const chip=host.locator('.ure-chips').getByRole('button',{name:group,exact:true});await chip.click();assert.equal(await family.inputValue(),group);
     await host.locator('.ure-chips').getByRole('button',{name:'All categories',exact:true}).click();assert.equal(await family.inputValue(),'');
     if(width<=700)await filterToggle.click();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Page overflow');
     assert(await host.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'Explorer overflow');
     if(width===390||width===1280)await page.screenshot({path:out+'/'+engine+'-'+width+'-explorer.png',fullPage:true});
     if(width<=700)await filterToggle.click();
     await owner.selectOption('Stilly');
     if(width<=700)await filterToggle.click();
     await host.getByRole('button',{name:'Owned records',exact:true}).click();
     assert.equal(await host.locator('.ure-portfolio-metrics>div').count(),4);
     assert.equal(await cards.count(),Math.min(24,data.profiles.find(p=>p.ownerType==='manager'&&p.owner==='Stilly').owned));
     await host.getByRole('button',{name:'Personal bests',exact:true}).click();assert.equal(await cards.count(),24);
     await host.getByRole('button',{name:'Owned records',exact:true}).click();
     if(width===390||width===1280)await page.screenshot({path:out+'/'+engine+'-'+width+'-portfolio.png',fullPage:true});
     results.push({...meta,mode:'explorer'});
    }catch(e){failures.push({...meta,mode:'explorer',error:String(e),stack:e.stack})}
    try{
     await page.goto(base+'managers/record-books.html?manager=Thommy&recordPreview=1',{waitUntil:'domcontentloaded'});
     const link=page.locator('#unified-record-portfolio-preview-link'),picker=page.locator('#manager');
     await link.waitFor({timeout:20000});assert.equal(new URL(await link.getAttribute('href')).searchParams.get('owner'),'Thommy');
     await picker.selectOption('Stilly');assert.equal(new URL(await link.getAttribute('href')).searchParams.get('owner'),'Stilly');
     await page.goto(base+'managers/record-books.html?manager=Stilly',{waitUntil:'domcontentloaded'});
     await picker.locator('option[value="Stilly"]').waitFor({state:'attached',timeout:20000});
     await page.waitForFunction(()=>document.getElementById('manager')?.value==='Stilly');
     assert(await picker.isVisible());assert.equal(await link.count(),0);
     results.push({...meta,mode:'manager-navigation'});
    }catch(e){failures.push({...meta,mode:'manager-navigation',error:String(e),stack:e.stack})}
    try{
     const slug=n=>n==='Thommy'?'tom':n.toLowerCase();
     // Exercise all ten identities at mobile width; representative profiles at other widths.
     const names=width===390?data.milestoneWatch.managers.map(r=>r.manager):['Stilly','Thommy'];
     for(const name of names){
      await page.goto(base+'managers/'+slug(name)+'/?recordPreview=1',{waitUntil:'domcontentloaded'});
      const panel=page.locator('[data-manager-milestone-watch]');
      await panel.waitFor({state:'visible',timeout:20000});
      assert.equal(await panel.getAttribute('data-manager-milestone-watch'),name);
      assert.equal(await panel.locator('progress').count(),3);
      assert.match(await panel.innerText(),new RegExp('Through '+data.latest.year+' W'+data.latest.week));
      const row=data.milestoneWatch.managers.find(r=>r.manager===name);
      for(const [i,m] of row.upcoming.entries()){
       const p=panel.locator('progress').nth(i);
       assert.equal(Number(await p.getAttribute('max')),m.target);
       assert.equal(Number(await p.getAttribute('value')),Math.max(0,m.value));
      }
      assert.equal(await panel.locator('.mw-chase').count(),row.chase.length);
      assert.equal(await panel.locator('.mw-achieved').count(),row.achieved.length);
      assert.equal(new URL(await panel.locator('.mw-link').evaluate(e=>e.href)).searchParams.get('owner'),name);
      assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'Milestone panel overflow');
      if((width===390||width===1280)&&name==='Stilly')await panel.screenshot({path:out+'/'+engine+'-'+width+'-milestones.png'});
     }
     await page.goto(base+'managers/stilly/',{waitUntil:'domcontentloaded'});
     await page.waitForLoadState('load');
     assert.equal(await page.locator('[data-manager-milestone-watch]').count(),0);
     const staleRoute='**/data-integrity/unified-record-book-preview-v1.json';
     await page.route(staleRoute,route=>route.fulfill({json:{...data,milestoneWatch:{...data.milestoneWatch,week:data.latest.week-1}}}));
     const fetched=page.waitForResponse(res=>res.url().endsWith('unified-record-book-preview-v1.json'));
     await page.goto(base+'managers/stilly/?recordPreview=1',{waitUntil:'domcontentloaded'});
     await fetched;
     await page.waitForFunction(()=>!document.querySelector('[data-manager-milestone-watch]'),{},{timeout:10000});
     await page.unroute(staleRoute);
     results.push({...meta,mode:'milestone-profiles'});
    }catch(e){failures.push({...meta,mode:'milestone-profiles',error:String(e),stack:e.stack})}
    try{
     await page.route('**/data-integrity/unified-record-book-preview-v1.json',route=>route.fulfill({status:503,body:'Unavailable'}));
     await page.goto(url,{waitUntil:'domcontentloaded'});
     await page.getByRole('alert').filter({hasText:'Research preview unavailable'}).waitFor({timeout:15000});
     assert.equal(await page.locator('.ure-record').count(),0);
     results.push({...meta,mode:'unavailable'});
    }catch(e){failures.push({...meta,mode:'unavailable',error:String(e),stack:e.stack})}
    await context.close();
   }
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r));await fs.writeFile(out+'/report.json',JSON.stringify({results,failures},null,2))}
assert.deepEqual(failures,[]);assert.equal(results.length,32);
console.log(JSON.stringify({status:'PASS',scenarios:results.length,engines:2,widths:[320,390,430,1280]}));
