import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadLeagueData} from '../assets/league-data.mjs';
import {eventsFor} from '../assets/player-detail.mjs';
import {tradeMatrixIndex} from '../assets/gm-trade-matrix.mjs';
import {compareSeason,buildMedianStandings} from '../assets/season-comparison.mjs';
globalThis.fetch=async url=>{assert.equal(url.protocol,'file:');return new Response(await readFile(url))};
const [guide,ledger,drafts,matrix,gm]=await Promise.all(['seasonGuide','matchups','playerDraftHistory','tradeReview','gmGradesPreview'].map(loadLeagueData));
for(const s of Object.values(guide)){
 const {rows,thresholds}=compareSeason(s,ledger.games);
 assert.equal(thresholds.length,s.standings[0].games);
 for(const r of rows)assert.equal(r.combinedW+r.combinedL+r.combinedT,2*r.games);
 assert.equal(rows.reduce((sum,r)=>sum+r.medianW-r.medianL,0),0);
}
const sample=ledger.games.filter(g=>g.year===2026&&g.stage==='regular');
assert.throws(()=>compareSeason(guide[2026],sample.slice(1)));
assert.throws(()=>compareSeason(guide[2026],[...sample,sample[0]]));
const tied=buildMedianStandings(['a','b'].map(name=>({name,w:0,l:0,t:1,pf:1})),new Map(['a','b'].map(n=>[n,[{week:1,pf:1}]])),1);
assert(tied.rows.every(r=>r.medianT===1));
const index=tradeMatrixIndex(matrix);
for(const r of matrix.rows)assert.equal(index.lookup(r.year,r.id,r.manager).side,r);
const seen=new Set();
for(const p of drafts.rows){
 const key=p.year+'/'+p.playerId;
 assert(!seen.has(key),key);seen.add(key);
 const events=eventsFor(String(p.playerId),drafts,{rows:[]},[]);
 assert(events.some(e=>e.year===p.year&&e.owner===p.manager&&e.kind===(p.keeper?'Kept':'Drafted')),key);
 const season=gm.seasons.find(s=>s.year===p.year);
 assert(season?.receipts.some(r=>r.manager===p.manager&&String(r.id)===String(p.playerId)&&r.tx==='draft'),key);
}
console.log(Object.keys(guide).length,'seasons,',seen.size,'picks and',matrix.rows.length,'trade sides reconciled');
// Expand the computed dataset names used by the draft page and scoreboard.
if(process.argv.includes('--inventory')){
 const pages=JSON.parse(await readFile('hub-inventory.json','utf8'));
 const seasons=gm.seasons.map(s=>s.year);
 const keys=new Set(pages.flatMap(p=>p.keys).flatMap(key=>{
  if(key==='draftScores')return seasons.map(year=>key+year);
  if(key==='shitterBowl')return key+Math.max(...seasons);
  return key;
 }));
 for(const key of keys)assert(await loadLeagueData(key)!=null,'Missing hub data for '+key);
 console.log('Loaded',keys.size,'hub datasets');
}
