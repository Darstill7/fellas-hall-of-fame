// Smoke check key public data bindings without requiring a browser.
// Run: node scripts/verify-core-consumers.mjs
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const assert=(test,msg)=>{if(!test)throw Error(msg)};
// Enforce public display names independently of internal ESPN/Sleeper identity joins.
const privateNames=['Darren Stillson','Drew Sylvester','Zach Prescott','Landon Stover','Tom Schermerhorn','Devon Halderman','Trent Koble','Brandon Evans','Alex Birch','Tony Steglich','Mitch Huppert','Cory Kuhl'];
const publicFiles=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const pathname=dir+'/'+e.name;
 if(e.isDirectory())return e.name==='.git'||e.name==='node_modules'?[]:publicFiles(pathname);
 return e.isFile()&&e.name.endsWith('.html')?[pathname]:[];
});
const privacyViolations=[];
for(const file of publicFiles('.')){
 const html=read(file);
 for(const fullName of privateNames)if(html.includes(fullName))privacyViolations.push(file+' ('+fullName+')');
}
assert(!privacyViolations.length,'Public HTML full-name violations:\n'+privacyViolations.join('\n'));
// JSON under data/ is served directly by GitHub Pages, not just consumed internally.
const publicJsonFiles=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const pathname=dir+'/'+e.name;
 return e.isDirectory()?publicJsonFiles(pathname):e.isFile()&&e.name.endsWith('.json')?[pathname]:[];
});
const jsonNameViolations=[];
for(const file of publicJsonFiles('data')){
 const raw=read(file);
 for(const fullName of privateNames)if(raw.includes(fullName))jsonNameViolations.push(file+' ('+fullName+')');
}
assert(!jsonNameViolations.length,'Public JSON full-name violations:\n'+jsonNameViolations.join('\n'));
// GitHub Pages can also serve JavaScript, CSS and CSV; cover every publishable text asset.
const servedTextFiles=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const pathname=dir+'/'+e.name;
 if(e.isDirectory())return ['.git','node_modules','scripts','data-integrity','.github'].includes(e.name)?[]:servedTextFiles(pathname);
 return e.isFile()&&/\.(?:js|css|csv)$/i.test(e.name)?[pathname]:[];
});
const servedNameViolations=[];
for(const file of servedTextFiles('.')){
 const raw=read(file);
 for(const fullName of privateNames)if(raw.includes(fullName))servedNameViolations.push(file+' ('+fullName+')');
}
assert(!servedNameViolations.length,'Public asset full-name violations:\n'+servedNameViolations.join('\n'));


const careers=JSON.parse(read('data/career_core_generated.json'));
const ledger=JSON.parse(read('data/unified_record_book_2016_2026.json'));
const league=JSON.parse(read('data/league.json'));
const legacyResumes=JSON.parse(read('data/manager_legacy_resumes.json'));
// Identity firewall: the active four-title manager is Thommy (legacy page
// slug/key "tom"); the separate 2016–2017 former manager is Schermerhorn.
// Never resolve the former manager through the active-manager "Tom" alias.
const thommy=careers.managers.Thommy;
const schermerhorn=careers.managers.Schermerhorn;
assert(thommy&&schermerhorn&&thommy!==schermerhorn,
 'Thommy and former manager Schermerhorn must remain separate career identities');
assert(thommy.games>100&&schermerhorn.games===25&&schermerhorn.w===12&&schermerhorn.l===13,
 'Former manager Schermerhorn was merged into the Thommy career or lost historical games');
assert(Object.keys(schermerhorn.annual).join(',')==='2016,2017',
 'Schermerhorn must retain distinct 2016–2017 historical seasons');
assert(thommy.h2h.Schermerhorn?.games===3&&
 thommy.h2h.Schermerhorn?.w===2&&thommy.h2h.Schermerhorn?.l===1&&
 schermerhorn.h2h.Thommy?.w===1&&schermerhorn.h2h.Thommy?.l===2,
 'Thommy and Schermerhorn must remain separate head-to-head opponents');
const regularVsSchermerhorn=ledger.games.filter(g=>g.stage==='regular'&&
 ((g.home==='Thommy'&&g.away==='Schermerhorn')||
  (g.home==='Schermerhorn'&&g.away==='Thommy')));
