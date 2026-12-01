import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const pin='e2d46f67f2c2d98db65b6525891fa54305679f09';
const path='tuesday-hangover/2026-week-12.html';
const html=fs.readFileSync(path,'utf8');
const ledger=JSON.parse(execFileSync('git',['show',pin+':data/unified_record_book_2016_2026.json'],{encoding:'utf8',maxBuffer:20*1024*1024}));
const games=ledger.games.filter(g=>g.year===2026&&g.stage==='regular'&&g.week<=12);
const weekly=games.filter(g=>g.week===12);
assert.equal(games.length,60);assert.equal(weekly.length,5);
const cards=[...html.matchAll(/<section class="game" data-winner="([^"]+)" data-loser="([^"]+)">([\s\S]*?)<\/section>/g)];
assert.equal(cards.length,5);
const fmt=n=>(n/100).toFixed(2);const used=new Set();
for(const [,winner,loser,body] of cards){
 const g=weekly.find(g=>(g.winner==='HOME'?g.home:g.away)===winner&&(g.winner==='HOME'?g.away:g.home)===loser);
 assert(g&&!used.has(g));used.add(g);
 const w=Math.round(100*(g.winner==='HOME'?g.homeScore:g.awayScore)),l=Math.round(100*(g.winner==='HOME'?g.awayScore:g.homeScore));
 assert(w>l);assert(body.includes('data-win>'+fmt(w)+'</b>'));assert(body.includes('data-loss>'+fmt(l)+'</b>'));assert(body.includes('data-margin>+'+fmt(w-l)+' WIN</span>'));assert(body.includes('THE ROAST'));
}
const names=[...new Set(games.flatMap(g=>[g.home,g.away]))];assert.equal(names.length,10);
const rows=names.map(n=>{
 const m=games.filter(g=>g.home===n||g.away===n).sort((a,b)=>a.week-b.week);
 assert.deepEqual(m.map(g=>g.week),Array.from({length:12},(_,i)=>i+1));
 const results=m.map(g=>{assert(['HOME','AWAY'].includes(g.winner));return g.home===n?g.winner==='HOME':g.winner==='AWAY'});
 let streak=0;for(let i=11;i>=0&&results[i]===results[11];i--)streak++;
 return {name:n,w:results.filter(Boolean).length,pf:m.reduce((s,g)=>s+Math.round(100*(g.home===n?g.homeScore:g.awayScore)),0),streak:(results[11]?'W':'L')+streak};
}).sort((a,b)=>b.w-a.w||b.pf-a.pf);
const actual=[...html.matchAll(/<tbody id="table">([\s\S]*?)<\/tbody>/g)];assert.equal(actual.length,1);
assert.deepEqual([...actual[0][1].matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map(m=>m.slice(1)),rows.map(r=>[r.name,r.w+'–'+(12-r.w),r.streak,(r.pf/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})]));
assert(html.includes(pin));assert(html.includes('03 / BROKEN RECORDS'));assert(html.includes('Roast the Commissioner'));assert(!/roast the editor|the editor found/i.test(html));
const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));for(const m of html.matchAll(/href="#([^"]+)"/g))assert(ids.has(m[1]));
assert(html.includes('og:image:type" content="image/jpeg"'));assert(fs.existsSync('tuesday-hangover/assets/2026-week-12-social.jpg'));
assert(fs.readFileSync('tuesday-hangover/index.html','utf8').includes('2026-week-12.html'));
console.log('PASS: archived Week 12 scores, standings, source pin, navigation, Commissioner and broken records.');
