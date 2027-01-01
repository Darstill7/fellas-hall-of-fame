import './check-site-integrity.mjs';
import './test-gm-late-picks.mjs';
import {execFileSync} from 'node:child_process';
import {gmHistory,gmCareers} from '../assets/gm-performance.mjs';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {fellasLeague} from '../assets/league-config.mjs';
import {readFileSync} from 'node:fs';
execFileSync(process.execPath,['scripts/test-draft-live.mjs']);
const stories=JSON.parse(readFileSync('data/manager_biographies_awards.json')).managers;
const career=JSON.parse(readFileSync('data/fellas-central-career-v1.json'));
{
 const read=k=>JSON.parse(readFileSync('data/fellas-central-'+k+'-v1.json'));
 const raw=readFileSync('assets/fellas-trade-museum-data.js','utf8');
 const trades=JSON.parse(raw.split('window.FELLAS_TRADE_MUSEUM=')[1].trim().replace(/;$/,''));
 const inputs={teams:fellasLeague.managers,draft:read('draft-receipts'),adds:read('acquisition-receipts'),ledger:read('player-starts'),schedule:read('matchups'),trades};
 const players=JSON.parse(readFileSync('data/fellas-next-major-website-bundle-v1.json')).projections['fellas-central-player-career-preview-v1.json'].players;
 const seasons=gmHistory(inputs,JSON.parse(readFileSync('data/v9_draft_engine.json')),players);
 assert.equal(seasons.length,7);
 const stilly2025=seasons.find(s=>s.year===2025).league.find(r=>r.owner==='Stilly');
 assert.equal(stilly2025.draftRank,5);
 assert.equal(stilly2025.draftNet.toFixed(2),'98.06');
 const swap=stilly2025.groups[2].items.find(p=>p.trade==='1276026193660899328');
 assert.equal(swap.direct,22780);
 assert.equal(swap.sent,30210);
 assert.equal(swap.earned,25550);
 const purdy=stilly2025.groups[0].items.find(p=>p.name==='Brock Purdy');
 assert.equal(purdy.round,15);
 assert.equal(purdy.cost.toFixed(2),'7.02');
 assert.equal(purdy.maxLoss,0);
 assert.equal(purdy.delta,0);
 console.log('2025 verified',JSON.stringify([stilly2025.draftGrade,stilly2025.grade,stilly2025.rank,stilly2025.groups.map(g=>g.delta),purdy.cost,swap.earned,swap.sent]));
 for(const s of seasons)for(const r of s.league){
  assert(Math.abs(r.delta-r.draftNet-r.groups[2].delta-r.groups[3].delta)<1e-6);
 }
 assert.equal(gmCareers(seasons).length,12);
 assert.equal(gmCareers(seasons,'Keepers').length,10);
 for(const {year,weeks,league} of seasons){
  assert.equal(league.length,10);
  for(const r of league){
   const games=inputs.schedule.games.filter(g=>g.year===year&&g.stage==='regular');
   const points=games.reduce((sum,g)=>sum+(g.home===r.owner?g.homeScore:g.away===r.owner?g.awayScore:0),0);
   assert.equal(Math.round(r.total*100),Math.round(points*100));
   assert(r.groups.reduce((sum,g)=>sum+g.count,0)<=9*weeks);
   if(year<2025)assert.equal(r.groups[1].count,0);
  }
 }
 execFileSync(process.execPath,['scripts/build-gm-supplement.mjs','--check']);
 const coverage=inputs.ledger.coverage;
 assert.equal(coverage.acceptedLineups,960);
 assert.equal(coverage.emptySlots,8);
 assert.equal(coverage.starterObservations,8632);
 assert.equal(seasons[0].league.flatMap(r=>r.groups[4].rows.filter(s=>s.id)).length,0);
 for(const s of seasons)for(const r of s.league){
  const starts=r.groups.flatMap(g=>g.rows).filter(x=>x.id);
  for(let w=1;w<=s.weeks;w++){
   const rows=starts.filter(x=>x.week===w);
   const game=inputs.schedule.games.find(g=>g.year===s.year&&g.stage==='regular'&&g.week===w&&[g.home,g.away].includes(r.owner));
   assert(rows.length>0&&rows.length<=9);
   assert.equal(rows.reduce((n,x)=>n+x.points,0),Math.round(100*(game.home===r.owner?game.homeScore:game.awayScore)));
  }
 }
 const league=seasons[0].league;
 assert.equal(league.length,10);
 assert.deepEqual(league.find(r=>r.owner==='Birch').groups.map(g=>g.rank),[2,7,8,7,undefined]);
 assert(league.every(r=>!r.groups.at(-1).rank));
 for(const r of league){
  assert.equal(r.groups.reduce((n,g)=>n+g.count,0),r.owner==="Thommy"?124:126);
  const games=inputs.schedule.games.filter(g=>g.year===2026&&g.stage==='regular');
  const total=games.reduce((n,g)=>n+(g.home===r.owner?g.homeScore:g.away===r.owner?g.awayScore:0),0);
  assert.equal(Math.round(total*100),Math.round(r.total*100));
 }
 const stilly=league.find(r=>r.owner==='Stilly');
 const draft=stilly.groups.find(g=>g.source==='Draft');
 assert.equal(draft.rows.filter(s=>s.name==='Breece Hall').reduce((n,s)=>n+s.points,0),3850);
 const duplicate=structuredClone(inputs.ledger);
 const rows=Object.values(duplicate.starts).find(a=>a.some(g=>g[0]===2026));
 rows.push(rows.find(g=>g[0]===2026));
 assert.throws(()=>gmHistory({...inputs,ledger:duplicate},JSON.parse(readFileSync('data/v9_draft_engine.json')),players));
 const picks=league.flatMap(t=>t.groups.slice(0,2).flatMap(g=>g.items));
 const love=picks.find(p=>p.name==='Jeremiyah Love'),puka=picks.find(p=>p.name==='Puka Nacua');
 assert(puka.used===7&&puka.delta<0&&love.delta<0&&love.earned/100>love.curve[11].cost);
 assert(puka.cost>45+20);
 assert(picks.some(p=>!p.used&&p.delta<0));
 for(const pick of picks)assert(pick.curve.every((v,i,a)=>!i||v.cost<=a[i-1].cost));
 for(const season of seasons){
  const deals=season.league.flatMap(r=>r.groups[2].items);
  assert.equal(deals.reduce((n,d)=>n+d.earned-d.sent,0),0);
 }
}
const engine=process.argv[2]||'chromium';
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium' && process.env.FELLAS_LOCAL_CHROME?{executablePath:process.env.FELLAS_LOCAL_CHROME,args:['--no-sandbox','--disable-gpu']}:{});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.setDefaultTimeout(10000);
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  for(const name of fellasLeague.managers){
   await page.goto('http://127.0.0.1:8123/managers/profile.html?manager='+name);
   await page.waitForSelector('.form');
   assert.equal(await page.textContent('h1'),name);
   const m=career.managers.find(x=>x.manager===name);
   assert.equal(await page.locator('#identity .stats b').first().textContent(),[m.regular.w,m.regular.l,...(m.regular.t?[m.regular.t]:[])].join('–'));
   const entry=stories[name==='Thommy'?'Tom':name];
   await page.click('article a[href="#story"]');
   await page.waitForSelector('#column-game a');
   assert.equal(await page.textContent('#column-title'),entry.headline);
   assert.deepEqual(await page.locator('.column-copy p').allTextContents(),entry.biography.trim().split(/\n\s*\n/));
   assert.equal(await page.textContent('#share'),'Share story');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' story overflow');
   const {year,week,opponent}=entry.featuredGame;
   assert.equal(await page.getAttribute('#column-game a','href'),'#seasons/'+year+'/'+week);
   assert.ok((await page.textContent('#column-game')).includes(opponent));
   if(name==='Stilly'){
    await page.click('#column-game a');
    await page.waitForSelector('.selected-game[data-game="#seasons/'+year+'/'+week+'"]');
    await page.goBack();
    await page.waitForSelector('#column-game a:focus');
   }
   await page.click('article a[href="#overview"]');
   await page.waitForSelector('.form');
   for(const [tab,selector] of Object.entries({overview:'.form',seasons:'.pa-stats',records:'#owned>*',rivals:'details',gm:'details'})){
    await page.click('nav a[href="#'+tab+'"]');
    await page.waitForSelector('nav a[aria-current][href="#'+tab+'"]');
    await page.waitForSelector('article '+selector);
    if(tab==='gm'){
     await page.waitForSelector('article a[href*="player-directory-preview"]:visible');
     assert.equal(await page.locator('.gm-pick .pick-why').count(),15);
     assert.equal(await page.locator('.gm-research[open]').count(),0);
     await page.locator('.gm-research > summary').click();
     const gm=page.locator('#gm-performance');
     assert.match(await gm.locator('.stats b').first().textContent(),/^[ABCDF]$/);
     assert.equal(await gm.locator('summary .category-rank').count(),4);
     assert.equal(await gm.locator('a[href$="#gm"]').count(),10);
     if(name==='Thommy')assert.doesNotMatch(await gm.textContent(),/87\.72 pts/);
     if(name==='Stilly')assert(await gm.locator('a[href*="trade-museum.html"]').count()>0);
    }
    if(tab==='seasons'){
     await page.selectOption('#metric',{index:1});
     assert.match(await page.locator('article summary small').first().textContent(),/win pct/);
    }
    if(tab==='gm')await page.locator('#gm-performance summary').first().click();
    if(['seasons','rivals'].includes(tab))await page.locator('article summary').first().click();
    if(tab==='gm')assert(await page.locator('#gm-performance details[open] a[href*="player-directory-preview"]:visible').count()>0);
    assert.doesNotMatch(await page.innerText('article'),/NaN|undefined|Retry loading/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+width+' '+tab);
   }
  }
  await page.selectOption('#identity select',{label:'Stilly'});
  await page.waitForURL(url=>url.searchParams.get('manager')==='Stilly'&&url.hash==='#gm');
  await page.waitForSelector('article details');
  assert.equal(await page.textContent('h1'),'Stilly');
  const adams=page.locator('.gm-pick').filter({has:page.getByRole('link',{name:'Davante Adams',exact:true})});
  assert.equal(await adams.locator('.gm-decision-number').textContent(),'+9.5');
  await adams.locator('summary').click();
  for(const phrase of ['WR6 through Week 4','64.00 points in 4 starts','+9.5 decision points','Overall grade impact +0.95','Draft category impact +2.37','Draft rank #27 of 130','Trade graded separately'])
   assert.ok((await adams.innerText()).includes(phrase),phrase);
  const rankLinks=page.locator('.gm-scorecard a[href*="view=board"]');
  assert.equal(await rankLinks.count(),5);
  for(const key of ['overall','draft','keeper','trade','pickup']){
   const rankLink=page.locator('.gm-scorecard a[href*="rank='+key+'"]');
   const params=new URLSearchParams((await rankLink.getAttribute('href')).split('#')[1]);
   assert.equal(params.get('year'),'2026');assert.equal(params.get('gm'),'Stilly');assert.equal(params.get('rank'),key);
  }
  const linkedDeal=page.locator('#gm-history [data-trade-decision="1413584172332654592"]');
  assert.equal(await linkedDeal.locator('.gm-trade-grade strong').textContent(),'B+');
  assert.equal(await linkedDeal.locator('.gm-trade-score').textContent(),'89.65/100');
  assert.equal(await linkedDeal.locator('.gm-trade-status').textContent(),'Provisional · Through Week 14');
  assert.equal(await linkedDeal.locator('[data-metric=decision]').textContent(),'+6.4');
  assert.equal(await linkedDeal.locator('[data-metric=overall]').textContent(),'+0.64');
  assert.equal(await linkedDeal.locator('[data-metric=rank]').textContent(),'#4 of 26');
  assert.deepEqual(await linkedDeal.locator('.incoming li').allTextContents(),['Devaughn Vele',"Ja'Marr Chase"]);
  assert.deepEqual(await linkedDeal.locator('.outgoing li').allTextContents(),['Breece Hall','Davante Adams','George Kittle']);
  assert.match(await linkedDeal.locator('.gm-trade-link').getAttribute('href'),/manager=Stilly&trade=1413584172332654592$/);
  assert.match(await page.locator('.gm-pick').filter({hasText:'Bo Nix'}).innerText(),/0\.00/);

  await page.selectOption('#gm-period','2020');
  assert.match(await page.textContent('#gm-performance'),/2020 regular season/);
  assert.equal(await page.locator('.category-rank').count(),3);
  await page.selectOption('#gm-period','career');
  assert.match(await page.innerText('#gm-performance'),/Career grade/);
  assert.equal(await page.locator('#gm-performance > a[href*="gmYear=20"]').count(),7);
  await page.locator('#gm-performance summary').first().click();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Career overflow');
  await page.selectOption('#gm-period','2026');
  assert.equal(new URL(page.url()).hash,'#gm');
  const ownerData=career.managers.find(x=>x.manager==='Stilly');
  const chapter=tab=>page.locator('nav[aria-label="Profile chapters"] a[href="#'+tab+'"]').click();
  await chapter('overview');
  await page.locator('.fr-season .form').waitFor();
  assert.equal(await page.locator('.fr-season .form a').count(),5);
  await page.locator('#profile-playoffs a').waitFor();
  assert.equal(await page.locator('.fr-season #profile-playoffs').count(),0);
  await chapter('seasons');
  await page.locator('.fr-jump select').selectOption({label:'2023'});
  const season=page.locator('.fr-seasons > details[open]');
  assert.match(await season.locator(':scope > summary').innerText(),/2023 · Champion/);
  assert.equal(await season.locator('.season-game').count(),14);
  await page.locator('#metric').selectOption({index:1});
  assert.match(await season.locator(':scope > summary small').textContent(),/win pct/);
  await chapter('records');
  const high=page.locator('.fr-bests .game-link').first();
  await high.waitFor();
  assert.equal(await page.locator('.fr-records > .fr-panel').count(),3);
  const bestHash='#seasons/'+ownerData.bestWeek.year+'/'+ownerData.bestWeek.week;
  assert.equal(await high.getAttribute('href'),bestHash);
  await high.click();
  await page.locator('.selected-game[data-game="'+bestHash+'"]').waitFor();
  await page.goBack();
  await page.locator('.fr-bests .game-link:focus').waitFor();
  await chapter('rivals');
  await page.locator('.fr-jump select').selectOption({label:'Tony'});
  const rival=page.locator('.fr-rivals > details[open]');
  assert.equal(await rival.locator('.fr-opponent').textContent(),'Tony');
  assert.equal(await rival.locator('.game-link').count(),ownerData.headToHead.find(x=>x.opponent==='Tony').games);
  const previous=rival.locator('.game-link').last();
  const hash=await previous.getAttribute('href');
  await previous.click();
  await page.locator('.selected-game[data-game="'+hash+'"]').waitFor();
  await page.goBack();
  await page.locator('.fr-rivals details[open] a:focus[href="'+hash+'"]').waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log(width,'all chapters passed');
 }
 // All production surfaces should retain the same five primary destinations.
 const routes=['analytics/record-stories.html',"managers/profile.html","analytics/drafts.html","analytics/draft-intelligence.html","analytics/keeper-tracker.html","analytics/offseason.html","analytics/manager-report-cards.html","analytics/rivalries.html","analytics/expanded-records.html","analytics/schedule-matrix.html","analytics/power-ratings.html","seasons/espn-origins.html","seasons/unified-record-book.html","hall/players.html","index.html","index.html?view=dashboard","managers/index.html","analytics/records.html","managers/record-books.html?manager=Stilly","analytics/trade-museum.html","seasons/index.html","labs/player-directory-preview.html?player=4046","hall/index.html"];
 for(const width of [375,1280]){
  await page.setViewportSize({width,height:850});
  for(const route of routes){
   const surface=await browser.newPage({viewport:{width,height:850}});
   surface.on('pageerror',e=>errors.push(route+' '+e.message));
   try{
   await surface.goto('http://127.0.0.1:8123/'+route+(route==='managers/profile.html'?'?manager=Stilly':''));
   const hallHome=route==='index.html';
   if(hallHome)await surface.waitForURL(url=>url.pathname.endsWith('/legacy-home.html'));
   const nav=surface.locator(hallHome?'nav.nav[aria-label="Main navigation"]':'.fellas-app-nav');
   await nav.waitFor();
   assert.deepEqual(await nav.locator(hallHome?'a':'a span').allTextContents(),['Home','My Team','League','Front Office','History'],route);
   assert.equal(await nav.locator('a[aria-current]').count(),1,route);
   assert(await surface.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow on '+route);
   const chapters=surface.locator('.league-chapters');
   if(await chapters.count())assert.equal(await chapters.locator('a[aria-current]').count(),1,route);
   }finally{await surface.close()}
  }
 }
 await page.goto('http://127.0.0.1:8123/managers/profile.html?manager=Stilly#records');
 await page.locator('#owned > *').first().waitFor();
 const counts=await page.evaluate(async()=>{
  const {loadUnifiedOwnership}=await import('/assets/unified-ownership-source.mjs');
  const data=await loadUnifiedOwnership();
  return [data.rows.find(r=>r.manager==='Stilly').total,data.categoryCount];
 });
 assert((await page.locator('#owned').innerText()).includes(counts.join(' of ')));
 await page.locator('article a[href*="record-books.html"]').click();
 await page.waitForLoadState('networkidle');
 await page.locator('#manager-destination a').first().click();
 await page.waitForURL(url=>url.pathname.endsWith('/managers/profile.html')&&url.searchParams.get('manager')==='Stilly'&&url.hash==='#records');
 await page.locator('#owned > *').first().waitFor();
 await page.goto('http://127.0.0.1:8123/analytics/trade-museum.html?manager=Stilly');
 const card=page.locator('#results .tm-card').first();
 await card.waitFor();assert.equal(await card.locator('.tm-package').count(),1);
 assert.equal(await card.locator('.tm-package-name').textContent(),'Stilly');
 assert.deepEqual(await card.locator('.tm-package-assets small').allTextContents(),['Incoming','Outgoing']);
 await card.click();await page.locator('#detail[open]').waitFor();
 assert.equal(await page.locator('#detail .tm-side h3').first().textContent(),'Stilly');
 await page.locator('#close').click();
 await page.goto('http://127.0.0.1:8123/analytics/records.html?manager=Stilly');
 await page.locator('#rb30-manager').selectOption('Stew');
 await page.waitForLoadState('networkidle');
 await page.locator('#premium-record-hub-link').click();
 await page.locator('#history-owner').waitFor();
 assert.equal(await page.locator('#history-owner').inputValue(),'Stew');
 await page.locator('#history-owner').selectOption('Birch');
 await page.waitForLoadState('networkidle');
 await page.locator('.hero-side a').click();
 await page.waitForURL(url=>url.pathname.endsWith('record-books.html')&&url.searchParams.get('manager')==='Birch');
 await page.locator('#profile .card').first().waitFor();
 await page.waitForLoadState('networkidle');
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  await page.goto('http://127.0.0.1:8123/seasons/?year=2025');
  await page.locator('#standings tr').first().waitFor();
  await page.locator('#season-order').selectOption('final');
  await page.waitForFunction(()=>document.querySelector('#standings tr a')?.textContent==='Scott');
  assert.equal(await page.locator('#standings tr').count(),10);
  await page.locator('#season').selectOption('2026');
  assert.equal(await page.locator('#season-order').inputValue(),'regular');
  await page.locator('#edition-draft').click();
  await page.locator('#pick-owner').selectOption('Stilly');
  await page.locator('#pick-list a').first().waitFor();
  assert.equal(await page.locator('.pick-row').count(),15);
  await page.fill('#pick-query','LaPorta');
  assert.equal(await page.locator('.pick-row').count(),1);
  assert.match(await page.locator('#pick-source').textContent(),/through Week 14/);
  assert.equal(await page.locator('#class-results tr').count(),150);
  assert.equal(await page.locator('#class-results tr:has(.pick-deal)').count(),25);
  await page.selectOption('#pick-owner','JMid');
  await page.fill('#pick-query','Jeremiyah Love');
  await page.locator('.pick-cost summary').click();
  await page.selectOption('.pick-cost select','12');
  assert.match(await page.textContent('.pick-cost p'),/Surplus \+16\.49/);
  await page.selectOption('#pick-owner','Stilly');
  await page.fill('#pick-query','Breece Hall');
  assert.match(await page.locator('#pick-list .pick-deal').textContent(),/JMid.*Package.*Chase/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Draft trade overflow');
  await page.locator('#pick-list .pick-deal').click();
  await page.waitForSelector('#detail[open]');
  assert.match(await page.textContent('#detailBody'),/Breece Hall/);
  assert.match(await page.textContent('#detailBody'),/Chase/);
  await page.waitForLoadState('networkidle');
  await page.goto('http://127.0.0.1:8123/analytics/draft-value-lab.html',{waitUntil:'networkidle'});
  assert.match(await page.textContent('#round-scope'),/Week 14/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Draft explorer overflow');
  await page.goto('http://127.0.0.1:8123/index.html?view=dashboard');
  await page.locator('#my-manager').selectOption('Stilly');
  await page.locator('.form-strip summary').click();
  assert.equal(await page.locator('.form-marks b').count(),5);
  assert.equal(await page.locator('.form-match strong').count(),5);
  await page.waitForLoadState('networkidle');
 }
 for(const width of [375,1280]){
  await page.setViewportSize({width,height:844});
  const visit=async path=>{
   await page.goto('http://127.0.0.1:8123/'+path,{waitUntil:'networkidle'});
   await page.waitForSelector('.fellas-app-nav');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),path+' overflow '+width);
  };
  for(const [season,playerName] of [[2025,'Brock Purdy'],[2026,'Bo Nix']]){
   await visit('analytics/draft-intelligence.html?year='+season);
   const notes=page.locator('#manager-evidence-rows > details').filter({hasText:'Stilly'});
   await notes.locator('summary').first().click();
   await notes.getByText('All pick costs',{exact:true}).click();
   assert((await notes.innerText()).includes('R15 · '+playerName+' · 0.00 pts − 0.00 cost'),season+' late QB cost');
  }
  await visit('analytics/draft-value-2.html?year=2025&q=Puka');
  assert.match(await page.innerText('#list'),/R1 #7/);
  await page.locator('#list summary').first().click();
  await page.locator('#list select').first().selectOption({label:'R12'});
  assert.match(await page.innerText('#list output'),/A/);
  await page.selectOption('#year','2026');
  assert.equal(await page.locator('#list details').count(),150);
  assert.match(await page.innerText('#list'),/Puka Nacua/);
  assert.match(await page.innerText('#metrics'),/150\/150/);
  assert.equal(await page.locator('#teams tbody tr').count(),10);
  assert.equal(await page.locator('#chart tbody tr').count(),15);
  await visit('analytics/rivalry-war-room.html?a=Thommy&b=Stilly');
  assert.equal(await page.inputValue('#a'),'Tom');
  await page.locator('#swap').click();
  assert.match(await page.getAttribute('#alink','href'),/manager=Stilly#rivals/);
  await page.locator('#post-pair a[href*="year=2024"]').click();
  await page.waitForSelector('#follow-team');
  assert.equal(await page.inputValue('#follow-team'),'Stilly');
  assert.equal(await page.locator('.match.final:visible').count(),1);
  await page.selectOption('#follow-team','');
  assert.equal(await page.locator('#playoff-view .match:visible').count(),5);
  await page.waitForLoadState('networkidle');
  await visit('hall/championship-stories.html?year=2024');
  assert.equal(await page.inputValue('#finalist'),'Thommy');
  await page.selectOption('#finalist','Stilly');
  assert.equal(await page.locator('#final-years a[href*="year=2024"]').count(),1);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}

