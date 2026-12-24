import {chromium, webkit} from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const root=process.cwd(),base='/fellas-hall-of-fame/';
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith(base)){res.writeHead(404);res.end();return;}
  const rel=decodeURIComponent(url.pathname.slice(base.length));
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{
    const bytes=await fs.readFile(file);
    const mime=file.endsWith('.svg')?'image/svg+xml':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.html')?'text/html':'text/plain';
    res.writeHead(200,{'Content-Type':mime});res.end(bytes);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const url='http://127.0.0.1:'+server.address().port+base+'weekly-shitter/issue-02.html';
const out=path.join(root,'data-integrity/visual-gate');
await fs.mkdir(out,{recursive:true});
let errors=[];
try{
  for(const [name,engine,width] of [['iphone-chromium',chromium,390],['iphone-webkit',webkit,390],['desktop-chromium',chromium,1280]]){
    const browser=await engine.launch({headless:true,...(name.includes('chromium')?{args:['--no-sandbox']}:{})});
    try{
      const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
      const page=await context.newPage();
      page.on('pageerror',e=>errors.push(name+' script '+e.message));
      await page.goto(url,{waitUntil:'networkidle'});
      const report=await page.evaluate(()=>{
        const heading=document.querySelector('h1');
        const cover=document.querySelector('.editorial-cover');
        const box=heading?.getBoundingClientRect();
        return {title:heading?.innerText||'',h1Count:document.querySelectorAll('h1').length,
          coverPresent:!!cover&&cover.getBoundingClientRect().height>250,coverTitle:cover?.querySelector('.cover-left>strong')?.innerText,hasClipArt:!!document.querySelector('.hero-figure img'),
          bodyWidth:document.documentElement.scrollWidth,viewport:innerWidth,
          headlineBounds:box?{left:box.left,right:box.right,width:box.width}:null,
          matchCards:document.querySelectorAll('.match-card').length,
          finalFlush:document.querySelector('#closing')?.innerText,
          masthead:document.querySelector('.mast-title')?.innerText,
          sponsor:document.querySelector('.sponsor')?.innerText,
          navItems:[...document.querySelectorAll('.story-nav a')].map(x=>({label:x.textContent.trim(),left:Math.round(x.getBoundingClientRect().left),top:Math.round(x.getBoundingClientRect().top),width:Math.round(x.getBoundingClientRect().width)})),
          sponsorHeight:Math.round(document.querySelector('.sponsor')?.getBoundingClientRect().height||0),
          dropcapFloat:getComputedStyle(document.querySelector('.drop'),'::first-letter').float,
          writerLedger:document.querySelector('.ledger')?.innerText};
      });
      const checks=[
        [report.h1Count===1,'exactly one headline'],
        [report.title.includes("Everybody's a Genius"),'approved article headline'],
        [report.coverPresent&&report.coverTitle?.includes('HELL'),'typographic cover rendered'],
        [!report.hasClipArt,'old AI illustration removed'],
        [report.bodyWidth<=width+3,'no horizontal overflow'],
        [report.matchCards===5,'five separate game cards'],
        [report.finalFlush==='The Final Flush','Final Flush is the closing section'],
        [report.masthead?.includes('SHITTER'),'publication masthead visible'],
        [report.sponsor?.includes('Fictional parody'),'sponsorship disclosed'],
        [!report.writerLedger?.includes('Provisional'),'unaudited prediction record not presented as certified'],
        [width>=500||(
          report.navItems.length===4 &&
          new Set(report.navItems.map(x=>x.top)).size===2 &&
          report.navItems.every(x=>x.width>140 && x.width<width/2)
        ),'two-row mobile section navigation'],
        [width>=500||report.dropcapFloat==='none','no detached mobile drop cap'],
        [width>=500||report.sponsorHeight<145,'compact mobile sponsor block']
      ];
      for(const [ok,label] of checks)if(!ok)errors.push(name+': '+label+' '+JSON.stringify(report));
      await page.screenshot({path:path.join(out,'weekly-shitter-'+name+'.png'),fullPage:true});
      const issue06Url=url.replace('issue-02.html','issue-06.html');
      const response=await page.goto(issue06Url,{waitUntil:'networkidle'});
      const playoff=await page.evaluate(()=>{
        const q=s=>document.querySelector(s), rect=s=>q(s)?.getBoundingClientRect();
        const nav=q('details.edition-contents');
        const initialClosed=nav&&!nav.open;
        if(nav)nav.open=true;
        const links=[...document.querySelectorAll('.story-nav a')];
        const anchors=links.every(a=>document.getElementById(a.hash.slice(1)));
        const navigationFits=links.every(a=>{const r=a.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.height>=44});
        if(nav)nav.open=false;
        return {title:q('h1')?.innerText,headingCount:document.querySelectorAll('h1').length,width:document.documentElement.scrollWidth,viewport:innerWidth,initialClosed,anchors,navigationFits,links:links.length,picks:document.querySelectorAll('.match-card').length,preview:document.querySelectorAll('.shitter-bowl-preview').length,standings:[...document.querySelectorAll('table th')].some(t=>t.textContent.trim()==='Cumulative PF'),coverHeight:rect('.editorial-cover')?.height,coverFits:!!rect('.cover-left>strong')&&q('.cover-left>strong').scrollWidth<=q('.cover-left>strong').clientWidth+2,gurt:!!q('#gurt'),closing:q('#closing')?.innerText,signoff:!!q('.final-flush-signoff'),images:[...document.images].every(i=>i.complete&&i.naturalWidth>0)};
      });
      const playoffChecks=[
        [response?.status()===200,'article loads'],
        [playoff.headingCount===1&&/PLAYOFFS/i.test(playoff.title||''),'single playoff headline'],
        [playoff.width<=width+2&&playoff.coverFits,'no page or cover overflow'],
        [playoff.initialClosed&&playoff.anchors&&playoff.navigationFits&&playoff.links===10,'collapsed accessible navigation'],
        [playoff.picks===2,'two championship matchup cards'],
        [playoff.preview===1&&!playoff.standings,'pregame preview without standings'],
        [playoff.gurt&&playoff.closing==='The Final Flush'&&playoff.signoff,'investigation and closing present'],
        [playoff.images,'article images loaded'],
        [width>=500||playoff.coverHeight<330,'compact mobile cover']
      ];
      for(const [ok,label] of playoffChecks)if(!ok)errors.push(name+' issue06: '+label+' '+JSON.stringify(playoff));
      await page.screenshot({path:path.join(out,'weekly-shitter-issue06-'+name+'.png'),fullPage:true});
      await page.screenshot({path:path.join(out,'weekly-shitter-issue06-first-screen-'+name+'.png')});
      console.log(name+' issue06',JSON.stringify(playoff));
      const christmasResponse=await page.goto(url.replace('issue-02.html','issue-07.html'),{waitUntil:'networkidle'});
      const christmas=await page.evaluate(()=>{
        const nav=document.querySelector('details.edition-contents');
        const closed=nav&&!nav.open;
        if(nav)nav.open=true;
        const links=[...document.querySelectorAll('.story-nav a')];
        const detail={
          title:document.querySelector('h1')?.innerText,
          width:document.documentElement.scrollWidth,
          viewport:innerWidth,
          h1Count:document.querySelectorAll('h1').length,
          closed,
          links:links.length,
          anchors:links.every(a=>document.getElementById(a.hash.slice(1))),
          tapTargets:links.every(a=>{const r=a.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.height>=44}),
          quotes:document.querySelectorAll('blockquote.christmas-quote cite').length,
          picks:document.querySelectorAll('#lines ~ section.match-card .pick').length,
          bowl:document.querySelectorAll('#bowl + p + .table-wrap tbody tr').length,
          image:document.querySelector('.hero-figure img')?.naturalWidth===1200,
          meta:document.querySelector('meta[property="og:image"]')?.content?.endsWith('issue-07-social.jpg'),
          closing:document.querySelector('#closing')?.innerText,
          buttons:[...document.querySelectorAll('.tools button')].every(b=>b.getBoundingClientRect().height>=40)
        };
        if(nav)nav.open=false;
        return detail;
      });
      const christmasChecks=[
        [christmasResponse?.status()===200,'article loads'],
        [christmas.h1Count===1&&/Christmas/i.test(christmas.title||''),'Christmas headline'],
        [christmas.width<=width+2,'no horizontal overflow'],
        [christmas.closed&&christmas.links===9&&christmas.anchors&&christmas.tapTargets,'accessible section navigation'],
        [christmas.quotes===10,'all ten attributed fictional quotes'],
        [christmas.picks===5,'five sportsbook predictions'],
        [christmas.bowl===4,'four Shitter Bowl participants'],
        [christmas.image&&christmas.meta,'share image and metadata'],
        [christmas.closing==='The Final Flush'&&christmas.buttons,'closing and usable share controls']
      ];
      for(const [ok,label] of christmasChecks)if(!ok)errors.push(name+' issue07: '+label+' '+JSON.stringify(christmas));
      await page.screenshot({path:path.join(out,'weekly-shitter-issue07-'+name+'.png'),fullPage:true});
      console.log(name+' issue07',JSON.stringify(christmas));
      await context.close();
      console.log(name,JSON.stringify(report));
    }finally{await browser.close();}
  }
}finally{server.close();}
if(errors.length){for(const e of errors)console.error(e);process.exitCode=1}
else console.log('PASS: Weekly Shitter mobile Chromium, mobile WebKit and desktop editorial layout');
