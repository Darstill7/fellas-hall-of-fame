import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const canonical=json('data/manager_record_books_2016_2026.json').managers;
const generated=json('data/career_core_generated.json').managers;
const seasons=json('data/season_weekly_matchups_2016_2026_v1.json');
const league=json('data/league.json');
const ids={stilly:'Stilly',stew:'Stew',tom:'Thommy',stover:'Stover',birch:'Birch',tony:'Tony',mitch:'Mitch',kuhl:'Kuhl',jmid:'JMid',scott:'Scott'};
const problems=[];
const check=(ok,message)=>{if(!ok)problems.push(message)};
const name=id=>id==='Thommy'?'Tom':id;
for(const file of ['assets/home-app-v3.mjs','assets/league-hq-v40.mjs','assets/league-hq-history-v40.mjs','assets/record-book-v30.mjs','assets/record-holders-page.mjs','assets/current-roster-v51.mjs']){
 const js=read(file);
 check(js.includes("from './league-data.mjs'"),file+' missing shared league access import');
 check(!/\\bfetch\\s*\\(/.test(js),file+' bypasses central league access');
}
const access=read('assets/league-data.mjs');
check(access.includes("careerCore:'career_core_generated.json'"),'Shared data hub must map generated career projection');
check(access.includes("matchups:'unified_record_book_2016_2026.json'"),'Shared data hub must map canonical matchup ledger');
for(const [file,keys] of [['assets/canonical-manager-record.js',['careerCore']],['assets/manager-weekly-game-log.js',['matchups','careerCore']]]){
 const js=read(file);
 check(js.includes('league-data.mjs'),file+' bypasses shared data hub');
 for(const key of keys)check(js.includes("loadLeagueData('"+key+"')"),file+' missing central dataset '+key);
 check(!js.includes('data/career_core_generated.json')&&!js.includes('data/unified_record_book_2016_2026.json'),file+' directly references physical dataset');
}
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
for(const p of ['analytics/records.html','analytics/records-archive.html']){
 const d=extract(p);check(!!d,p+' missing embedded fallback');
 for(const id of Object.values(ids)){
  const m=canonical.find(x=>x.manager===id);
  const x=(d?.career||d?.career_records||[]).find(x=>x.manager===name(id));
  check(!!x&&x.w===m.regular.w&&x.l===m.regular.l,p+' has stale career record for '+id);
 }
}
const matchups=json('data/unified_record_book_2016_2026.json').games;
const games=seasons.seasonYears.reduce((sum,y)=>sum+seasons.bySeason[y].games.length,0);
check(games===matchups.length,'Archived game count differs from the unified matchup source: '+games+' vs '+matchups.length);
for(const year of seasons.seasonYears){const expected=matchups.filter(g=>g.year===year&&g.stage==='regular').length;check(seasons.bySeason[year].regularGames===expected,'Mismatch in regular season game count for '+year)}
if(problems.length){console.error('Canonical Fellas data audit FAILED:');problems.forEach(p=>console.error(' - '+p));process.exit(1)}
const latestWeek=Math.max(0,...matchups.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
console.log('Canonical Fellas data audit PASS: 10 manager profiles (both URLs), 10 shared careers, annual totals and primary records boards consistent through 2026 Week '+latestWeek+'.');
