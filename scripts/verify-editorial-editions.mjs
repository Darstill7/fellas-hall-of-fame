// Reusable editorial verification. Existing editions retain their historical tests.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readPostseasonEdition} from './read-postseason-editorial.mjs';
import {postseasonSections} from './render-postseason-editorial.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const files=(dir,re)=>fs.readdirSync(dir).filter(n=>re.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
const root='https://darstill7.github.io/fellas-hall-of-fame/';
const meta=(html,key)=>html.match(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]+)"'))?.[1];
const fmt=n=>(n/100).toFixed(2);
const cents=n=>Math.round(n*100);
function verifySocial(html,route){
 const image=meta(html,'og:image');
 assert.equal(meta(html,'og:url'),root+route,route+' canonical URL');
 assert.equal(meta(html,'og:image:type'),'image/jpeg');
 assert.equal(meta(html,'og:image:width'),'1200');
 assert.equal(meta(html,'og:image:height'),'630');
 assert(image?.startsWith(root)&&image.endsWith('.jpg'),route+' social JPEG');
 // Week 12 predates the explicit Twitter image tag; its OG JPEG remains valid.
 if(route!=='tuesday-hangover/2026-week-12.html')assert.equal(meta(html,'twitter:image'),image);
 assert.equal(meta(html,'twitter:card'),'summary_large_image');
 const local=image.slice(root.length);
 assert(local.startsWith(route.split('/')[0]+'/assets/'));
 assert(fs.statSync(local).size<500000,local+' image size');
 return local;
}
function verifyPostseason(html,route,year,week,kind){
 const sourceCommit=html.match(/github\.com\/Darstill7\/fellas-hall-of-fame\/blob\/([a-f0-9]{40})\/data\/unified_record_book_2016_2026\.json/)?.[1];
 const evidenceCommit=html.match(/github\.com\/Darstill7\/fellas-hall-of-fame\/blob\/([a-f0-9]{40})\/data-integrity\/postseason-editorial\/2026-week\d+-(?:preview|final)\.json/)?.[1];
 const post=readPostseasonEdition({year,week,sourceCommit,evidenceCommit},kind);
 const rendered=postseasonSections(post.evidence,kind);
 assert(html.includes(rendered.championshipHtml),route+' verified championship rendering');
 assert(html.includes(rendered.consolationHtml),route+' verified cumulative consolation rendering');
 if(kind==='shitter'&&week===15){assert(!html.includes('Lowest cumulative total so far:'),route+' premature consolation leaderboard');assert(!html.includes('<th>Cumulative PF</th>'),route+' premature cumulative standings table');}
 const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 for(const m of html.matchAll(/href="#([^"]+)"/g))assert(ids.has(m[1]),route+' broken section link');
 if(kind==='hangover'){
  assert(html.includes('Final regular-season standings')&&html.includes('Roast the Commissioner')&&html.includes('03 / BROKEN RECORDS'));
  const table=html.match(/<tbody id="table">([\s\S]*?)<\/tbody>/)?.[1];assert(table);
  const rows=[...table.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map(m=>m.slice(1));
  assert.equal(rows.length,10);
  for(let i=0;i<10;i++){const r=post.rows[i];assert.equal(rows[i][0],r.name);assert.equal(rows[i][1],r.w+'–'+(14-r.w-r.t)+(r.t?'–'+r.t:''));assert.equal(rows[i][3],(r.pf/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}))}
  assert.equal((html.match(/class="roast-label"/g)||[]).length,post.evidence.titleGames.length);
 }
 console.log('PASS postseason '+kind+' Week '+week+' — immutable evidence, bracket and consolation parity');
}
const images=[];
for(const name of files('tuesday-hangover',/^\d{4}-week-\d+\.html$/)){
 const [,yearRaw,weekRaw]=name.match(/^(\d{4})-week-(\d+)\.html$/);
 const year=Number(yearRaw),week=Number(weekRaw);
 // The inaugural issue has a separate historical format and dedicated verifier.
 if(year===2026&&week===11)continue;
 const route='tuesday-hangover/'+name,html=read(route);
 if(week>14){verifyPostseason(html,route,year,week,'hangover');images.push(verifySocial(html,route));assert(read('tuesday-hangover/index.html').includes('href="'+name+'"'));continue}
 const pin=html.match(/github\.com\/Darstill7\/fellas-hall-of-fame\/blob\/([a-f0-9]{40})\/data\/unified_record_book_2016_2026\.json/)?.[1];
 assert(pin,route+' immutable source ledger required');
 const ledger=JSON.parse(execFileSync('git',['show',pin+':data/unified_record_book_2016_2026.json'],{encoding:'utf8',maxBuffer:20*1024*1024}));
 const games=ledger.games.filter(g=>g.year===year&&g.stage==='regular'&&g.week<=week);
 assert.equal(games.length,5*week,route+' completed regular weeks');
 const weekly=games.filter(g=>g.week===week),seen=new Set();
 const cards=[...html.matchAll(/<section class="game" data-winner="([^"]+)" data-loser="([^"]+)">([\s\S]*?)<\/section>/g)];
 assert.equal(cards.length,5);
 for(const [,winner,loser,body] of cards){
  const g=weekly.find(g=>['HOME','AWAY'].includes(g.winner)&&(g.winner==='HOME'?g.home:g.away)===winner&&(g.winner==='HOME'?g.away:g.home)===loser);
  assert(g&&!seen.has(g),route+' unique final matchup');seen.add(g);
  const w=cents(g.winner==='HOME'?g.homeScore:g.awayScore),l=cents(g.winner==='HOME'?g.awayScore:g.homeScore);
  assert(w>l&&body.includes('data-win>'+fmt(w)+'</b>')&&body.includes('data-loss>'+fmt(l)+'</b>')&&body.includes('data-margin>+'+fmt(w-l)+' WIN</span>')&&body.includes('THE ROAST'));
 }
 const names=[...new Set(games.flatMap(g=>[g.home,g.away]))];assert.equal(names.length,10);
 const rows=names.map(n=>{
  const m=games.filter(g=>g.home===n||g.away===n).sort((a,b)=>a.week-b.week);
  assert.deepEqual(m.map(g=>g.week),Array.from({length:week},(_,i)=>i+1));
  const results=m.map(g=>{assert(['HOME','AWAY'].includes(g.winner));return g.home===n?g.winner==='HOME':g.winner==='AWAY'});
  let streak=0;for(let i=week-1;i>=0&&results[i]===results.at(-1);i--)streak++;
  return {name:n,w:results.filter(Boolean).length,pf:m.reduce((s,g)=>s+cents(g.home===n?g.homeScore:g.awayScore),0),streak:(results.at(-1)?'W':'L')+streak};
 }).sort((a,b)=>b.w-a.w||b.pf-a.pf);
 const table=html.match(/<tbody id="table">([\s\S]*?)<\/tbody>/)?.[1];assert(table);
 assert.deepEqual([...table.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map(m=>m.slice(1)),rows.map(r=>[r.name,r.w+'–'+(week-r.w),r.streak,(r.pf/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})]));
 assert(html.includes('03 / BROKEN RECORDS')&&html.includes('Roast the Commissioner'));
 const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 for(const m of html.matchAll(/href="#([^"]+)"/g))assert(ids.has(m[1]),route+' broken section link');
 images.push(verifySocial(html,route));
 assert(read('tuesday-hangover/index.html').includes('href="'+name+'"'),route+' archive link');
 console.log('PASS recap '+year+' Week '+week+' — five final games and ten standings rows');
}
const issues=files('weekly-shitter',/^issue-\d+\.html$/);
for(const name of issues){
 const issue=Number(name.match(/\d+/)[0]);
 // Preserve legacy issues; enforce the current publishing contract from issue 04.
 if(issue<4)continue;
 const route='weekly-shitter/'+name,html=read(route);
 if(issue>=6)verifyPostseason(html,route,2026,issue+9,'shitter');
 images.push(verifySocial(html,route));
 assert(read('weekly-shitter/index.html').includes('href="'+name+'"'),route+' archive link');
 for(const id of ['games','deadline','roast','records','playoffs','seating','lines','closing'])assert(html.includes('id="'+id+'"'),route+' missing '+id);
 console.log('PASS preview '+name+' — editorial sections, archive and share metadata');
}
if(process.argv.includes('--images'))console.log('EDITORIAL_IMAGES='+JSON.stringify(images));
