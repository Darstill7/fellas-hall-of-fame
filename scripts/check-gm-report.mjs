import assert from 'node:assert/strict';
export async function checkGMReport(page,capture){
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'GM report overflows');
 const click=selector=>page.locator(selector).first().click({timeout:5000});
 await page.waitForSelector('#metric',{timeout:5000});
 assert.equal(await page.locator('.open-profile').count(),10);
 for(const [metric,winner] of [['draft','Mitch'],['trade','JMid'],['pickup','Stew'],['overall','Mitch']]){
  await page.selectOption('#metric',metric);
  assert.equal(await page.locator('.open-profile').first().getAttribute('data-manager'),winner);
  await fits();
 }
 await page.selectOption('#metric','keeper');
 await fits();
 await click('[data-manager="Stilly"]');
 assert.match(await page.locator('#card').innerText(),/7–7/);
 await capture();
 await click('.drill[data-filter="draft"]');
 assert.equal(await page.locator('#receipts .move').count(),13);
 assert.equal(await page.locator('#receipts .pick-why').count(),13);
 await page.locator('#receipts .pick-why summary').first().click();
 await fits();
 for(const key of ['trade','draft','keeper','pickup']){
  await click('#receipts [data-filter="'+key+'"]');
  assert.ok(await page.locator('#receipts .move').count());
  await fits();
 }
 await page.selectOption('#year','2024');
 assert.equal(await page.locator('.drill[data-filter="keeper"],#receipts [data-filter="keeper"]').count(),0);
 await click('.drill[data-filter="draft"]');
 assert.equal(await page.locator('#receipts .move').count(),15);
 await fits();
 await page.selectOption('#year','2020');
 await page.selectOption('#period','13');
 assert.equal(await page.locator('#period option[value="14"]').count(),0);
 assert.match(await page.locator('#card').innerText(),/72.24/);
 await fits();
 await click('[data-week="0"]');
 await page.selectOption('#year','2025');
 await page.selectOption('#profile-picker','Scott');
 assert.match(await page.locator('#card').innerText(),/Champion/);
 const historyLink=page.locator('#card .return-links a').first();
 assert.equal(await historyLink.getAttribute('href'),'../managers/profile.html?manager=Scott&gmYear=2025#gm');
 // Reload the weekly profile once, then verify the annual view on the same page.
 await page.selectOption('#period','9');
 const weekCard=await page.locator('#card').innerText();
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForSelector('#card');
 assert.equal(await page.locator('#card h2').textContent(),'Scott');
 assert.equal(await page.locator('#year').inputValue(),'2025');
 assert.equal(await page.inputValue('#period'),'9');
 assert.equal(await page.locator('#card').innerText(),weekCard);
 await page.selectOption('#period','0');
 assert.match(await page.locator('#card').innerText(),/Champion/);
 for(const view of ['awards','records']){
  await click('[data-view="'+view+'"]');
  assert.equal(await page.locator('.cards article').count(),8);
  await fits();
  await click('.cards button');
  assert.equal(await page.locator('#card h2').textContent(),'Mitch');
 }
 await click('[data-view="guide"]');
 await fits();
 await click('[data-view="board"]');
 await page.selectOption('#metric','trade');
 assert.equal(await page.locator('.leaders tr:last-child .ordinal').textContent(),'—');
 await page.selectOption('#year','2026');
 await fits();
 await page.selectOption('#metric','overall');
 await page.selectOption('#period','1');
 assert.equal(await page.locator('.open-profile').first().getAttribute('data-manager'),'Tony');
 await page.selectOption('#period','9');
 await click('[data-manager="Stilly"]');
 assert.match(await page.locator('#card').innerText(),/82.65/);
 await fits();
 await page.selectOption('#period','14');
 assert.match(await page.locator('#card').innerText(),/81.36/);
 assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('week'),'14');
 await page.selectOption('#year','2025');
 assert.equal(await page.inputValue('#period'),'14');
 await fits();
 await click('[data-week="0"]');
 await click('[data-view="board"]');
 await page.selectOption('#year','2026');
 await page.selectOption('#metric','trade');
 await click('[data-view="career"]');
 assert.equal(await page.locator('.career-row').count(),12);
 assert.equal(await page.locator('.career-row strong').first().textContent(),'Mitch');
 for(const [sort,leader] of [['total','Mitch'],['spread','Tony'],['change','Birch'],['keeper','Mitch']]){
  await page.selectOption('#career-sort',sort);
  assert.equal(await page.locator('.career-row strong').first().textContent(),leader);
  await fits();
 }
 assert.equal(await page.locator('.career-row .crank').last().textContent(),'—');
 // Exercise the shared career URL in a fresh tab, without reloading the
 // long-running profile session twice on mobile WebKit.
 const shared=await page.context().newPage();
 try{
  await shared.goto(page.url(),{waitUntil:'domcontentloaded',timeout:15000});
  await shared.waitForSelector('#career-sort',{timeout:5000});
  assert.equal(await shared.inputValue('#career-sort'),'keeper');
  assert.equal(await shared.locator('.career-row').count(),12);
 }finally{await shared.close()}
 const office=await page.context().newPage();
 try{
  await office.setViewportSize(page.viewportSize()||{width:390,height:844});
  await office.goto(new URL('front-office.html',page.url()).href,{waitUntil:'domcontentloaded'});
  await office.waitForSelector('.fellas-app-nav [data-app-tab="team"]',{timeout:5000});
  assert.equal(await office.locator('.office-grid a').count(),11);
  assert.ok(await office.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Front Office overflows');
  assert.equal(await office.locator('.office-grid a').nth(1).getAttribute('href'),'gm-report.html#view=career');
 }finally{await office.close()}
 assert.equal(await page.locator('.fellas-app-nav [data-app-tab="team"]').count(),1);
 await click('.career-row summary');
 await fits();
 await click('.career-row[open] [data-year="2024"]');
 assert.equal(await page.inputValue('#year'),'2024');
 assert.equal(await page.locator('#card h2').textContent(),'Mitch');
 await fits();
 await page.goBack();
 await page.waitForSelector('.career-row[open][data-owner="Mitch"]',{timeout:5000});
 assert.equal(await page.inputValue('#career-sort'),'keeper');
 await fits();
 await click('[data-view="board"]');
 await page.selectOption('#year','2026');
 await page.selectOption('#metric','trade');
}
