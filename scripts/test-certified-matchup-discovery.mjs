import assert from 'node:assert/strict';
import fs from 'node:fs';
import {filterCertifiedRecords,familyLabel} from '../assets/certified-matchup-discovery.mjs';
const data=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json','utf8'));
const rows=data.categories;
assert.equal(filterCertifiedRecords(rows).length,70);
for(const row of rows){
 assert(filterCertifiedRecords(rows,{query:row.title}).includes(row),row.id);
 assert(filterCertifiedRecords(rows,{family:familyLabel(row)}).includes(row),row.id);
 for(const manager of row.holders)assert(filterCertifiedRecords(rows,{manager}).includes(row),row.id);
}
for(const manager of data.ownership)assert.deepEqual(filterCertifiedRecords(rows,{manager:manager.manager}).map(r=>r.id).sort(),manager.categoryIds);
assert.equal(filterCertifiedRecords(rows,{query:'no such record zzz'}).length,0);
assert.equal(filterCertifiedRecords(rows,{family:'no such family'}).length,0);
assert.equal(filterCertifiedRecords(rows,{manager:'no such manager'}).length,0);
console.log('PASS: certified record discovery filters and central ownership parity');

for(const c of rows){
 assert(c.personalBests.length,c.id);
 assert.equal(new Set(c.personalBests.map(r=>r.manager)).size,c.personalBests.length,c.id);
 let prior,rank=0;
 for(const [i,r] of c.personalBests.entries()){
  assert(Number.isFinite(r.value),c.id);
  if(i)assert(c.direction==='low'?r.value>=prior:r.value<=prior,c.id+' order');
  if(!i||r.value!==prior)rank=i+1;
  assert.equal(r.rank,rank,c.id);
  assert.equal(r.gap,Math.round(Math.abs(c.value-r.value)*100)/100,c.id);
  prior=r.value;
 }
 assert.deepEqual(c.personalBests.filter(r=>r.rank===1).map(r=>r.manager).sort(),[...c.holders].sort(),c.id);
}
console.log('PASS: personal-best ranking order, ties, identity uniqueness and record gap parity');

import {buildCombinedOwnership} from '../assets/combined-record-ownership.mjs';
const archive=JSON.parse(fs.readFileSync('data/expanded_records_verified_v1.json','utf8'));
const combined=buildCombinedOwnership(archive,data,['No qualifying records']);
assert.equal(combined.categoryCount,114);
assert.equal(combined.rows.reduce((s,r)=>s+r.total,0),combined.categories.reduce((s,c)=>s+c.holders.length,0));
for(const r of combined.rows){
 assert.equal(r.total,r.archive+r.recovered);
 assert.equal(r.total,r.sole+r.shared);
 assert.equal(new Set(r.records.map(c=>c.id)).size,r.total);
 assert.equal(r.recovered,data.ownership.find(o=>o.manager===r.manager)?.count??0);
}
assert.equal(combined.rows.find(r=>r.manager==='No qualifying records').total,0);
assert.throws(()=>buildCombinedOwnership(archive,{...data,categories:data.categories.map((c,i)=>i?c:{...c,id:archive.categories[0].key})}),/Unreconciled/);
console.log('PASS: scoped combined ownership and duplicate rejection');

import {reviewLegendaryOwnership} from '../assets/combined-record-ownership.mjs';
const legendary=JSON.parse(fs.readFileSync('data/legendary_records_2016_2025_v1.json','utf8'));
const legendaryReview=reviewLegendaryOwnership(legendary,combined);
assert.equal(legendaryReview.length,19);
assert.equal(legendaryReview.filter(r=>r.disposition==='distinct').length,16);
assert.equal(legendaryReview.filter(r=>r.disposition.startsWith('alias:')).length,1);
assert.equal(legendaryReview.filter(r=>r.disposition.endsWith('-review')).length,2);
assert.equal(legendaryReview.find(r=>r.id==='highest-score-in-loss').canonicalId,'highest-score-loss');
for(const alias of data.excludedAliases)assert(legendaryReview.some(r=>r.id===alias.canonicalId&&r.disposition==='distinct'),alias.id);
console.log('PASS: Legendary semantic inventory and recovered alias targets');

import {reviewEstablishedOwnership} from '../assets/combined-record-ownership.mjs';
import {recordCategoryLabels} from '../assets/manager-record-ownership.mjs';
const establishedReview=reviewEstablishedOwnership(recordCategoryLabels,combined);
assert.equal(establishedReview.length,16);
assert.equal(establishedReview.filter(r=>r.disposition==='alias').length,7);
assert.equal(establishedReview.filter(r=>r.disposition==='distinct').length,3);
assert.equal(establishedReview.filter(r=>r.disposition.endsWith('-review')).length,6);
assert.throws(()=>reviewEstablishedOwnership([...recordCategoryLabels.slice(0,-1),'Unknown record'],combined),/Unreviewed/);
console.log('PASS: established ownership definition inventory');

