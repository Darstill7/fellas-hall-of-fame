import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadLeagueData} from '../assets/league-data.mjs';
import {buildInsights,metrics} from '../assets/gm-insights.mjs';

const fetchBefore=globalThis.fetch;
globalThis.fetch=async url=>{
 assert.equal(url.protocol,'file:');
 return new Response(await readFile(url));
};
const inputs=await Promise.all(['gmGradesPreview','seasonGuide','seasonEndings','gmEvidenceV1','tradeGrades'].map(loadLeagueData));
globalThis.fetch=fetchBefore;
const result=buildInsights(...inputs);
const [past,current]=result.seasons.slice(-2);
for(const season of result.seasons){
 assert.equal(season.awards.length,season.year<2025?7:8);
 for(const r of season.reports){
  assert.equal(r.history.length,result.seasons.filter(s=>s.year<=r.year&&s.reports.some(x=>x.manager===r.manager)).length);
  assert.equal(r.moves.filter(x=>x.source==='trade').length,r.trades);
  assert.equal(r.moves.filter(x=>x.source==='keeper').length,r.year<2025?0:2);
  assert.equal(r.moves.filter(x=>x.source==='draft').length,r.year<2025?15:13);
  assert.ok(r.moves.every((x,i,a)=>Number.isFinite(x.impact)&&(!i||a[i-1].impact>=x.impact)));
  for(const k of Object.keys(metrics)){
   if(!r[k]){assert.equal(r.context[k],undefined);continue}
   const c=r.context[k];
   assert.ok(c.rank>0&&c.rank<=c.count&&c.percentile>0&&c.percentile<=100);
   if(r.year===2020||r.year===2025&&k==='keeper') assert.equal(c.change,null);
  }
 }
}
assert.equal(result.records.length,8);
assert.equal(past.reports.find(x=>x.manager==='Scott').finish,1);
assert.equal(past.reports.find(x=>x.manager==='Scott').trade,null);
const stilly=current.reports.find(x=>x.manager==='Stilly');
assert.deepEqual([stilly.regular,stilly.record,stilly.finish,stilly.context.overall.change],[6,'7–7',null,5.71]);
assert.equal(result.records.find(x=>x.title==='Most improved GM').winners[0].manager,'Stover');
assert.ok(result.records.find(x=>x.title==='Longest A streak').winners.some(x=>x.manager==='Mitch'));
const copy=structuredClone(inputs);
const reports=copy[0].seasons[0].reports;
reports[1].overall=reports[0].overall;
assert.equal(buildInsights(...copy).seasons[0].awards[0].winners.length,2);
console.log('GM insights passed: ranks, awards, records, ties, results and receipts');

const {careerBoard,careerSorts}=await import('../assets/gm-careers.mjs');
const career=careerBoard(result.seasons);
assert.equal(career.length,12);
assert.equal(career.reduce((n,r)=>n+r.counts.overall,0),70);
for(const row of career){
 const history=result.seasons.flatMap(s=>s.reports.filter(r=>r.manager===row.manager));
 assert.equal(row.values.overall,history.at(-1).average);
 assert.deepEqual(row.peaks,history.filter(r=>r.overall.score===row.values.best).map(r=>r.year));
 for(const key of Object.keys(metrics)){
  const grades=history.flatMap(r=>r[key]?[r[key].score]:[]);
  assert.equal(row.counts[key],grades.length);
  assert.equal(row.values[key],grades.length?Math.round(grades.reduce((a,x)=>a+Math.round(x*100),0)/grades.length)/100:null);
 }
}
const sample=(year,a,b)=>({year,reports:[{manager:'A',overall:{score:a}},...(b==null?[]:[{manager:'B',overall:{score:b}}])]});
const fixture=[sample(2024,70,80),sample(2022,90)];
assert.deepEqual(careerBoard(fixture).map(r=>r.rank),[1,1]);
assert.deepEqual(careerBoard(fixture,'spread').map(r=>r.score),[10,null]);
assert.deepEqual(careerBoard(fixture,'change').map(r=>r.score),[null,null]);
assert.throws(()=>careerBoard([...fixture,fixture[0]]),/Invalid annual/);
for(const sort of Object.keys(careerSorts)){
 const rows=careerBoard(result.seasons,sort);
 assert.deepEqual(rows,careerBoard([...result.seasons].reverse(),sort));
 for(const r of rows)assert.equal(r.rank,r.score==null?null:1+rows.filter(x=>x.score!=null&&(sort==='spread'?x.score<r.score:x.score>r.score)).length);
}
console.log('Career rankings verified for 12 managers and 70 reports');
