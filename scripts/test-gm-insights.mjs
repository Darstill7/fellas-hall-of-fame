import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadLeagueData} from '../assets/league-data.mjs';
import {buildInsights,metrics} from '../assets/gm-insights.mjs';

const fetchBefore=globalThis.fetch;
globalThis.fetch=async url=>{
 assert.equal(url.protocol,'file:');
 return new Response(await readFile(url));
};
const inputs=await Promise.all(['gmGradesPreview','seasonGuide','seasonEndings','gmEvidenceV1'].map(loadLeagueData));
globalThis.fetch=fetchBefore;
const result=buildInsights(...inputs);
const [past,current]=result.seasons.slice(-2);
for(const season of result.seasons){
 assert.equal(season.awards.length,season.year<2025?6:8);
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
assert.deepEqual([stilly.regular,stilly.record,stilly.finish,stilly.context.overall.change],[6,'7–7',null,5.45]);
assert.equal(result.records.find(x=>x.title==='Most improved GM').winners[0].manager,'Stover');
assert.ok(result.records.find(x=>x.title==='Longest A streak').winners.some(x=>x.manager==='Mitch'));
const copy=structuredClone(inputs);
const reports=copy[0].seasons[0].reports;
reports[1].overall=reports[0].overall;
assert.equal(buildInsights(...copy).seasons[0].awards[0].winners.length,2);
console.log('GM insights passed: ranks, awards, records, ties, results and receipts');
