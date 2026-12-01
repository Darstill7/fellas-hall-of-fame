import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
 try{const p=resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,''));if(!p.startsWith(root+sep))throw Error('path');const body=await readFile(p);res.writeHead(200,{'Content-Type':({'.html':'text/html','.json':'application/json','.mjs':'text/javascript'})[extname(p)]??'application/octet-stream'});res.end(body);}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const b=await engine.launch({headless:true});
 try{for(const width of [390,1280]){
 const ctx=await b.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});try{
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port+'/analytics/trade-museum-review.html');
 await p.locator('#results article').first().waitFor();
 assert.equal(await p.locator('#results article').count(),58);
 await p.locator('#year').selectOption('2026');assert.equal(await p.locator('#results article').count(),13);
 await p.locator('#manager').selectOption('Stilly');assert(await p.locator('#portfolio').isVisible());
 assert((await p.locator('#results article').count())>0);
 await p.locator('#search').fill('nonexistent-trade');assert.equal(await p.locator('#results article').count(),0);
 await p.locator('#search').fill('');await p.locator('#manager').selectOption('all');await p.locator('#year').selectOption('all');
 await p.locator('#search').fill('748585137259884544');assert.equal(await p.locator('#results article').count(),1);
 await p.locator('#results article .side details summary').first().click();assert.equal(await p.locator('#results article .side details').first().evaluate(el=>el.open),true);
 assert.match(await p.locator('#results article').innerText(),/Scenario only/);
 await p.locator('#search').fill('');await p.locator('#review').check();assert((await p.locator('#results article').count())<58);
 const dims=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);assert(dims[0]<=dims[1]+2,'Horizontal overflow '+dims);
 assert.deepEqual(errors,[]);console.log(name+' '+width+'px review preview PASS');
 }finally{await ctx.close()}}
 }finally{await b.close()}
}}finally{await new Promise(r=>server.close(r))}