assert(regularVsSchermerhorn.length===3,
 'Historical ledger must preserve the three direct Thommy–Schermerhorn regular-season games');
assert(!ledger.games.some(g=>g.home==='Tom'||g.away==='Tom'),
 'Raw canonical ledger cannot use ambiguous Tom identity');
assert(legacyResumes.Tom?.name==='Thommy'&&legacyResumes.Tom?.championships===4,
 'Legacy Tom lookup key must visibly name Thommy and must never refer to Schermerhorn');
assert(league.managers.Tom?.owner==='thommy',
 'Current league Tom alias must resolve only to active manager Thommy');
const managerRecordBook=JSON.parse(read('data/manager_record_books_2016_2026.json'));
assert(managerRecordBook.managers.some(m=>m.manager==='Thommy')&&
 managerRecordBook.managers.some(m=>m.manager==='Schermerhorn')&&
 !managerRecordBook.managers.some(m=>m.manager==='Tom'),
 'Historical record books must label Thommy and Schermerhorn independently');
const workflow=read('.github/workflows/verify-canonical-history.yml');
assert(workflow.includes("      - 'data-integrity/WORKFLOW_HANDOFF_2026-10-27.md'"),'Documentation-only handoff updates must not cancel browser CI runs');
const topicAudit=workflow.indexOf('      - name: Classify dossier topical overlap');
const dossierInventory=workflow.indexOf('      - name: Inventory unmatched historical dossier editorial headings');
const artifactUpload=workflow.indexOf('      - name: Upload link-audit report');
assert(dossierInventory>=0&&topicAudit>dossierInventory&&artifactUpload>topicAudit,'Dossier editorial and topic audits must run before artifact upload');
const managers={stilly:'Stilly',stew:'Stew',tom:'Thommy',stover:'Stover',birch:'Birch',tony:'Tony',mitch:'Mitch',kuhl:'Kuhl',jmid:'JMid',scott:'Scott'};

// Editorial release gate: every current profile must agree with canonical
// regular-season records, independently maintained title history and the
// complete set of individual long-form biographies.
const careerBiographies=JSON.parse(read('data/manager_biographies_awards.json')).managers;
const bioTexts=[];
for(const [slug,id] of Object.entries(managers)){
 const html=read('managers/'+slug+'/index.html');
 const canonical=careers.managers[id];
 const legacy=legacyResumes[slug==='tom'?'Tom':id];
 const biography=careerBiographies[slug==='tom'?'Tom':id]?.biography;
 assert(canonical&&legacy,'Missing source-backed identity: '+slug);
 assert(typeof biography==='string'&&biography.length>=650,
  'Missing substantial manager biography: '+slug);
 assert(!/AI-Written Biography/.test(html),'Generic AI biography title in profile: '+slug);
 const hero=html.match(/<section class="hero"(?:\s+[^>]*)?>([\s\S]*?)<\/section>/)?.[1];
 assert(hero,'Manager hero missing: '+slug);
 assert(hero.includes('<h1>'+id+'</h1>'),'Public manager display name must match canonical nickname, including Thommy: '+slug);
 const heroButtons=hero.match(/<div class="buttons">([\s\S]*?)<\/div>/)?.[1]||'';
 assert((heroButtons.match(/<a\b/g)||[]).length===2&&
  heroButtons.includes('href="#franchise-story"')&&heroButtons.includes('href="../"'),
  'Manager hero must have exactly two clear entry actions before JavaScript: '+slug);
 const record=canonical.w+'–'+canonical.l+(canonical.t?'–'+canonical.t:'');
 const match=hero.match(/<strong data-canonical-manager-record="([^"]+)"[^>]*>([^<]+)<\/strong>/);
 assert(match&&match[1]===id&&match[2]===record,
  'Stale or wrongly identified canonical record in hero: '+slug);
 const title=hero.match(/<div class="stat"><strong>(\d+)<\/strong><small>Verified championships?<\/small><\/div>/);
 assert(title&&Number(title[1])===legacy.championships,
  'Championship total disagrees with source: '+slug);
 for(const year of legacy.titleYears)assert(hero.includes(String(year)),
  'Documented title year absent from manager hero: '+slug+' '+year);
 const story=html.match(/<section[^>]*id="franchise-story"[^>]*>[\s\S]*?<p class="lead">([\s\S]*?)<\/p>/)?.[1];
 assert(story&&story.length>=120&&story.length<=550,
  'Intro should be a readable summary, not a duplicated full biography: '+slug);
 assert(!/archived regular-season record is|over \d+ games/.test(story),
  'Profile intro contains hard-coded, potentially stale career stats: '+slug);
 assert(html.includes('class="profile-chapters" aria-label=')&&
  html.includes('href="#franchise-story"')&&html.includes('href="#season-history"')&&
  html.includes('href="#head-to-head"')&&html.includes('record-books.html?manager='),
  'Each manager must retain a keyboard-accessible career, seasons, rivals and personal-records chapter navigator: '+slug);
 const franchiseOverview=html.match(/<section class="section" id="franchise-story">([\s\S]*?)<\/section>/)?.[1]||'';
 assert(franchiseOverview.includes('<p class="lead">')&&
  !/data-canonical-manager-(?:record|games)|class="story-facts"|class="story-detail"/.test(franchiseOverview),
  'Manager career overview must not duplicate canonical hero stats or stories: '+slug);
 assert(html.includes('data-legacy-resume='),'Full sourced résumé mount missing: '+slug);
 bioTexts.push(biography);
}
assert(new Set(bioTexts).size===10,'Every manager needs a distinct biography');
const hub=read('assets/league-data.mjs');
const bound=(source,key,file)=>source.includes('league-data.mjs')&&source.includes("'"+key+"'")&&hub.includes(key+":'"+file+"'");
assert(bound(read('assets/legacy-resume.js'),'managerBiographies','manager_biographies_awards.json'),
 'Career biography renderer must load editorial source');

