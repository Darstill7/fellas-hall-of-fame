import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {createRecordRegistryView} from '../assets/record-registry-view.mjs';
const registry=JSON.parse(fs.readFileSync('data-integrity/record-registry-preview.generated.json','utf8'));
const view=createRecordRegistryView(registry,{allowPreview:true});
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
const base='http://127.0.0.1:8765/';
try{
 for(let attempt=0;attempt<50;attempt++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 for(const [name,engine,viewport] of [['chromium',chromium,{width:1440,height:900}],['webkit-mobile',webkit,{width:390,height:844}]]){
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage({viewport});
   await page.goto(base+'analytics/record-holders.html?recordRegistryPreview=1&manager=Stilly');
   await page.locator('#record-manager-selected').filter({hasText:'Stilly · '+view.owned('Stilly').length+' proposed records'}).waitFor();
   assert.equal(await page.locator('#record-manager-results .record-finder-result').count(),view.owned('Stilly').length);
   const feature=view.category('career-weekly-highs');
   assert.equal(await page.locator('.records-feature h2').textContent(),feature.label);
   assert((await page.locator('.records-feature-number').textContent()).includes(String(feature.leaders[0].value)));
   for(const holder of feature.holders)assert((await page.locator('.records-feature-holder').textContent()).includes(holder));
   assert.equal(await page.locator('#record-leaders .leader-card,#record-other .leader-card').count(),Object.keys(registry.ownership).length);
   await page.selectOption('#record-compare-left','Stilly');
   await page.selectOption('#record-compare-right','Thommy');
   assert((await page.locator('#record-compare-results').innerText()).includes(view.compare('Stilly','Thommy').shared.length+' shared'));
   await page.locator('#complete-record-index > details > summary').click();
   await page.locator('#record-category-query').fill('career-weekly-highs');
   assert.equal(await page.locator('#expanded-record-categories .category-card').count(),1);
   await page.locator('#record-category-query').fill('');
   assert.equal(await page.locator('#expanded-record-categories .category-card').count(),registry.categoryCount);
   await page.locator('#record-family-nav button').filter({hasText:/^Playoffs$/}).click();
   assert.equal(await page.locator('#expanded-record-categories .category-card').count(),registry.categories.filter(c=>c.family==='Playoffs').length);
   const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
   assert(width.scroll<=width.inner+2,'Horizontal overflow '+name+' '+JSON.stringify(width));
   await page.locator('#record-manager-results a').filter({hasText:'Explore full manager portfolio'}).click();
   await page.locator('#owned-records h2').filter({hasText:'Records Stilly owns · '+view.owned('Stilly').length}).waitFor();
   assert.equal(await page.locator('#owned-records .owned-record').count(),view.owned('Stilly').length);
   assert.equal(await page.locator('#owned-records .record-share-button').count(),0);
   assert(new URL(page.url()).searchParams.get('recordRegistryPreview')==='1');
   await page.goto(base+'analytics/record-holders.html?recordRegistryPreview=1#registry-career-weekly-highs');
   await page.locator('#registry-career-weekly-highs').waitFor({state:'visible'});
   for(const [slug,manager] of [['stilly','Stilly'],['tom','Thommy']]){
    await page.goto(base+'managers/'+slug+'/?recordRegistryPreview=1');
    const card=page.locator('[data-profile-owned-records]');
    await card.filter({hasText:view.owned(manager).length+' of '+view.categoryCount+' proposed records'}).waitFor();
    assert((await card.getAttribute('href')).includes('recordRegistryPreview=1'));
   }
   console.log('PASS '+name+': registry ownership, comparison, filters, navigation, deep link and franchise snapshots');
  }finally{await browser.close()}
 }
}finally{server.kill()}
