import assert from 'node:assert/strict';
export async function checkGMReport(page){
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'GM report overflows');
 const click=selector=>page.locator(selector).first().click({timeout:5000});
 await page.waitForSelector('#card',{timeout:5000});
 assert.equal(await page.locator('.rail .row').count(),10);
 await click('[data-manager="Stilly"]');
 assert.match(await page.locator('#card').innerText(),/7–7/);
 await click('#card summary');
 for(const key of ['trade','draft','keeper','pickup']){
  await click('[data-filter="'+key+'"]');
  assert.ok(await page.locator('#receipts .move').count());
  await fits();
 }
 await page.selectOption('#year','2025');
 await click('[data-manager="Scott"]');
 assert.match(await page.locator('#card').innerText(),/Champion/);
 const historyLink=page.locator('#card .return-links a').first();
 assert.equal(await historyLink.getAttribute('href'),'../managers/profile.html?manager=Scott&gmYear=2025#gm');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForSelector('#card');
 assert.equal(await page.locator('#card h2').textContent(),'Scott');
 assert.equal(await page.locator('#year').inputValue(),'2025');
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
 await page.selectOption('#year','2026');
 await fits();
}