const profileNav=read('assets/manager-profile-tabs.mjs');
assert(profileNav.includes('featureDirectory?.querySelector(\'.profile-feature-groups\')?.before(featureToolbar)')&&
 profileNav.includes('anchor?.before(featureToolbar)')&&
 profileNav.includes('body.profile-feature-focused .profile-feature-directory{display:none!important}'),
 'Focused manager topics must offer contextual Back navigation without a duplicate menu');
assert(profileNav.includes('profile-feature-unavailable')&&
 !profileNav.includes("button.setAttribute('aria-disabled','true')"),
 'Missing optional research must show retryable status rather than a dead button');
assert(profileNav.includes("destination.classList.add('profile-biography-focus')")&&
 profileNav.includes("document.getElementById('legacy-resume')?.classList.remove('profile-biography-focus')")&&
 profileNav.includes("#legacy-resume.profile-biography-focus>.career-bio~*{display:none!important}"),
 'Career Story must isolate biography prose and restore the full résumé on return');
// Three clear entry routes (Career Story, Records, Report Card) lead the page.
// The five deeper topic groups must not duplicate Records and Report Card.
const topicStart=profileNav.indexOf(' const features=[');
const topicEnd=profileNav.indexOf(' const shell=document.createElement',topicStart);
assert(topicStart>=0&&topicEnd>topicStart,'Manager topic inventory missing');
const topicInventory=profileNav.slice(topicStart,topicEnd);
const topicLabels=[...topicInventory.matchAll(/\{label:'([^']+)'/g)].map(m=>m[1]);
assert(topicLabels.length===11&&new Set(topicLabels).size===11&&
 !topicLabels.includes('Records you own')&&!topicLabels.includes('Manager report card'),
 'Manager topic menu must have eleven unique deeper destinations without duplicated featured routes');
const groupStart=profileNav.indexOf(' const groups=[');
const groupEnd=profileNav.indexOf(' const groupHosts=new Map()',groupStart);
assert(groupStart>=0&&groupEnd>groupStart,'Manager topic groups missing');
const groupIndexes=[...profileNav.slice(groupStart,groupEnd).matchAll(/items:\[([0-9, ]+)\]/g)]
 .flatMap(m=>m[1].split(',').map(s=>Number(s.trim()))).sort((a,b)=>a-b);
assert(JSON.stringify(groupIndexes)===JSON.stringify(Array.from({length:11},(_,i)=>i)),
 'Each deeper feature must appear in exactly one topic group');
assert(profileNav.includes("['Records','Personal bests, league records and season history','../record-books.html?manager='+encodeURIComponent(name)")&&
 profileNav.includes("['Report Card','Overall ratings, category grades and evidence','../../analytics/manager-report-cards.html?manager='+encodeURIComponent(name)"),
 'Featured Records and Report Card must use canonical manager identity');
const encyclopediaRenderer=read('assets/manager-encyclopedia.js');
assert(bound(encyclopediaRenderer,'waiverAwardEvidence','waiver_award_candidates.json')&&bound(encyclopediaRenderer,'legacyTradeResearch','v9_trade_engine.json'),'Manager encyclopedia must use source evidence');
assert(encyclopediaRenderer.includes("encyclopediaUpdated='unavailable'"),'Failed encyclopedia fetch must expose unavailable status');
assert(encyclopediaRenderer.includes('Promise.race(')&&encyclopediaRenderer.includes('setTimeout(')&&encyclopediaRenderer.includes('clearTimeout(timeout)'),'Manager encyclopedia network requests must have a bounded loading state');
assert(encyclopediaRenderer.includes("encyclopediaUpdated='loading'")&&encyclopediaRenderer.includes('Loading player and trade history'),'Manager encyclopedia must clear stale award figures while fetching source evidence');
assert(encyclopediaRenderer.includes('Pickup history unavailable')&&encyclopediaRenderer.includes('Trade history unavailable'),'Failed encyclopedia fetch must suppress static stale award figures');
const recordRenderer=read('assets/canonical-manager-record.js');
const h2hRenderer=read('assets/manager-h2h-explorer.js');
assert(bound(recordRenderer,'careerCore','fellas-central-career-v1.json'),'Manager headlines must read generated career core');
assert(bound(h2hRenderer,'matchups','fellas-central-matchups-v1.json'),'Manager H2H must read canonical ledger');
assert(!h2hRenderer.includes('2026 Weeks 1–6'),'Outdated rivalry coverage claim');
assert(h2hRenderer.includes("==='Tom'?'Thommy'"),'Thommy H2H identity normalization missing');
const seasonHistoryRenderer=read('assets/manager-season-history.js');
assert(bound(seasonHistoryRenderer,'careerCore','fellas-central-career-v1.json'),'Manager annual history must source regular-season records from generated career core');
assert(!seasonHistoryRenderer.includes('record:x.regular'),'Manager annual history still uses duplicate archival record');
const seasonGenerator=read('scripts/generate-season-guide.mjs');
assert(seasonGenerator.includes('data/unified_record_book_2016_2026.json'),'Season guide must be generated from canonical game ledger');
assert(!seasonGenerator.includes('season_weekly_matchups_2016_2026_v1.json'),'Season guide still depends on duplicate weekly snapshot');
const weeklyArchivePage=read('seasons/weekly-matchup-archive.html');
assert(bound(weeklyArchivePage,'matchups','fellas-central-matchups-v1.json'),'Weekly season archive must load canonical ledger');
assert(!weeklyArchivePage.includes('season_weekly_matchups_2016_2026_v1.json'),'Weekly season archive still loads duplicate matchup snapshot');
assert(weeklyArchivePage.includes("loadLeagueData('seasonGuide')")&&weeklyArchivePage.includes('guide[year].standings'),'Weekly season standings must use central season standings');
const legacyResumeRenderer=read('assets/legacy-resume.js');
assert(legacyResumeRenderer.includes("loadLeagueData('biographyEvidence')")&&hub.includes("['careerCore','seasonGuide','playoffBrackets','managerBiographies'].map(loadLeagueData)")&&hub.includes("careerCore:'fellas-central-career-v1.json'"),'Legacy resume must use generated career WLT via biography evidence');
assert(!legacyResumeRenderer.includes('esc(d.record)'),'Legacy resume still displays stale stored WLT');
assert(hub.includes("seasonGuide:'fellas-central-season-guide-v1.json'")&&legacyResumeRenderer.includes('facts.bestSeason'),'Legacy résumé best season must read canonical season guide');
assert(read('assets/biography-evidence.mjs').includes('annual.filter(r=>guide[r.year].champion)'),'Legacy résumé must exclude ongoing season from best-season selection');
assert(legacyResumeRenderer.includes("manager==='Tom'?'Thommy':manager"),'Legacy résumé must normalize Thommy identity');
assert(!legacyResumeRenderer.includes('d.bestRecordedRegularSeason'),'Legacy résumé must not display hardcoded best-season snapshot');
const resumeSeasonGuide=JSON.parse(read('data/season_guide.json'));
for(const legacyName of Object.keys(legacyResumes)){
 const canonicalName=legacyName==='Tom'?'Thommy':legacyName;
 const completed=Object.values(resumeSeasonGuide).filter(s=>s.year<=2025).flatMap(s=>s.standings.filter(x=>x.name===canonicalName&&x.games>0).map(x=>({...x,year:s.year})));
 assert(completed.length>0,'Missing completed canonical seasons: '+canonicalName);
 assert(completed.every(x=>x.games===x.w+x.l+x.t),'Invalid canonical season game totals: '+canonicalName);
 assert(completed.every(x=>Number.isFinite(x.pf)),'Invalid canonical season scoring: '+canonicalName);
}

const archiveBrowser=read('managers/record-books.html');
assert(archiveBrowser.includes("fetch('../data/fellas-central-career-v1.json')"),'Archive manager browser must fetch canonical career records');
assert(archiveBrowser.includes('Object.entries(c.h2h)'),'Archive manager browser head-to-head must be canonical');
assert(archiveBrowser.includes('Object.entries(c.annual)'),'Archive manager browser annual records must be canonical');
assert(!archiveBrowser.includes('m.regular.w+')&&!archiveBrowser.includes('m.headToHead.map(')&&!archiveBrowser.includes('m.annual.map('),'Archive manager browser still renders duplicate WLT');
const historicalRenderer=read('assets/manager-historical-records.js');
assert(bound(historicalRenderer,'careerDetail','fellas-central-career-v1.json'),'Historical manager panel must fetch canonical career core');
assert(historicalRenderer.includes('Object.entries(canonical.annual)'),'Historical manager annual table must use canonical seasons');
assert(historicalRenderer.includes('Object.entries(canonical.h2h)'),'Historical manager rivalries must use canonical head-to-head');
assert(!historicalRenderer.includes('m.regular.w+')&&!historicalRenderer.includes('m.annual.map(')&&!historicalRenderer.includes('m.headToHead.map('),'Historical manager panel still renders duplicate WLT');
const weeklyRenderer=read('assets/manager-weekly-game-log.js');
assert(bound(weeklyRenderer,'matchups','fellas-central-matchups-v1.json'),'Weekly log must use unified ledger');
assert(bound(weeklyRenderer,'careerCore','fellas-central-career-v1.json'),'Weekly log must use generated annual WLT');
assert(!weeklyRenderer.includes('season_weekly_matchups_2016_2026_v1.json'),'Weekly log still reads duplicate season snapshot');

assert(!weeklyRenderer.includes("&quot;':'&quot;"),'Weekly log contains invalid quote escaping syntax');
const resumeRenderer=read('assets/manager-rivalry-resume.js');
assert(bound(resumeRenderer,'matchups','fellas-central-matchups-v1.json'),'Manager rivalry resumes must load canonical ledger');
assert(!resumeRenderer.includes('manager_rivalry_resumes_v1.json'),'Manager rivalry resumes still load legacy snapshots');
const analyticsRenderer=read('assets/manager-rivalry-analytics.js');
assert(bound(analyticsRenderer,'matchups','fellas-central-matchups-v1.json'),'Manager rivalry analytics must load canonical ledger');
assert(!analyticsRenderer.includes('manager_rivalry_analytics_v1.json'),'Manager rivalry analytics still load legacy snapshot');
assert(!analyticsRenderer.includes('Week 6'),'Manager rivalry analytics retains stale coverage');
const rivalryRenderer=read('assets/rivalry-archive-v3.js');
assert(bound(rivalryRenderer,'matchups','fellas-central-matchups-v1.json'),'Rivalry cards and pair pages must load game ledger');
assert(!rivalryRenderer.includes("data/all_rivalry_matchups_v3.json"),'Rivalry renderer still uses legacy archive');
assert(!rivalryRenderer.includes('2026 Weeks 1–6'),'Rivalry renderer uses outdated Week 6 coverage');
for(const path of ['rivalries/stilly-vs-tony.html','rivalries/stilly-vs-tony/index.html','analytics/rivalries.html']){
 assert(read(path).includes('rivalry-archive-v3.js'),'Shared rivalry renderer missing from '+path);
}
// The public rivalry grid links to each unique current-manager pair.
const rivalrySlugs=['stilly','jmid','tom','stew','scott','mitch','tony','stover','kuhl','birch'];
let rivalryRoutes=0;
for(let i=0;i<rivalrySlugs.length;i++)for(let j=i+1;j<rivalrySlugs.length;j++){
 const a=rivalrySlugs[i],b=rivalrySlugs[j];
 const page='rivalries/'+a+'-vs-'+b+'.html';
 assert(fs.existsSync(page),'Missing public rivalry destination: '+page);
 rivalryRoutes++;
}
assert(rivalryRoutes===45,'Expected 45 unique manager rivalries');
const legacyPage=read('analytics/legacy.html');
const legacyBlock=legacyPage.match(/<script[^>]*id="legacyData"[^>]*>([\s\S]*?)<\/script>/);
assert(!!legacyBlock,'All-Time Legacy embedded fallback model missing');
const legacyModel=JSON.parse(legacyBlock[1]);
assert(Object.values(legacyModel.weights).reduce((sum,n)=>sum+n,0)===100,'Legacy weights must total 100');
assert(legacyModel.status.includes('No 100-point scores'),'Legacy must disclose withheld full rankings');
for(const entry of legacyModel.managers){
 const expected=30*Math.sqrt(entry.titles/4);
 assert(Math.abs(entry.championship_component-expected)<0.00001,'Legacy championship weighting differs: '+entry.manager);
 const games=entry.career_wins+entry.career_losses+(entry.career_ties||0);
 assert(games>0&&Math.abs(entry.career_win_pct-((entry.career_wins+(entry.career_ties||0)/2)/games))<0.00001,'Legacy win percentage inconsistent: '+entry.manager);
}
for(const entry of legacyModel.managers){
 const id=entry.manager==='Tom'?'Thommy':entry.manager;
 const m=careers.managers[id];
 assert(!!m&&entry.career_wins===m.w&&entry.career_losses===m.l&&(entry.career_ties||0)===m.t,'Legacy page has stale career fallback: '+entry.manager);
 const latest2026=Math.max(...ledger.games.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
 assert(entry.record_scope.includes('2026 Week '+latest2026),'Legacy page record coverage label is stale: '+entry.manager);
}
const recordsPage=read('analytics/records.html');
const recordsArchive=read('analytics/records-archive.html');
assert(bound(recordsArchive,'careerRecords','fellas-central-career-v1.json'),'Archived Records career table must read generated core');
assert(!recordsArchive.includes('id="records-data"')&&recordsArchive.includes('rankings withheld'),'Archived Records must withhold stale career fallbacks until canonical fetch succeeds');
assert(!recordsArchive.includes('showing saved fallback values'),'Archived Records must not misrepresent stale fallback data');
assert(!recordsArchive.includes("fetch('../data/manager_record_books_2016_2026.json')"),'Archived Records still fetches duplicated career source');
const warRoom=read('analytics/rivalry-war-room.html');
assert(bound(recordsPage,'careerRecords','fellas-central-career-v1.json'),'Primary career board must use generated records');
assert(bound(recordsPage,'matchups','fellas-central-matchups-v1.json'),'Records board weekly extremes must use canonical ledger');
assert(!recordsPage.includes("fetch('../data/season_weekly_matchups_2016_2026_v1.json')"),'Records board still fetches duplicated weekly archive');
assert(bound(warRoom,'matchups','fellas-central-matchups-v1.json'),'Rivalry war room must use canonical game ledger via shared hub');
assert(!warRoom.includes("fetch('../data/all_rivalry_matchups_v3.json')"),'Rivalry war room still fetches legacy archive');

for(const [slug,id] of Object.entries(managers)){
 assert(!!careers.managers[id],'Missing generated manager '+id);
 const derived=careers.managers[id];
 const legacyName=id==='Thommy'?'Tom':id;
 const displayed=derived.w+'–'+derived.l+(derived.t?'–'+derived.t:'');
 assert(league.managers[legacyName]?.record===displayed,'Shared league manager record diverges from generated career core: '+id);
 assert(legacyResumes[legacyName]?.record===displayed,'Legacy résumé fallback WLT differs from canonical career: '+id);
 for(const path of ['managers/'+slug+'/index.html','managers/'+slug+'.html']){
  const html=read(path);
  assert(html.includes('data-canonical-manager-record="'+id+'"'),'Missing canonical career binding: '+path);
  assert(html.includes('canonical-manager-record.js'),'Missing career renderer: '+path);
  if(path.endsWith('/index.html')){
   assert(html.includes('id="full-franchise-dossier"'),'Canonical profile lacks detailed archive access: '+path);
   assert(html.includes('href="../'+slug+'.html"'),'Wrong full-dossier link: '+path);
   assert(html.includes('id="verified-history-panel"'),'Canonical profile missing historical modules: '+path);
   for(const section of ['waiver','trade']){
    const start=html.indexOf('data-encyclopedia-'+section+'>');
    assert(start>=0,'Missing encyclopedia '+section+' card: '+path);
    const hStart=html.indexOf('<h3>',start),hEnd=html.indexOf('</h3>',hStart);
    assert(hStart>=0&&hEnd>hStart&&html.slice(hStart+4,hEnd)===(section==='waiver'?'Player history':'Trade history'),'Manager encyclopedia contains stale embedded award title: '+path+' '+section);
    const pStart=html.indexOf('<p>',start),pEnd=html.indexOf('</p>',pStart);
    const paragraph=pStart>=0&&pEnd>pStart?html.slice(pStart+3,pEnd):'';
    assert(paragraph.includes(section==='waiver'?'Explore recorded players and pickups in the full profile.':'Explore recorded trades and outcomes in the full profile.'),'Manager encyclopedia contains stale embedded numeric evidence: '+path+' '+section);
   }
   assert(html.includes('id="franchise-story"'),'Canonical profile missing franchise biography: '+path);
   assert(html.includes('id="front-office-archive"'),'Canonical profile missing draft and trade archive: '+path);
   for(const module of ['manager-historical-records.js','manager-verified-season-endings.js','manager-trophy-cases.js','espn-franchise-lineage.js']){
    assert(html.includes(module),'Historical profile script missing '+module+': '+path);
   }
  }
 }
}
const count=ledger.games.filter(g=>g.stage==='regular').length;
assert(careers.regularSeasonGames===count,'Generated regular season game count differs');
for(const [id,m] of Object.entries(careers.managers)){
 assert(m.w+m.l+m.t===m.games,'Invalid manager record: '+id);
 for(const [opponent,h] of Object.entries(m.h2h)){
  const reverse=careers.managers[opponent]?.h2h?.[id];
  assert(!!reverse&&h.w===reverse.l&&h.l===reverse.w&&h.t===reverse.t&&h.games===reverse.games,'Asymmetric H2H: '+id+' / '+opponent);
 }
}
for(const path of ['assets/manager-historical-records.js','assets/manager-verified-season-endings.js','assets/manager-trophy-cases.js','assets/espn-franchise-lineage.js']){
 const script=read(path);
 assert(path==='assets/manager-historical-records.js'?bound(script,'careerDetail','fellas-central-career-v1.json'):path==='assets/manager-verified-season-endings.js'?bound(script,'seasonEndings','manager_verified_season_endings_v1.json'):path==='assets/manager-trophy-cases.js'?bound(script,'statisticalAwards','fellas-central-statistical-awards-v1.json'):script.includes("location.pathname.endsWith('/index.html')"),'Historical module missing profile depth support: '+path);
}
console.log('Public core consumers verified for '+Object.keys(managers).length+' active managers and '+count+' regular-season games');
