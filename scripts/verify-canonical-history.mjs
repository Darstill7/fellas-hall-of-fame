import fs from 'node:fs';
import {buildPrimaryRecordBook} from '../assets/primary-record-book-data.mjs';
import {verifyMuseumProjection} from './verify-central-museum-projection.mjs';
import {buildRecordsArchive} from '../assets/records-archive-data.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const canonical=json('data/manager_record_books_2016_2026.json').managers;
const generated=json('data/career_core_generated.json').managers;
const seasons=json('data/season_weekly_matchups_2016_2026_v1.json');
const league=json('data/league.json');
const ids={stilly:'Stilly',stew:'Stew',tom:'Thommy',stover:'Stover',birch:'Birch',tony:'Tony',mitch:'Mitch',kuhl:'Kuhl',jmid:'JMid',scott:'Scott'};
const problems=[];
const check=(ok,message)=>{if(!ok)problems.push(message)};
const name=id=>id==='Thommy'?'Tom':id;
for(const [slug,id] of Object.entries(ids)){
 const m=canonical.find(x=>x.manager===id);
 check(!!m,'Missing canonical manager '+id);
 if(!m)continue;
 const expected=[m.regular.w,m.regular.l,...(m.regular.t?[m.regular.t]:[])].join('–');
 const page=read('managers/'+slug+'/index.html');
 const detailed=read('managers/'+slug+'.html');
 const derived=generated[id];
 check(!!derived&&[derived.w,derived.l,...(derived.t?[derived.t]:[])].join('–')===expected,id+' generated career totals differ from archived records');
 check(page.includes('data-canonical-manager-record="'+id+'"')&&page.includes('canonical-manager-record.js'),id+' primary page missing canonical record renderer');
 check(page.includes('data-manager-weekly-log="'+id+'"'),id+' directory page lacks unified weekly log');
 check(detailed.includes('data-manager-weekly-log="'+id+'"'),id+' detailed profile lacks unified weekly log');
 check(detailed.includes('data-canonical-manager-record="'+id+'"'),id+' detailed profile lacks canonical career data binding');
 const lm=league.managers[name(id)];
 check(lm?.record===expected,id+' shared league.json differs from '+expected+'; got '+lm?.record);
 const annual=seasons.managerAnnual[id]||[];
 let w=0,l=0,t=0,games=0;
 for(const s of annual){w+=s.w;l+=s.l;t+=s.t;games+=s.games}
 check(w===m.regular.w&&l===m.regular.l&&t===m.regular.t&&games===m.regular.games,id+' annual totals do not sum to canonical record');
 for(const a of m.annual){const s=annual.find(x=>x.year===a.year);check(!!s&&s.w===a.w&&s.l===a.l&&s.t===a.t,id+' '+a.year+' annual record drift')}
}
const extract=p=>{const match=read(p).match(/<script id="(?:records-data|book-data)" type="application\/json">([\s\S]*?)<\/script>/);return match?JSON.parse(match[1]):null};
check(!extract('analytics/records.html'),'Primary Record Book must not embed independent statistics');
const centralLedger=json('data/fellas-central-matchups-v1.json');
const centralCareer=json('data/fellas-central-career-v1.json');
const centralGuide=json('data/fellas-central-season-guide-v1.json');
const archive=buildRecordsArchive(centralLedger,centralCareer,centralGuide);
const primary=buildPrimaryRecordBook(centralLedger,centralCareer,centralGuide,json('data/v9_draft_engine.json'),verifyMuseumProjection(json('data/trade_museum_stage66.json')),json('data/fellas-central-playoffs-v1.json'));
// Reconcile the existing verified Week 14 stage-correction preview, not a
// manually adjusted career record. The original archive remains frozen evidence.
const stageAudit=json('data/week14_2020_2021_career_record_impact_v1.json');
const legacyLedger=json('data/unified_record_book_2016_2026.json');
const corrected=legacyLedger.games.filter(g=>g.stage==='regular'&&[2020,2021].includes(g.year)&&g.week===14);
check(corrected.length===stageAudit.summary.gamesToReclassify,'Week 14 correction scope drift');
const centralById=new Map(centralLedger.games.map(g=>[g.id,g]));
for(const g of corrected){
 const key=[g.year,g.week,...[g.home,g.away].sort()].join(':');
 const row=centralById.get(key);
 check(!!row&&row.stage!=='regular'&&row.home===g.home&&row.away===g.away&&row.homeScore===g.homeScore&&row.awayScore===g.awayScore,'Week 14 matchup correction lost source evidence '+key);
}
check(centralCareer.regularSeasonGames===legacyLedger.games.filter(g=>g.stage==='regular').length-corrected.length,'Regular-season count correction mismatch');
for(const old of canonical){
 const id=old.manager,row=primary.career.find(m=>m.manager===id);
 const own=corrected.filter(g=>g.home===id||g.away===id);
 const delta={games:own.length,w:0,l:0,t:0};
 for(const g of own){const p=g.home===id?g.homeScore:g.awayScore,a=g.home===id?g.awayScore:g.homeScore;delta[p>a?'w':p<a?'l':'t']++;}
 const preview=stageAudit.managerCareers.find(m=>m.manager===id);
 check(!!preview&&['w','l','t','games'].every(k=>delta[k]===preview.removedStats[k]),id+' verified stage preview drift');
 check(!!row&&['w','l','t','games'].every(k=>row[k]===old.regular[k]-delta[k]),id+' corrected primary career drift');
}
check(!extract('analytics/records-archive.html'),'Records Archive must not embed independent statistics');
for(const id of Object.values(ids)){
 const m=centralCareer.core.managers[id],x=archive.career_records.find(r=>r.manager===id);
 check(!!m&&!!x&&['w','l','t'].every(k=>x[k]===m[k]),id+' central archive career drift');
}
const brackets=json('data/playoff_explorer_verified_2016_2025_v1.json');
for(const season of brackets.seasons){
 const final=season.matches.filter(m=>m.round==='final');
 check(final.length===1&&archive.championships.find(c=>c.year===season.year)?.manager===final[0].winner,'Central archive championship drift '+season.year);
}
const matchups=json('data/unified_record_book_2016_2026.json').games;
const games=seasons.seasonYears.reduce((sum,y)=>sum+seasons.bySeason[y].games.length,0);
check(games===matchups.length,'Archived game count differs from the unified matchup source: '+games+' vs '+matchups.length);
for(const year of seasons.seasonYears){const expected=matchups.filter(g=>g.year===year&&g.stage==='regular').length;check(seasons.bySeason[year].regularGames===expected,'Mismatch in regular season game count for '+year)}
if(problems.length){console.error('Canonical Fellas data audit FAILED:');problems.forEach(p=>console.error(' - '+p));process.exit(1)}
const latestWeek=Math.max(0,...matchups.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
console.log('Canonical Fellas data audit PASS: 10 manager profiles (both URLs), 10 shared careers, annual totals and primary records boards consistent through 2026 Week '+latestWeek+'.');
