import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadLeagueData} from '../assets/league-data.mjs';
import {buildGMGrades} from '../assets/gm-grades-v1.mjs';

// Exercise the actual central loader, with local repository bytes only.
const original=globalThis.fetch;
globalThis.fetch=async url=>{
 assert.equal(url.protocol,'file:');
 return new Response(await readFile(url));
};
const result=await loadLeagueData('gmGradesPreview');
assert.equal(result.status,'preview');
assert.equal(await loadLeagueData('gmGradesPreview'),result);
const sources={};
for(const key of ['draftReceipts','acquisitionReceipts','trades','playerStarts','gmEvidenceV1']){
 sources[key]=await loadLeagueData(key);
}
globalThis.fetch=original;

const expected={"2026": {"Mitch": ["A+", "A+", "B", "D", "B+", 88.11, 97.06],
 "Stew": ["B−", "B+", "B−", "A+", "B+", 86.74, 82.4],
 "Tony": ["B", "A+", "C+", "D+", "B", 83.0, 83.74],
 "Birch": ["A", "C+", "C+", "D", "B−", 82.45, 96.27],
 "JMid": ["A−", "D", "B+", "C", "B−", 82.03, 92.23],
 "Stover": ["A−", "C", "C", "C+", "B−", 81.53, 89.99],
 "Stilly": ["B−", "B", "B−", "B−", "B−", 81.36, 80.96],
 "Thommy": ["D", "C+", "B", "A", "C", 76.45, 63.8],
 "Scott": ["C", "C", "B", "C−", "C", 76.09, 75.46],
 "Kuhl": ["F", "C", "D+", "B+", "D+", 69.5, 57.84]}, "2025": {"Mitch": ["B+", "A−", "—", "A", "A−", 90.54, 87.78],
 "Scott": ["B", "B+", "—", "C+", "B", 83.82, 84.49],
 "Stew": ["B−", "C+", "B", "B−", "B−", 80.9, 80.71],
 "Tony": ["B−", "C+", "—", "B", "B−", 80.68, 79.64],
 "Thommy": ["C−", "B+", "B+", "B", "B−", 80.56, 71.67],
 "Stover": ["B−", "C", "C+", "C", "C+", 77.62, 79.74],
 "JMid": ["D+", "C+", "C", "A", "C+", 76.75, 68.66],
 "Stilly": ["C−", "B", "C", "C+", "C", 75.91, 70.18],
 "Birch": ["B", "D", "C", "C−", "C", 74.88, 83.65],
 "Kuhl": ["C−", "D+", "B", "C+", "C", 74.65, 71.63]}};
assert.deepEqual(result.seasons.map(s=>s.year),[2020,2021,2022,2023,2024,2025,2026]);
for(const season of result.seasons.slice(-2)){
 const {year,reports,coverage,receipts}=season;
 assert.equal(reports.length,10);
 assert.equal(coverage.unpriced.length,year===2025?2:4);
 assert.equal(coverage.starts,year===2025?1260:1258);
 assert.equal(coverage.pickups,year===2025?209:245);
 assert.equal(coverage.trades,year===2025?8:13);
 for(const r of reports){
  assert.deepEqual([r.draft.letter,r.keeper.letter,r.trade?.letter??'—',r.pickup.letter,
   r.overall.letter,r.overall.score,r.draft.score],expected[year][r.manager],year+' '+r.manager);
 }
 for(const p of receipts){
  if(p.source==='draft'&&p.round>=13&&!p.sale&&!p.starts.length) assert.equal(p.value,0);
  if(p.source==='pickup'&&!p.bid&&!p.starts.length) assert.equal(p.value,0);
  if(p.relief) assert.ok(p.value<0&&Math.abs(p.relief+p.value/9)<1e-8);
  for(const s of p.starts) assert.ok(s.week>=p.begin&&s.week<=p.end);
 }
}
const [past,current]=result.seasons.slice(-2);
assert.equal(past.receipts.filter(e=>e.relief).length,2);
assert.equal(current.receipts.filter(e=>e.relief).length,1);
const stafford=current.receipts.find(e=>e.source==='keeper'&&e.id==='421');
assert.deepEqual([stafford.pick,stafford.adjustedAdp,stafford.slotFee],[81,101,5]);
const adams=s=>s.receipts.find(e=>e.source==='draft'&&e.id==='2133');
assert.equal(adams(current).starts.length,4);
assert.equal(adams(current).value.toFixed(2),'29.09');
const altered=structuredClone(sources);
const later=altered.playerStarts.starts['2133'].find(([year,w])=>year===2026&&w>4);
later[4]+=10000;
const next=buildGMGrades(altered).seasons[1];
assert.deepEqual(adams(current),adams(next));
assert.notDeepEqual(current.tradeSides,next.tradeSides);

function reject(change){
 const modified=structuredClone(sources);
 change(modified);
 assert.throws(()=>buildGMGrades(modified),/GM preview/);
}
reject(s=>s.playerStarts.starts['2133'].push(later));
reject(s=>s.draftReceipts.rows=s.draftReceipts.rows.filter(p=>p.year!==2026||p.overall!==1));
reject(s=>s.gmEvidenceV1.seasons[2026].keeperGames['421'].pop());
reject(s=>s.gmEvidenceV1.seasons[2026].trades={});
reject(s=>s.acquisitionReceipts.rows=s.acquisitionReceipts.rows.filter(a=>a.year!==2025));
console.log('GM preview passed: 20 report cards, ownership, fees, relief, coverage and invalid input checks');
