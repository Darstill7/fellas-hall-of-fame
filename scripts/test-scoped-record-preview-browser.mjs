import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
import {validateScopedPreview,filterScopedRecords,familyLabel} from '../assets/scoped-record-preview.mjs';
const engine=process.argv[2];assert(['chromium','webkit'].includes(engine));
const bundle=JSON.parse(fs.readFileSync('data/fellas-next-major-website-bundle-v1.json','utf8'));
const data=bundle.projections['fellas-central-scoped-record-preview-v1.json'],certified=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json','utf8'));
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
  await page.locator('#scoped-search').fill('');await page.locator('#scoped-manager').selectOption('');await page.locator('#scoped-family').selectOption('');await page.locator('#scoped-layout').selectOption('compact');assert.equal(await page.locator('.rb30-results').getAttribute('data-layout'),'compact');await page.locator('#scoped-layout').selectOption('cards');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow at '+width);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'/tmp/fellas-scoped-preview/'+engine+'-'+width+'.png',fullPage:true});await page.close();
 }
 const page=await browser.newPage();
 await page.route('**/data/fellas-next-major-website-bundle-v1.json',route=>route.fulfill({json:{...bundle,manifest:{...bundle.manifest,throughWeek:bundle.manifest.throughWeek-1}}}));
 await page.goto(base+'labs/scoped-record-preview.html');await page.getByText('Preview unavailable or stale.').waitFor();assert.equal(await page.locator('[data-scoped-record]').count(),0);await page.close();
 const playerData=bundle.projections['fellas-central-player-record-preview-v1.json'];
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
 await stale.route('**/data/fellas-next-major-website-bundle-v1.json',route=>route.fulfill({json:{...bundle,projections:{...bundle.projections,'fellas-central-player-record-preview-v1.json':{...playerData,managerOwnershipCreditsAdded:1}}}}));
 await stale.goto(base+'labs/player-record-preview.html');await stale.getByText('Preview unavailable or stale.').waitFor();assert.equal(await stale.locator('[data-player-record]').count(),0);await stale.close();
 const careerData=bundle.projections['fellas-central-player-career-preview-v1.json'];
 const known=careerData.players.find(p=>playerData.players.some(r=>r.playerId===p.playerId&&r.recordCount>0));assert(known);
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'labs/player-directory-preview.html');
  const search=page.locator('#player-directory-search');await search.waitFor();
  assert.equal(await page.locator('[data-player-id]').count(),Math.min(20,careerData.players.length));
  await search.fill(known.name);
  await page.locator('[data-player-id]').filter({hasText:known.name}).first().waitFor();
  const button=page.locator('[data-player-id='+JSON.stringify(known.playerId)+']');await button.click();
  const profile=page.locator('#dynamic-player-profile');
  assert((await profile.textContent()).includes(known.name));
  assert(await profile.getByRole('heading',{name:'Season production'}).isVisible());
  assert(await profile.getByRole('heading',{name:'Production by manager'}).isVisible());
  assert(await profile.getByRole('heading',{name:'Championship achievements'}).isVisible());
  assert.equal(new URL(page.url()).searchParams.get('player'),known.playerId);
  await page.reload();await profile.getByRole('heading',{name:known.name+' · '+known.position}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Directory horizontal overflow');
  await page.screenshot({path:'/tmp/fellas-scoped-preview/directory-'+engine+'-'+width+'.png',fullPage:true});
  assert(!(await search.isVisible()),'Focused profile should hide directory');
  await page.getByRole('button',{name:/Back to player database/}).click();
  assert.equal(await search.inputValue(),known.name,'Search should survive profile return');
  await search.fill('');await page.locator('#player-directory-sort').selectOption('starts');
  const expected=[...careerData.players].sort((a,b)=>b.starts-a.starts||a.name.localeCompare(b.name))[0];
  assert.equal(await page.locator('[data-player-id]').first().getAttribute('data-player-id'),expected.playerId);
  await page.locator('.player-position-tabs button').filter({hasText:/^QB$/}).click();
  assert(await page.locator('[data-player-id]').first().isVisible());
  await search.fill('zz-no-player-zz');assert.equal(await page.locator('[data-player-id]').count(),0);
  assert.deepEqual(errors,[]);await page.close();
 }
 const ranked=careerData.players.filter(p=>p.seasonRankings?.length);
 const historicalReceipts=fs.existsSync('data-integrity/nfl-season-scoring/2025.json');
 if(historicalReceipts)assert(ranked.length>100,'Installed ranking evidence must reach player profiles');
 if(ranked.length){
  const rankedPlayer=ranked.find(p=>p.name==="Josh Allen"&&p.position==="QB")??ranked[0];
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'labs/player-directory-preview.html?player='+encodeURIComponent(rankedPlayer.playerId));
   const section=page.locator('.player-season-finishes');await section.waitFor();
   const finishes=[...rankedPlayer.seasonRankings].sort((a,b)=>b.year-a.year);
   const rows=section.locator('tbody tr');assert.equal(await rows.count(),finishes.length);
   for(const [i,r] of finishes.entries()){
    const values=await rows.nth(i).locator('td').allTextContents();
    assert.deepEqual(values,[String(r.year)+(r.complete?'':'*'),r.position+r.positionRank,'#'+r.overallRank,r.points.toLocaleString('en-US',{maximumFractionDigits:2}),r.pointsPerGame.toLocaleString('en-US',{maximumFractionDigits:2})]);
   }
   const complete=finishes.filter(r=>r.complete);
   if(complete.length){
    const best=[...complete].sort((a,b)=>a.positionRank-b.positionRank||b.year-a.year)[0];
    assert.deepEqual(await section.locator('.player-metrics strong').allTextContents(),[best.position+best.positionRank,'#'+Math.min(...complete.map(r=>r.overallRank)),String(complete.filter(r=>r.positionRank<=10).length)]);
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'NFL ranking profile horizontal overflow');
   await page.screenshot({path:'/tmp/fellas-scoped-preview/nfl-rankings-'+engine+'-'+width+'.png',fullPage:true});
   const missing=careerData.players.find(p=>!p.seasonRankings?.length);
   if(missing){await page.goto(base+'labs/player-directory-preview.html?player='+encodeURIComponent(missing.playerId));await page.locator('#dynamic-player-profile h2').waitFor();assert.equal(await page.locator('.player-season-finishes').count(),0)}
   assert.deepEqual(errors,[]);await page.close();
  }
 }
 if(ranked.length){
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'analytics/draft-intelligence.html?year=2025');
   const draft=page.locator('#steal-rows small a[href*="player-directory-preview.html"]').first();await draft.waitFor();
   const named=page.locator('#steal-rows strong a').first();
   assert.equal(await named.getAttribute('href'),await draft.getAttribute('href'));
   const id=new URL(await draft.getAttribute('href'),page.url()).searchParams.get('player');
   const rank=careerData.players.find(p=>p.playerId===id)?.seasonRankings?.find(r=>r.year===2025);assert(rank);
   assert.equal(await draft.textContent(),rank.position+rank.positionRank+' · #'+rank.overallRank+' overall');
   await draft.click();await page.locator('.player-season-finishes').waitFor();
   await page.goto(base+'labs/player-directory-preview.html?player=6786&compare=7564&season=2025');
   await page.locator('.pa-pair').first().waitFor();
   assert.equal(await page.locator('.pa-controls select').last().inputValue(),'2025');
   assert.equal(await page.locator('.pa-pair').first().locator('a').textContent(),careerData.players.find(p=>p.playerId==='7564').name);
   await page.locator('.pa-game summary').first().click();
   await page.locator('.pa-row').first().waitFor();
   assert.equal(await page.locator('.pa-row').count(),18);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(base+'analytics/trade-museum.html');
   const trades=page.locator('#results button[data-id]');await trades.first().waitFor();
   let found=false;
   for(let i=0;i<Math.min(await trades.count(),12);i++){
    await trades.nth(i).click();
    const section=page.locator('#receiptNflRankings');
    try{await section.waitFor({state:'visible',timeout:2000});found=true;break}catch{await page.locator('#close').click()}
   }
   assert(found,'Expected verified traded player NFL ranking context');
   const link=page.locator('#receiptNflRankings a').first();
   const tradeId=new URL(await link.getAttribute('href'),page.url()).searchParams.get('player');
   assert(careerData.players.some(p=>p.playerId===tradeId&&p.seasonRankings?.length));
   await page.screenshot({path:'/tmp/fellas-scoped-preview/trade-nfl-'+engine+'-'+width+'.png',fullPage:true});
   assert.deepEqual(errors,[]);await page.close();
  }
 }
 const linked=await browser.newPage();await linked.goto(base+'labs/player-record-preview.html');
 const card=linked.locator('[data-player-record]').first();await card.waitFor();await card.getByText(/Player rankings/).click();
 const playerLink=card.locator('a[href*="player-directory-preview"]').first();const dest=await playerLink.getAttribute('href');assert(dest);await playerLink.click();
 assert.equal(new URL(linked.url()).searchParams.get('player'),new URL(dest,base+'labs/').searchParams.get('player'));
 await linked.locator('#dynamic-player-profile h2').waitFor();await linked.close();
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'labs/record-book-release-preview.html');
  await page.locator('.collection').first().waitFor();assert.equal(await page.locator('.collection').count(),4);
  const hubSearch=page.locator('#hub-query');await hubSearch.fill(known.name);
  const hit=page.locator('.hub-search-hit').filter({hasText:known.name}).filter({hasText:'Player profile'}).first();await hit.waitFor();assert((await hit.getAttribute('href')).includes('player='));
  await hubSearch.fill('zz-no-record-zz');assert.equal(await page.locator('.hub-search-hit').count(),0);await hubSearch.fill('');
  assert(await page.locator('#hub-board .hub-board-row').first().isVisible());
  assert.equal(await page.locator('#release-metrics .data-stat').count(),3);
  assert((await page.locator('#release-summary').textContent()).includes('204 additional research categories'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Release hub horizontal overflow');
  await page.screenshot({path:'/tmp/fellas-scoped-preview/release-hub-'+engine+'-'+width+'.png',fullPage:true});
  await page.getByRole('link',{name:/Historical research/}).click();
  const cards=page.locator('[data-scoped-record]');await cards.first().waitFor();
  assert.equal(await cards.count(),12);assert.equal(await page.locator('#scoped-preview [aria-live]').textContent(),'Showing 12 of 45 matching records');
  assert.equal(await page.locator('.scoped-ownership-table').count(),0);
  await page.locator('#scoped-family').selectOption('Historical transactions');
  assert.equal(await page.locator('#scoped-preview [aria-live]').textContent(),'Showing 12 of 24 matching records');
  await page.locator('#scoped-family').selectOption('Post-waiver production');assert.equal(await cards.count(),5);
  await page.locator('#scoped-family').selectOption('Lineup hindsight');assert.equal(await page.locator('#scoped-preview [aria-live]').textContent(),'Showing 12 of 16 matching records');
  await page.locator('#scoped-search').fill('zz-no-record-zz');assert.equal(await cards.count(),0);
  await page.locator('#scoped-search').fill('');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Historical research horizontal overflow');
  await page.screenshot({path:'/tmp/fellas-scoped-preview/historical-'+engine+'-'+width+'.png',fullPage:true});
  await page.getByRole('link',{name:'Explore all research collections'}).click();
  await page.locator('.collection').first().waitFor();assert.deepEqual(errors,[]);await page.close();
 }
 const incomplete=await browser.newPage();
 const partial=structuredClone(bundle);delete partial.projections['fellas-central-historical-research-preview-v1.json'];
 await incomplete.route('**/data/fellas-next-major-website-bundle-v1.json',route=>route.fulfill({json:partial}));
 await incomplete.goto(base+'labs/record-book-release-preview.html');
 await incomplete.getByText('Release preview unavailable or stale.').waitFor();assert.equal(await incomplete.locator('.collection').count(),0);await incomplete.close();
 const missing=await browser.newPage();
 await missing.route('**/data/fellas-next-major-website-bundle-v1.json',route=>route.fulfill({status:404,body:'Missing'}));
 await missing.goto(base+'labs/scoped-record-preview.html');await missing.getByText('Preview unavailable or stale.').waitFor();assert.equal(await missing.locator('[data-scoped-record]').count(),0);await missing.close();
 console.log('PASS scoped record preview '+engine+' desktop/mobile, search, filters, rankings, portfolio, pagination, stale-data withholding');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