import {reviewPostseasonOwnership} from '../assets/combined-record-ownership.mjs';
const postseason=JSON.parse(fs.readFileSync('data/postseason_records_verified_v1.json','utf8'));
const postseasonReview=reviewPostseasonOwnership(postseason,combined,establishedReview);
assert.equal(postseasonReview.length,11);
assert.equal(postseasonReview.filter(r=>r.disposition==='distinct').length,7);
assert.equal(postseasonReview.filter(r=>r.disposition==='alias').length,3);
assert.equal(postseasonReview.filter(r=>r.disposition==='ownership-review').length,1);
assert.equal(new Set(postseasonReview.map(r=>r.canonicalId)).size,11);
for(const r of postseasonReview){
 assert(r.holders.length&&Number.isFinite(r.value));
 assert(!r.holders.includes('Tom'));
 assert(r.qualification);
}
assert.throws(()=>reviewPostseasonOwnership({...postseason,records:{...postseason.records,unexpected:[]}},combined,establishedReview),/inventory mismatch/);
console.log('PASS: postseason ownership definition inventory and tied holder derivation');

import {resolveOwnershipReviews,reviewSpecialistOwnership} from '../assets/combined-record-ownership.mjs';
const resolved=resolveOwnershipReviews(legendaryReview,establishedReview,postseasonReview);
assert.equal(resolved.length,9);
assert.equal(resolved.filter(r=>r.action==='distinct').length,2);
assert.equal(resolved.filter(r=>r.action==='canonical-only').length,3);
assert.equal(resolved.filter(r=>r.action==='scope-only').length,3);
assert.equal(resolved.filter(r=>r.action==='achievement-only').length,1);
const specialist=reviewSpecialistOwnership(...['fellas-central-fortune-v1.json','championship_trade_awards_2020_2025_v1.json','playoff_trade_revenge_2020_2025_v1.json'].map(file=>JSON.parse(fs.readFileSync('data/'+file,'utf8'))));
assert.equal(specialist.length,4);
assert.equal(new Set(specialist.map(r=>r.id)).size,4);
assert(specialist.every(r=>r.holders.length&&Number.isFinite(r.value)&&r.scope));
console.log('PASS: nine ownership policy resolutions and four specialist categories');

import {reviewWeeklySpecialistOwnership} from '../assets/combined-record-ownership.mjs';
import {buildWeeklySpecialistCollections} from '../assets/weekly-specialist-records.mjs';
const ledger=JSON.parse(fs.readFileSync('data/fellas-central-matchups-v1.json','utf8'));
const weekly=buildWeeklySpecialistCollections(ledger);
const weeklyLabels=weekly.families.flatMap(f=>f.items.map(item=>item[0]));
assert.equal(weekly.eligibleWeeks,data.coverage.completeScoringWeeks);
assert(weekly.families.every(f=>f.items.every(item=>item[2].length&&item[2][0].rank===1)));
const weeklyReview=reviewWeeklySpecialistOwnership(weeklyLabels,combined);
assert.equal(weeklyReview.length,12);
assert.equal(weeklyReview.filter(r=>r.action==='distinct').length,8);
assert.equal(weeklyReview.filter(r=>r.action==='canonical-only').length,4);
assert.equal(new Set(weeklyReview.map(r=>r.canonicalId)).size,12);
console.log('PASS: complete-week specialist definition reconciliation');

import {buildUnifiedOwnershipPreview} from '../assets/combined-record-ownership.mjs';
const read=name=>JSON.parse(fs.readFileSync('data/'+name,'utf8'));
const unified=buildUnifiedOwnershipPreview({archive,certified:data,legendary,postseason,establishedLabels:recordCategoryLabels,weekly,fortune:read('fellas-central-fortune-v1.json'),trade:read('championship_trade_awards_2020_2025_v1.json'),revenge:read('playoff_trade_revenge_2020_2025_v1.json'),names:read('fellas-central-career-v1.json').managers.map(m=>m.manager),guide:read('fellas-central-season-guide-v1.json'),currentMembers:read('current-rosters-v1.json').teams.map(t=>t.manager)});
assert.equal(unified.categoryCount,154);
assert.equal(unified.rows.reduce((n,r)=>n+r.total,0),unified.categories.reduce((n,c)=>n+c.holders.length,0));
for(const row of unified.rows){assert.equal(row.total,row.sole+row.shared);assert.equal(row.total,new Set(row.records.map(r=>r.id)).size)}
assert.equal(unified.categories.filter(c=>c.source==='weekly-specialist').length,8);
assert.equal(unified.categories.filter(c=>c.source==='legendary').length,17);
assert.equal(unified.categories.filter(c=>c.source==='established').length,3);
assert.equal(unified.categories.filter(c=>c.source==='postseason').length,8);
assert.equal(unified.categories.filter(c=>c.source==='specialist').length,4);
console.log('UNIFIED OWNERSHIP PREVIEW',JSON.stringify(unified.rows.map(({manager,rank,total,sole,shared})=>({manager,rank,total,sole,shared}))));

