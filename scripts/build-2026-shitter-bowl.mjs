// Generate the public table from the latest reviewed postseason evidence only.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validatePostseasonEvidence} from './postseason-editorial-evidence.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

const read = p => JSON.parse(readFileSync(p,'utf8'));
const dir = 'data-integrity/postseason-editorial/';
const standings = read('data-integrity/season-close/2026-week14.json').teams;
const ranked = [...standings].sort((a,b)=>a.rank-b.rank).map(t=>rosterNames.get(t.roster));
const files = readdirSync(dir).filter(f=>/^2026-week1[567]-(preview|final)\.json$/.test(f))
 .sort((a,b)=>a.slice(9,11).localeCompare(b.slice(9,11)) || b.localeCompare(a));
assert(files.length,'Missing postseason evidence');
const rounds=new Map();
const pairs=games=>games.map(g=>[g.home,g.away].sort().join('|')).sort();
const scored=games=>games.flatMap(g=>[[g.home,g.homeScore],[g.away,g.awayScore]])
 .sort(([a],[b])=>a.localeCompare(b));
let prior=[], board;
for(const file of files){
 const d=read(dir+file);
 const result=validatePostseasonEvidence(d);
 assert.equal(file,'2026-week'+d.week+'-'+d.status+'.json');
 assert.deepEqual([...d.seeds].sort((a,b)=>a.seed-b.seed).map(t=>t.manager),ranked.slice(0,6));
 assert.equal(d.week,15+prior.length,'Missing prior final');
 const preview=rounds.get(d.week);
 if(preview)assert.deepEqual(pairs(d.titleGames),pairs(preview.games),'Pairings changed since preview');
 for(const past of d.priorRounds){
  const saved=rounds.get(past.week);
  assert.equal(saved?.status,'final','Unverified prior round');
  assert.deepEqual(pairs(past.games),pairs(saved.games),'Prior pairings changed');
  assert.deepEqual(scored(past.games),scored(saved.games),'Prior title score changed');
 }
 const games=d.titleGames.map(({home,away,homeScore,awayScore,winner})=>({
  home,away,homeScore:homeScore??null,awayScore:awayScore??null,winner:winner??null
 }));
 rounds.set(d.week,{week:d.week,status:d.status,games});
 for(const row of d.shitterBowl){
  prior.forEach((round,i)=>assert.equal(row.weeks[i].points,round[row.manager],'Prior score changed'));
 }
 if(d.status==='final')prior.push(Object.fromEntries(d.shitterBowl.map(t=>[t.manager,t.weeks.at(-1).points])));
 const rows=ranked.slice(6).map(manager=>{
  const scores=prior.map(r=>r[manager]);
  const total=scores.reduce((sum,n)=>sum+Math.round(n*100),0);
  return {manager,scores,total:prior.length?total/100:null};
 });
 if(prior.length)rows.sort((a,b)=>a.total-b.total||a.manager.localeCompare(b.manager));
 board={year:2026,rounds:[...rounds.values()],throughWeek:prior.length?14+prior.length:null,rows,
   lowest:prior.length?result.lowestCumulative:[]};
}
const out='data/fellas-central-shitter-bowl-2026.json';
const bytes=JSON.stringify(board,null,2)+'\n';
if(process.argv.includes('--check'))assert.equal(readFileSync(out,'utf8'),bytes,'Stale Shitter Bowl projection');
else writeFileSync(out,bytes);
console.log('Shitter Bowl verified:',prior.length,'completed weeks');
