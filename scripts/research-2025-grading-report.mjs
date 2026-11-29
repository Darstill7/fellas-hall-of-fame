import fs from 'node:fs';
import assert from 'node:assert/strict';
import {baseline,utility} from './research-trade-grading-v2.mjs';
export const weights={production:60,lineup:30,keeper:5,other:5};
// Candidate weights recovered from prior project discussion; component calibration not certified.
export function weightedGrade(components, blockers=[]) {
 const missing=Object.keys(weights).filter(k=>!Number.isFinite(components[k])||components[k]<0||components[k]>100);
 const known=Object.keys(weights).filter(k=>!missing.includes(k));
 const earned=known.reduce((s,k)=>s+weights[k]*components[k]/100,0);
 const unknownWeight=missing.reduce((s,k)=>s+weights[k],0);
 const round=x=>Math.round(x*100)/100;
 return {score:missing.length||blockers.length?null:round(earned),possibleRange:[round(earned),round(earned+unknownWeight)],missing,blockers,officialGrade:null};
}
const input=JSON.parse(fs.readFileSync('data-integrity/trade-grading-v2/2025-research-input.json','utf8'));
const archive=JSON.parse(fs.readFileSync('data/player_starts_2025.json','utf8'));
const b=baseline(archive.weeks,2025);
const pos=new Map();
for(const w of archive.weeks)for(const t of w.teams)for(const p of t.players) {
 const id=String(p[0]); if(pos.has(id)&&pos.get(id)!==p[2])throw Error('ambiguous position '+id);pos.set(id,p[2]);
}
const editorial={
 '1273856224776962053':{Stew:'C+',Kuhl:'A'},
 '1274473433362604032':{JMid:'D+',Stew:'A-'},
 '1276026193660899328':{Stilly:'B',Stew:'A'},
 '1276326233327570944':{Thommy:'B+',Stover:'D'},
 '1276373761972527104':{Stew:'B+',Birch:'D'},
 '1294424036499025920':{Stilly:'D',Stover:'B-'},
 '1294402688213057536':{Stilly:'A-',JMid:'B+',Thommy:'A-'},
 '1294724519813988352':{Stew:'B',Kuhl:'B+'}
};
const report=input.matched.map(t=>({id:t.id,sides:t.managers.map(manager=>{
 const rows=t.weeks.filter(w=>w.week<=14).flatMap(w=>w.sides.filter(s=>s.manager===manager).flatMap(s=>s.assets.map(a=>({week:w.week,id:String(a.id),position:pos.get(String(a.id)),points:a.points}))));
 const keys=rows.map(r=>r.week+':'+r.id);assert.equal(new Set(keys).size,keys.length);
 const u=utility(rows,b);
 const blockers=['production score calibration not validated','legal alternate lineup evidence incomplete','keeper cost and other asset valuation not calibrated'];
 if(t.id==='1294402688213057536'&&manager==='Thommy')blockers.push('9.30 postseason paired-point discrepancy');
 return {manager,regularPoints:Math.round(rows.reduce((s,r)=>s+r.points,0)*100)/100,starts:rows.length,starterQuartileSurplus:u.starterQuartileUtility,missingBaseline:u.missing,pairedPoints:t.totals.find(s=>s.manager===manager)?.points,editorialCandidate:editorial[t.id][manager],weighted:weightedGrade({},blockers)};
})}));
assert.equal(report.length,8);
assert.equal(report.flatMap(t=>t.sides).length,17);
assert.equal(report.flatMap(t=>t.sides).filter(s=>s.missingBaseline.length).length,0);
assert.equal(report.flatMap(t=>t.sides).filter(s=>s.weighted.officialGrade!==null).length,0);
assert.deepEqual(weightedGrade({production:80,lineup:90,keeper:100,other:100}).score,85);
assert.deepEqual(weightedGrade({production:80}).possibleRange,[48,88]);
assert.equal(weightedGrade({production:80}).score,null);
assert.equal(weightedGrade({production:80,lineup:90,keeper:100,other:100},['unverified']).score,null);
assert.equal(weightedGrade({production:101}).missing.length,4);
console.log(JSON.stringify({status:'RESEARCH_ONLY',weights,report,officialGrades:0},null,2));
