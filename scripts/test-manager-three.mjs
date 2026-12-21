import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {fellasLeague} from '../assets/league-config.mjs';
import {readFileSync} from 'node:fs';
const career=JSON.parse(readFileSync('data/fellas-central-career-v1.json'));
const engine=process.argv[2]||'chromium';
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium' && process.env.FELLAS_LOCAL_CHROME?{executablePath:process.env.FELLAS_LOCAL_CHROME,args:['--no-sandbox','--disable-gpu']}:{});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.setDefaultTimeout(10000);
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  for(const name of fellasLeague.managers){
   await page.goto('http://127.0.0.1:8123/managers/profile.html?manager='+name);
   await page.waitForSelector('.form');
   assert.equal(await page.textContent('h1'),name);
   const m=career.managers.find(x=>x.manager===name);
   assert.equal(await page.locator('#identity .stats b').first().textContent(),[m.regular.w,m.regular.l,...(m.regular.t?[m.regular.t]:[])].join('–'));
   for(const [tab,selector] of Object.entries({overview:'.form',seasons:'.pa-stats',records:'#owned>*',rivals:'details',gm:'details'})){
    await page.click('nav a[href="#'+tab+'"]');
    await page.waitForSelector('nav a[aria-current][href="#'+tab+'"]');
    await page.waitForSelector('article '+selector);
    if(tab==='gm')await page.waitForSelector('article a[href*="player-directory-preview"]');
    if(tab==='seasons'){
     await page.selectOption('#metric',{index:1});
     assert.match(await page.locator('article summary small').first().textContent(),/win pct/);
    }
    if(['seasons','rivals','gm'].includes(tab))await page.locator('article summary').first().click();
    assert.doesNotMatch(await page.innerText('article'),/NaN|undefined|Retry loading/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+width+' '+tab);
   }
  }
  await page.selectOption('#identity select',{label:'Stilly'});
  await page.waitForURL(url=>url.searchParams.get('manager')==='Stilly'&&url.hash==='#gm');
  await page.waitForSelector('article details');
  assert.equal(await page.textContent('h1'),'Stilly');
  assert.equal(new URL(page.url()).hash,'#gm');
  console.log(width,'all chapters passed');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
