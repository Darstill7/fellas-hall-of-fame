// Research only. No production writes, no official grades.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
export const cutoff = year => {
  if (![2020,2021,2022,2023,2024,2025,2026].includes(year)) throw Error('unsupported season');
  return year <= 2021 ? 13 : 14;
};
export function auditSide({year, roster, assets, weeks, coverageThrough, preseason=false, transactionWeek, boundariesVerified=false, ownershipVerified=false}) {
  const issues=[];
  if (!boundariesVerified) issues.push('transaction boundary unverified');
  if (!ownershipVerified) issues.push('ownership unverified');
  if (!Number.isInteger(coverageThrough) || coverageThrough<cutoff(year)) issues.push('regular season incomplete');
  if (!Number.isInteger(transactionWeek) || transactionWeek<0 || transactionWeek>cutoff(year)) issues.push('invalid transaction week');
  if (!Array.isArray(assets)||!assets.length||assets.some(a=>typeof a.id!=='string'||!a.id)) issues.push('missing immutable player IDs');
  const rows=[], deferred=[];
  const seen=new Set();
  for(const w of weeks) {
    if(w.week>cutoff(year)||(!preseason&&w.week<transactionWeek)) continue;
    for(const t of w.teams.filter(t=>String(t.roster)===String(roster))) {
      for(const p of t.players) {
        const a=assets?.find(a=>a.id===String(p[0]));
        if(!a) continue;
        const key=w.week+':'+a.id;
        if(seen.has(key)) throw Error('duplicate starter '+key);
        seen.add(key);
        if(!Number.isFinite(p[3])) {issues.push('missing points '+key);continue;}
        const row={week:w.week,id:a.id,position:p[2],points:p[3]};
        if(!preseason&&w.week===transactionWeek) {
          if(a.sameWeekEligible!==true) {deferred.push(row);continue;}
        }
        if(Number.isInteger(a.endWeek)&&w.week>=a.endWeek) {issues.push('ownership exit boundary '+key);continue;}
        rows.push(row);
      }
    }
  }
  if(deferred.length) issues.push('transaction-week starters deferred');
  return {rows,deferred,points:Math.round(rows.reduce((s,r)=>s+r.points,0)*100)/100,issues,grade:null};
}
export function baseline(weeks,year) {
  // Observable proxy: lower quartile of actual starters by position and week.
  // Not waiver replacement, not FLEX-adjusted; never silently impute missing groups.
  const out={};
  for(const w of weeks.filter(w=>w.week<=cutoff(year))) {
    const groups={};
    for(const t of w.teams) for(const p of t.players) {
      if(Number.isFinite(p[3])) (groups[p[2]]??=[]).push(p[3]);
    }
    out[w.week]={};
    for(const [pos,points] of Object.entries(groups)) {
      points.sort((a,b)=>a-b);
      if(points.length>=8) out[w.week][pos]={n:points.length,points:points[Math.floor((points.length-1)*.25)]};
    }
  }
  return out;
}
export function utility(rows,b) {
  let total=0;const missing=[];
  for(const r of rows) {
    const ref=b[r.week]?.[r.position];
    if(!ref) missing.push(r.week+':'+r.position);
    else total+=r.points-ref.points;
  }
  return {starterQuartileUtility:missing.length?null:Math.round(total*100)/100,missing,grade:null};
}
export function selfTest() {
  const weeks=[{week:1,teams:[{roster:1,players:[['a','A','RB',9]]}]},{week:13,teams:[{roster:1,players:[['a','A','RB',10]]}]},{week:14,teams:[{roster:1,players:[['a','A','RB',99]]}]}];
  const args={year:2021,roster:1,assets:[{id:'a'}],weeks,coverageThrough:14,transactionWeek:1};
  const r=auditSide(args);
  assert.equal(r.points,10);assert.equal(r.deferred.length,1);assert.equal(r.grade,null);
  assert.equal(auditSide({...args,preseason:true}).points,19);
  assert.equal(auditSide({...args,year:2024,assets:[{id:'a',sameWeekEligible:true}]}).points,118);
  assert.equal(utility(r.rows,{}).starterQuartileUtility,null);
  assert.equal(utility(r.rows,{13:{RB:{points:4}}}).starterQuartileUtility,6);
  assert.deepEqual(baseline(weeks,2021),{1:{},13:{}});
  assert.throws(()=>cutoff(2019));
  return '8 assertions passed';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 console.log(selfTest());
 if(process.argv.includes('--report')) {
   const archive=JSON.parse(fs.readFileSync('data/player_starts_2021.json','utf8'));
   const b=baseline(archive.weeks,2021);
   console.log(JSON.stringify({status:'RESEARCH_PROXY_ONLY',year:2021,cutoff:13,baseline:b,officialGrades:0},null,2));
 }
}
