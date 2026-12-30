import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import fs from 'node:fs';
import {loadResearch} from '../assets/draft-slot-returns.mjs';
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>new Response(fs.readFileSync(url));
const {archive,pilot}=await loadResearch();
globalThis.fetch=originalFetch;
const leader=archive.seasonSummaries.find(s=>s.year===2026).managerGrades[0].pointsAbovePeerMedian.toFixed(2);
const example=pilot.draftPicks.find(p=>p.year===2026&&p.player==='Woody Marks').startedPoints.toFixed(2);
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8181/analytics/search/?in=Trades&q=Stilly+Adams+2026');
  await page.waitForURL('**/analytics/find.html?*');
  await page.waitForSelector('#hits a[href*="trade-museum.html?trade="]');
  assert.equal(await page.locator('#hits a').count(),1);
  await page.getByRole('button',{name:'Players',exact:true}).click();
  await page.fill('#q','Ja’Marr Chase');
  await page.waitForSelector('#hits a[href*="player-directory-preview.html?player="]');
  await page.getByRole('button',{name:'Games',exact:true}).click();
  await page.fill('#q','Mitch JMid 2026 W16');
  assert.match(await page.locator('#hits').innerText(),/Final|Scores pending/);
  await page.fill('#q','Thommy Scott 2025 W17');
  await page.locator('#hits a[href*="weekly-matchup-archive.html"]').first().click();
  await page.waitForSelector('#matches .game');
  assert.equal(await page.locator('#year').inputValue(),'2025');
  assert.equal(await page.locator('#week').inputValue(),'17');
  assert.equal(await page.locator('#stage').inputValue(),'postseason');
  assert.match(await page.locator('#matches').innerText(),/Scott/);
  await page.goto('http://127.0.0.1:8181/analytics/trade-museum-review.html');
  await page.waitForSelector('#results article');
  await page.selectOption('#manager','Stilly');
  await page.selectOption('#year','2026');
  await page.fill('#search','Davante Adams');
  assert.equal(await page.locator('#results article').count(),1);
  assert.match(await page.locator('#results').innerText(),/Chase/);
  assert.match(await page.locator('#results article a').getAttribute('href'),/trade-museum.html\?trade=\d+/);
  await page.goto('http://127.0.0.1:8181/data-integrity/source-status.html');
  await page.waitForFunction(()=>document.querySelector('#game-count')?.textContent==='70');
  assert.equal(await page.locator('#approved-week').textContent(),'Weeks 1–14');
  for(const [route,selector,needle] of [
   ['draft-intelligence','#manager-rows',leader],
   ['draft-legends','#legend-cards','Round'],
   ['manager-draft-report-cards','#cards',leader],
   ['draft-keeper-value','#pick-feature',example]
  ]){
   console.log(engine.name(),route);
   await page.goto('http://127.0.0.1:8181/analytics/'+route+'.html');
   const panel=page.locator(selector);
   await page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[selector,needle],{timeout:15000});
   assert.doesNotMatch(await panel.textContent(),/undefined|NaN|Week 8/);
   const toggle=page.locator('button[data-year="2025"]');
   if(await toggle.count()){
    const original=await panel.textContent();
    await toggle.click();
    assert.notEqual(await panel.textContent(),original);
    await page.locator('button[data-year="2026"]').click();
    assert((await panel.textContent()).includes(needle));
   }
   assert.deepEqual(errors,[]);
  }
  await page.goto('http://127.0.0.1:8181/analytics/franchise-encyclopedia.html?manager=Tom');
  await page.waitForSelector('#players tr');
  assert.equal(await page.locator('#manager').inputValue(),'Thommy');
  assert.equal(await page.locator('#manager option').count(),10);
  for(const manager of await page.locator('#manager option').allTextContents()){
   await page.selectOption('#manager',manager);
   assert.equal(await page.locator('#players tr a').count(),10);
   assert.equal(await page.locator('#rush article').count(),4);
   assert((await page.locator('#profile').getAttribute('href')).includes('manager='+manager));
   assert((await page.locator('#transactions a[href*="trade-museum.html"]').count())>0);
   assert.doesNotMatch(await page.locator('main').textContent(),/NaN|undefined|through Week 6/);
  }
  await page.goto('http://127.0.0.1:8181/analytics/schedule-matrix.html');
  await page.waitForSelector('#matrix td');
  assert.equal(await page.locator('#year').inputValue(),'2026');
  await page.goto('http://127.0.0.1:8181/analytics/what-if.html');
  await page.waitForSelector('#years td');
  await page.goto('http://127.0.0.1:8181/seasons/all-time-schedule-swap.html');
  await page.selectOption('#season','2026');
  assert.equal(await page.locator('#cards strong').last().textContent(),'14');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