import {certifiedPortfolio} from '../assets/manager-certified-record-portfolio.mjs';
const managers=[...new Set(rows.flatMap(c=>c.personalBests.map(r=>r.manager)))];
let entries=0;
for(const manager of managers){
 const p=certifiedPortfolio(data,manager);
 entries+=p.rows.length;
 assert.equal(p.rows.length,rows.filter(c=>c.personalBests.some(r=>r.manager===manager)).length);
 assert.deepEqual(p.owned.map(r=>r.id).sort(),data.ownership.find(r=>r.manager===manager)?.categoryIds??[]);
 assert(p.podium.every(r=>r.rank<=3));
 assert.equal(p.podium.length,p.rows.filter(r=>r.rank<=3).length);
 for(const r of p.rows)assert.deepEqual({manager:r.manager,value:r.value,rank:r.rank,gap:r.gap},rows.find(c=>c.id===r.id).personalBests.find(b=>b.manager===manager));
}
assert.equal(entries,rows.reduce((n,c)=>n+c.personalBests.length,0));
assert.deepEqual(certifiedPortfolio(data,'Tom'),certifiedPortfolio(data,'Thommy'));
assert.equal(certifiedPortfolio(data,'Unknown manager').rows.length,0);
console.log('PASS: all certified manager portfolios reconcile with central records and ownership');

import {classifyOwnership,ownershipLeaderboard,ownershipClasses} from '../assets/record-ownership-classification.mjs';
const classified=classifyOwnership(unified);
assert.equal(Object.values(ownershipClasses).flat().length,154);
for(const row of classified.rows)assert.equal(row.positive+row.infamous+row.neutral,row.total);
for(const group of ['positive','infamous','neutral']){
 assert.equal(classified.rows.reduce((n,r)=>n+r[group],0),classified.categories.filter(c=>c.classification===group).reduce((n,c)=>n+c.holders.length,0));
}
for(const mode of ['overall','positive','infamous','neutral','exclusive']){
 const board=ownershipLeaderboard(classified,mode);
 assert.equal(board.length,classified.rows.length);
 for(const [i,row] of board.entries()){
 assert.equal(row.rank,1+board.filter(r=>r.score>row.score).length);
 if(i)assert(board[i-1].score>=row.score);
 }
 console.log('OWNERSHIP VIEW '+mode,JSON.stringify(board.map(({manager,rank,score})=>({manager,rank,score}))));
}
assert.throws(()=>classifyOwnership({...unified,categories:unified.categories.map((c,i)=>i?c:{...c,id:'unknown'})}),/Unclassified/);
console.log('PASS: classification completeness, credit conservation and five leaderboard views');

import {unifiedManagerOwnership} from '../assets/manager-certified-record-portfolio.mjs';
for(const r of classified.rows){
 assert.deepEqual(unifiedManagerOwnership(classified,r.manager),r);
 assert.equal(r.records.length,r.total);
}
assert.deepEqual(unifiedManagerOwnership(classified,'Tom'),unifiedManagerOwnership(classified,'Thommy'));
assert.equal(unifiedManagerOwnership(classified,'Unknown manager'),null);
console.log('PASS: manager ownership summaries match all league leaderboard rows');

import {indexRecords,filterRecords} from '../assets/league-record-index.mjs';
const index=indexRecords(classified,archive);
assert.equal(index.length,154);
assert.equal(filterRecords(index,'','','archive').length,44);
assert.equal(filterRecords(index,'','','recovered').length,70);
for(const row of classified.rows){
 assert.deepEqual(filterRecords(index,'',row.manager).map(c=>c.id).sort(),row.records.map(r=>r.id).sort());
}
for(const c of index){
 const target=new URL(c.href,'https://example.org/analytics/');
 assert.equal([...target.searchParams.values()].at(-1),c.id);
 assert(filterRecords(index,c.title).includes(c));
 assert(c.family);
}
assert.equal(filterRecords(index,'notarecordzz').length,0);
console.log('PASS: full catalog, filters, holder coverage and evidence routes');

import {watchedRecord} from '../assets/certified-record-watch-feed.mjs';
const {year:watchYear,throughWeek:watchWeek}=classified.coverage;
for(const [id,key] of [
 ['weekly-highest-score','highest-score'],['weekly-lowest-score','lowest-score'],
 ['weekly-highest-score-in-loss','highest-score-loss'],['weekly-lowest-score-in-win','lowest-score-win']
]){
 const event={id,year:watchYear,week:watchWeek};
 assert.equal(watchedRecord(classified,event)?.id,key);
 assert.equal(watchedRecord(classified,{...event,week:watchWeek-1}),undefined);
 assert.equal(watchedRecord(classified,{...event,year:watchYear-1}),undefined);
}
assert.equal(watchedRecord(classified,{id:'unmapped',year:watchYear,week:watchWeek}),undefined);
console.log('PASS: current scoring watches resolve to canonical records and stale links are excluded');
