// Verify generated fixture editions in both engines; fixture root is disposable.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
const root=path.resolve(process.argv[2]);const output=path.resolve('data-integrity/editorial-fixture-browser');
await fs.mkdir(output,{recursive:true});
const server=http.createServer(async(req,res)=>{try{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);assert(f.startsWith(root+path.sep));const data=await fs.readFile(f);const types={'.html':'text/html','.css':'text/css','.jpg':'image/jpeg','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(data)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 for(const [label,engine,width] of [['iphone-small',webkit,375],['iphone-modern',webkit,390],['mobile-chromium',chromium,430],['desktop',chromium,1280]]){
  const browser=await engine.launch();
  try{for(const week of [14,15,16,17])for(const kind of ['hangover','shitter']){
   const route=kind==='hangover'?'tuesday-hangover/2026-week-'+week+'.html':'weekly-shitter/issue-'+String(week-9).padStart(2,'0')+'.html';
   const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500,...(engine===webkit?{isMobile:width<500}:{})});
   try{
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const response=await p.goto('http://127.0.0.1:'+server.address().port+'/'+route);assert.equal(response.status(),200);
    await p.locator('details.edition-contents').evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
    const result=await p.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,title:document.querySelector('h1')?.textContent,anchors:[...document.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.hash.slice(1))),roasts:document.querySelectorAll('.roast-label').length,picks:document.querySelectorAll('.match-card').length,regular:document.querySelectorAll('#table tr').length,consolation:document.querySelectorAll('table.standings tbody:not(#table) tr').length,preview:document.querySelectorAll('.shitter-bowl-preview').length,share:!!document.querySelector('#share'),copy:!!document.querySelector('#copy'),images:[...document.images].every(i=>i.complete&&i.naturalWidth>0)}));
    assert.equal(errors.length,0,errors.join('; '));assert(result.title?.includes('TEST ONLY'));assert(result.width<=result.viewport+2,route+' overflow '+JSON.stringify(result));assert(result.anchors&&result.share&&result.copy&&result.images);
    const expected=week===14?5:week===17?1:2;
    if(kind==='hangover'){assert.equal(result.roasts,expected);assert.equal(result.regular,10)}else assert.equal(result.picks,expected);
    if(kind==='shitter'&&week===15){assert.equal(result.consolation,0,route+' pregame standings must be absent');assert.equal(result.preview,1,route+' opening preview must be present')}else if(week>14){assert.equal(result.consolation,4,route+' scored standings required');assert.equal(result.preview,0,route+' opening preview must not recur')}
    await p.screenshot({path:path.join(output,kind+'-week'+week+'-'+label+'.png'),fullPage:true});
    console.log('PASS fixture browser '+kind+' Week '+week+' '+label);
   }finally{await p.close()}
  }}finally{await browser.close()}
 }
}finally{server.close()}
