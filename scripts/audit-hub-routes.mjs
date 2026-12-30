import {chromium,webkit} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:8181/';
const inventory=JSON.parse(fs.readFileSync('hub-inventory.json'));
const queue=inventory.map(p=>p.file);
const results=[];
const browser=await chromium.launch();
try{
 async function visit(){
  while(queue.length){
   const file=queue.shift(),page=await browser.newPage({viewport:{width:390,height:844}});
   const row={file,errors:[],reads:[]};
   try{
    await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    page.on('pageerror',e=>row.errors.push(e.message.slice(0,180)));
    page.on('response',r=>{
     if(r.status()>=400)row.errors.push(r.status()+' '+r.url().slice(base.length));
    });
    await page.addInitScript(()=>{
     const original=window.fetch;
     window.__reads=[];
     window.fetch=function(input,...args){
      const url=new URL(input.url||input,location.href);
      window.__reads.push({path:url.pathname,hub:new Error().stack.includes('/assets/league-data.mjs:')});
      return original.call(this,input,...args);
     };
    });
    await page.goto(base+file,{waitUntil:'domcontentloaded',timeout:15000});
    await page.waitForTimeout(750);
    row.destination=page.url().slice(base.length);
    row.reads=await page.evaluate(()=>window.__reads||[]);
   }catch(e){row.errors.push(e.message.slice(0,180))}
   finally{results.push(row);await page.close()}
  }
 }
 await Promise.all(Array.from({length:4},visit));
}finally{await browser.close()}
const outside=results.filter(r=>r.reads.some(x=>!x.hub&&/\.(json|csv)$/i.test(x.path)));
const errors=results.filter(r=>r.errors.length);
fs.writeFileSync('hub-runtime.json',JSON.stringify(results,null,2));
console.log('Routes',results.length,'with fetch',results.filter(r=>r.reads.length).length,'errors',errors.length,'outside hub',outside.length);
for(const r of [...errors,...outside])console.log('REVIEW',r.file,r.errors,r.reads.filter(x=>!x.hub).map(x=>x.path));
for(const engine of [chromium,webkit]){
 const b=await engine.launch();
 try{
  const p=await b.newPage({viewport:{width:390,height:844}});
  await p.goto(base+'managers/profile.html?manager=Stilly#seasons');
  const summary=p.locator('summary').filter({hasText:'What if we played the median?'}).first();
  await summary.waitFor({state:'attached'});
  await summary.evaluate(el=>el.parentElement.parentElement.closest('details').open=true);
  await summary.click();
  assert.equal(await summary.locator('..').locator('a[href*="manager="]').count(),9);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }finally{await b.close()}
}
assert.equal(results.length,inventory.length);
assert.equal(outside.length,0);
