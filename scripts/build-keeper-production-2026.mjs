// Projection of verified regular-season Fellas lineup production, not NFL season totals.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const weekRows=[...read('data/player_starts_2026.json').weeks,...read('data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json').weeks];
const matchups=read('data/fellas-central-matchups-v1.json').games.filter(r=>r.year===2026&&r.stage==='regular');
assert.equal(matchups.length,70);
assert.equal(weekRows.length,14);
const points=n=>{assert(Number.isFinite(n));const c=Math.round(n*100);assert(Math.abs(n*100-c)<.00001);return c};
const rows=new Map(),draft=read('data/fellas-central-draft-receipts-v1.json').rows.filter(r=>r.year===2026&&r.provider==='sleeper');
assert.equal(draft.length,150);
const positions=['QB','RB','WR','TE','DEF'];
for(const p of draft){
 const id=String(p.playerId);
 assert(!rows.has(id)&&positions.includes(p.receipt.position)&&Number.isInteger(p.round)&&p.round>=1&&p.round<=15&&typeof p.keeper==='boolean');
 rows.set(id,{playerId:id,player:p.receipt.player,position:p.receipt.position,draftRound:p.round,wasKeeper:p.keeper,starts:0,points:0});
}
let totalStarts=0,totalPoints=0;
for(const [i,w] of weekRows.entries()){
 assert.equal(w.week,i+1);
 assert.equal(w.teams.length,10);assert.equal(new Set(w.teams.map(r=>r.roster)).size,10);
 const games=matchups.filter(g=>g.week===w.week);
 assert.equal(games.length,5);
 const observed=new Set();
 for(const t of w.teams){
  const name=rosterNames.get(t.roster);assert(name);
  const matches=games.filter(g=>g.home===name||g.away===name);assert.equal(matches.length,1);
  const expected=points(matches[0].home===name?matches[0].homeScore:matches[0].awayScore);
  // In Week 12 Thommy had two empty slots. Only actual player receipts count.
  assert(t.players.length===9||(w.week===12&&name==='Thommy'&&t.players.length===7));
  let subtotal=0;
  for(const [id,player,position,score] of t.players){
   assert(typeof id==='string'&&id!=='0'&&player&&positions.includes(position)&&!observed.has(id));
   observed.add(id);const c=points(score);subtotal+=c;
   if(!rows.has(id))rows.set(id,{playerId:id,player,position,draftRound:null,wasKeeper:null,starts:0,points:0});
   const r=rows.get(id);assert.equal(r.position,position,'Position mismatch '+id);
   r.starts++;r.points+=c;totalStarts++;totalPoints+=c;
  }
  assert.equal(subtotal,expected,'Starter score mismatch: Week '+w.week+' '+name);
 }
}
assert.equal(totalStarts,1258);
const output={schema:'fellas-keeper-production-v1',year:2026,throughWeek:14,teamGames:140,starterReceipts:totalStarts,starterPoints:totalPoints/100,scope:'Recorded Fellas regular-season starters across all managers. Zero starts means no recorded lineup production, not zero NFL fantasy points.',rows:[...rows.values()].sort((a,b)=>a.playerId.localeCompare(b.playerId)).map(r=>({...r,points:r.points/100}))};
const path='data/fellas-central-keeper-production-2026.json',bytes=JSON.stringify(output,null,2)+'\n';
if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8'),bytes);
else writeFileSync(path,bytes);
console.log('Verified',totalStarts,'starter receipts across 140 team-games,',rows.size,'drafted or started players,',totalPoints/100,'points');
