import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
import {validateScopedPreview,filterScopedRecords,familyLabel} from '../assets/scoped-record-preview.mjs';
const engine=process.argv[2];assert(['chromium','webkit'].includes(engine));
const file='data/fellas-central-scoped-record-preview-v1.json';
const data=JSON.parse(fs.readFileSync(file,'utf8')),certified=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json','utf8'));
validateScopedPreview(data,certified);
assert.throws(()=>validateScopedPreview({...data,coverage:{...data.coverage,throughWeek:data.coverage.throughWeek-1}},certified),/coverage mismatch/);
assert.throws(()=>validateScopedPreview({...data,officialOwnershipCredits:1},certified),/Invalid scoped preview/);
const first=data.categories[0],manager=first.holders[0],family=familyLabel(first);
assert(filterScopedRecords(data.categories,{manager}).every(c=>c.holders.includes(manager)));
assert(filterScopedRecords(data.categories,{manager,mode:'portfolio'}).every(c=>c.personalBests.some(r=>r.manager===manager)));
assert(filterScopedRecords(data.categories,{family}).every(c=>familyLabel(c)===family));
assert.equal(filterScopedRecords(data.categories,{query:'zz-no-record-zz'}).length,0);
const root=process.cwd(),prefix='/fellas-hall-of-fame/';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');const target=path.resolve(root,decodeURIComponent(url.pathname.slice(prefix.length)));
 if(!url.pathname.startsWith(prefix)||!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404);res.end();return}
 const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css'}[path.extname(target)]??'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime});fs.createReadStream(target).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port+prefix;
let browser;
try{
 browser=await ({chromium,webkit}[engine]).launch();
 fs.mkdirSync('/tmp/fellas-scoped-preview',{recursive:true});
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'labs/scoped-record-preview.html');
  const cards=page.locator('[data-scoped-record]');
  await cards.first().waitFor();assert.equal(await cards.count(),12);
  await page.getByText('Compare official and scoped ownership standings').click();
  assert.equal(await page.locator('.scoped-ownership-table tbody tr').count(),data.ownership.rows.length);
  assert.equal(data.ownership.officialOwnershipCreditsAdded,0);
  assert.equal(data.ownership.scopedCredits,data.ownership.rows.reduce((n,r)=>n+r.scopedTotal,0));
  await page.getByText('Compare official and scoped ownership standings').click();
  assert.equal(await page.locator('#scoped-preview [aria-live]').textContent(),'Showing 12 of 140 matching records');
  await page.getByRole('button',{name:/Show 12 more/}).click();assert.equal(await cards.count(),24);
  await page.locator('#scoped-family').selectOption(family);
  const familyCount=filterScopedRecords(data.categories,{family}).length;
  assert.equal(await cards.count(),Math.min(12,familyCount));
  await page.locator('#scoped-manager').selectOption(manager);
  assert.equal(await cards.count(),Math.min(12,filterScopedRecords(data.categories,{family,manager}).length));
  await page.locator('#scoped-mode').selectOption('portfolio');
  assert.equal(await cards.count(),Math.min(12,filterScopedRecords(data.categories,{family,manager,mode:'portfolio'}).length));
  await cards.first().getByText(/Manager rankings/).click();
  assert(await cards.first().locator('details').nth(1).evaluate(e=>e.open));
  assert(await cards.first().locator('.rb30-ranking-selected').isVisible());
  await page.locator('#scoped-search').fill('zz-no-record-zz');assert.equal(await cards.count(),0);assert(await page.getByText('No matching records.').isVisible());
  await page.locator('#scoped-search').fill('');await page.locator('#scoped-manager').selectOption('');await page.locator('#scoped-family').selectOption('');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow at '+width);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'/tmp/fellas-scoped-preview/'+engine+'-'+width+'.png',fullPage:true});await page.close();
 }
 const page=await browser.newPage();
 await page.route('**/data/fellas-central-scoped-record-preview-v1.json',route=>route.fulfill({json:{...data,coverage:{...data.coverage,throughWeek:data.coverage.throughWeek-1}}}));
 await page.goto(base+'labs/scoped-record-preview.html');await page.getByText('Preview unavailable or stale.').waitFor();assert.equal(await page.locator('[data-scoped-record]').count(),0);await page.close();
 const playerData=JSON.parse(fs.readFileSync('data/fellas-central-player-record-preview-v1.json','utf8'));
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'labs/player-record-preview.html');
  const cards=page.locator('[data-player-record]');await cards.first().waitFor();assert.equal(await cards.count(),19);
  const playerId=playerData.categories[0].holders[0];
  await page.locator('#player-record-player').selectOption(playerId);
  assert.equal(await cards.count(),playerData.categories.filter(c=>c.holders.includes(playerId)).length);
  await page.locator('#player-record-mode').selectOption('portfolio');
  assert.equal(await cards.count(),playerData.categories.filter(c=>c.rankings.some(r=>r.playerId===playerId)).length);
  assert(await page.getByRole('heading',{name:'Championship record portfolio'}).isVisible());
  await cards.first().getByText(/Player rankings/).click();
  assert(await cards.first().locator('.rb30-ranking-selected').isVisible());
  await page.locator('#player-record-search').fill('zz-no-record-zz');assert.equal(await cards.count(),0);
  await page.locator('#player-record-search').fill('');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Player preview horizontal overflow');
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'/tmp/fellas-scoped-preview/player-'+engine+'-'+width+'.png',fullPage:true});await page.close();
 }
 const stale=await browser.newPage();
 await stale.route('**/data/fellas-central-player-record-preview-v1.json',route=>route.fulfill({json:{...playerData,managerOwnershipCreditsAdded:1}}));
 await stale.goto(base+'labs/player-record-preview.html');await stale.getByText('Preview unavailable or stale.').waitFor();assert.equal(await stale.locator('[data-player-record]').count(),0);await stale.close();
 console.log('PASS scoped record preview '+engine+' desktop/mobile, search, filters, rankings, portfolio, pagination, stale-data withholding');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
