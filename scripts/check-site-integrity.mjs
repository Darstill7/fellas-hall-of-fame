import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {fellasLeague} from '../assets/league-config.mjs';

const read=path=>readFileSync(path,'utf8');
const json=path=>JSON.parse(read('data/'+path+'.json'));
const {games}=json('fellas-central-matchups-v1');
const regular=games.filter(g=>g.stage==='regular');
const guide=json('fellas-central-season-guide-v1');
const names=new Map();
const cents=x=>Math.round(100*x);
let count=0;
for(const [year,s] of Object.entries(guide)){
 const season=regular.filter(g=>g.year===Number(year));
 for(const m of s.standings){
  const key=year+'/'+m.name;
  assert(!names.has(key),key);
  names.set(key,true);
  const rows=season.filter(g=>[g.home,g.away].includes(m.name));
  const scores=rows.map(g=>g.home===m.name?[g.homeScore,g.awayScore]:[g.awayScore,g.homeScore]);
  assert.deepEqual([rows.length,...[1,-1,0].map(sign=>scores.filter(([a,b])=>Math.sign(a-b)===sign).length),
   ...[0,1].map(i=>scores.reduce((sum,p)=>sum+cents(p[i]),0))],
   [m.games,m.w,m.l,m.t,cents(m.pf),cents(m.pa)],key);
  count+=rows.length;
 }
}
assert.equal(count,2*regular.length);
assert.equal(guide[fellasLeague.season].standings.length,fellasLeague.managers.length);
const origin='https://league.invalid/';
const pages=new Set(['index.html']),targets=new Set();
function check(path){
 const html=read(path);
 for(const [,raw] of html.matchAll(/(?:src|href)="([^"#?']+)/g)){
  if(raw.includes('${'))continue;
  const url=new URL(raw,origin+path);
  if(url.origin!=='https://league.invalid')continue;
  const target=decodeURIComponent(url.pathname.slice(1))+(url.pathname.endsWith('/')?'index.html':'');
  assert(statSync(target,{throwIfNoEntry:false})?.isFile(),path+' links to missing '+target);
  targets.add(target);
  if(path==='index.html'&&target.endsWith('.html'))pages.add(target);
 }
}
for(const page of pages)check(page);
assert.doesNotMatch(read('analytics/manager-madden-cards.html'),/Current through Week \d+/i);
assert.doesNotMatch(read('analytics/records.html'),/Regular-season data runs through \d+ Week \d+/i);
assert.doesNotMatch(read('home-classic.html'),/Week \d+ remains in progress/i);
console.log({pages:pages.size,targets:targets.size,managerSeasons:names.size,regularGames:regular.length});
