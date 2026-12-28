import fs from 'node:fs';
import {makeReportCards,WEIGHTS} from '../assets/manager-report-card.mjs';
const read=p=>JSON.parse(fs.readFileSync('data/'+p,'utf8'));
const rows=makeReportCards({drafts:read('v9_draft_engine.json'),trades:read('v9_trade_engine.json'),careers:read('career_core_generated.json'),luck:read('all_time_luck_ratings_v1.json'),waivers:read('waiver_award_candidates.json'),endings:read('manager_verified_season_endings_v1.json'),brackets:read('verified_sleeper_playoff_brackets_2020_2025.json'),guide:read('season_guide.json'),espn:read('verified_espn_playoff_brackets_2016_2019.json')});
if(rows.length!==10||new Set(rows.map(r=>r.name)).size!==10)throw Error('Expected all ten current Fellas managers');
if(Object.values(WEIGHTS).reduce((a,b)=>a+b,0)!==100)throw Error('Report-card category weights must total 100');
if(WEIGHTS.keepers!==5)throw Error('Keeper Decision must have five percent category weight');
if(!fs.readFileSync('assets/manager-report-card-page.mjs','utf8').includes("keepers:'Keeper decision'"))throw Error('Keeper category lacks report-card UI label');
for(const [i,r] of rows.entries()){
 if(r.rank!==i+1||!Number.isFinite(r.provisional)||r.provisional<0||r.provisional>100)throw Error('Invalid report card score '+r.name);
 if(r.scores.waivers!==null||r.scores.lineups!==null||r.scores.keepers!==null)throw Error('Uncertified waiver/lineup grades must remain N/A');
 if(r.coverage.playoffVerified>r.coverage.playoffEligible||r.coverage.playoffByes>r.coverage.playoffVerified)throw Error('Invalid bracket qualification count '+r.name);
 if(r.coverage.verifiedChampionships<0||r.coverage.minimumPlayoffs<r.coverage.verifiedChampionships)throw Error('Invalid playoff coverage '+r.name);
 if(r.coverage.verifiedTradeSides<4&&r.scores.trading!==null)throw Error('Unqualified trade score '+r.name);
 if(r.coverage.draftPicks<12&&r.scores.drafting!==null)throw Error('Unqualified draft score '+r.name);
}
if(!fs.readFileSync('analytics/manager-report-cards.html','utf8').includes('manager-report-card-page.mjs'))throw Error('Report card UI disconnected');
console.log('Report card preview PASS: '+rows.map(r=>r.name+' '+r.provisional.toFixed(1)).join(' | '));

const brackets=read('verified_sleeper_playoff_brackets_2020_2025.json');
if(brackets.seasons.length!==6||brackets.seasons.some(s=>s.seeds.length!==6||s.byes.length!==2||s.semifinalists.length!==4||s.finalists.length!==2||!s.finalists.includes(s.champion)))throw Error('Invalid certified bracket shape');
const stilly=rows.find(r=>r.name==='Stilly');
if(stilly.coverage.playoffVerified!==5)throw Error('Stilly verified 2022–2025 playoff count mismatch');

// A new canonical weekly win and all-play improvement must move the report-card score;
// playoff qualification is fixed until a newly verified postseason bracket is added.
const original=rows.find(x=>x.name==='Stilly');
const input={drafts:read('v9_draft_engine.json'),trades:read('v9_trade_engine.json'),careers:read('career_core_generated.json'),luck:read('all_time_luck_ratings_v1.json'),waivers:read('waiver_award_candidates.json'),endings:read('manager_verified_season_endings_v1.json'),brackets:read('verified_sleeper_playoff_brackets_2020_2025.json'),guide:read('season_guide.json'),espn:read('verified_espn_playoff_brackets_2016_2019.json')};
input.careers.managers.Stilly={...input.careers.managers.Stilly};
input.careers.managers.Stilly.w+=1;input.careers.managers.Stilly.games+=1;
input.luck.ranked=input.luck.ranked.map(x=>x.manager==='Stilly'?{...x,expectedWins:x.expectedWins+1,games:x.games+1}:x);
const revised=makeReportCards(input).find(x=>x.name==='Stilly');
if(revised.scores.regular<=original.scores.regular||revised.scores.allPlay<=original.scores.allPlay)throw Error('Weekly performance did not improve component grades');
if(revised.provisional<original.provisional)throw Error('Weekly win reduced overall report-card rating');
if(revised.coverage.playoffVerified!==original.coverage.playoffVerified)throw Error('Regular season update fabricated postseason qualification');
console.log('Weekly report-card response PASS: Stilly '+original.provisional+' -> '+revised.provisional);

const es=read('verified_espn_playoff_brackets_2016_2019.json');
if(es.seasons.length!==4||es.seasons.some(x=>![4,6].includes(x.participants.length)||x.finalists.length!==2))throw Error('ESPN bracket reconstruction invalid');

import {postseasonReport,LAST_COMPLETED_SEASON,HALF_LIFE} from '../assets/manager-postseason-success.mjs';
const endings=read('manager_verified_season_endings_v1.json');
const oldRing=postseasonReport('Thommy',endings);
const newRing=postseasonReport('Scott',endings);
if(oldRing.titles!==4||newRing.titles!==1)throw Error('Historical title counts changed');
if(!(newRing.effectiveTitles>.9&&newRing.effectiveTitles<=1))throw Error('Current title was not fully credited');
if(!(oldRing.effectiveTitles<4&&oldRing.effectiveTitles>1))throw Error('Older title decay/floor invalid');
const test={managers:{Test:[{year:2016,ending:'Champion'},{year:2025,ending:'Champion'},{year:2026,ending:'Champion'},{year:2017,ending:'Runner-up'}]}};
const weighted=postseasonReport('Test',test);
if(weighted.titles!==2||weighted.runners!==1||weighted.titleYears.includes(2026))throw Error('Incomplete season was included in historic results');
const expected=1+(.25+.75*Math.pow(.5,(2025-2016)/3.5));
if(Math.abs(weighted.effectiveTitles-expected)>.002)throw Error('Title half-life changed unexpectedly');
if(LAST_COMPLETED_SEASON!==2025||HALF_LIFE!==3.5)throw Error('Scoring vintage changed without methodology revision');
const page=fs.readFileSync('assets/manager-report-card-page.mjs','utf8');
if(!page.includes("const shown=managerQuery?rows.filter")||!page.includes('Scouting read:'))throw Error('Scouting summary or deep-link filtering missing');
console.log('Championship aging and evidence-gated scouting PASS');

const comparisonMarkup=fs.readFileSync('analytics/manager-report-cards.html','utf8');
const comparisonScript=fs.readFileSync('assets/manager-report-card-page.mjs','utf8');
for(const id of ['compare-a','compare-b','compare-go','comparison'])if(!comparisonMarkup.includes('id="'+id+'"'))throw Error('Missing report-card comparison control: '+id);
for(const guard of ["a.name===b.name","v===null?'Not rated'","searchParams.set('a'","searchParams.set('b'","drawComparison()"])if(!comparisonScript.includes(guard))throw Error('Missing comparison invariant: '+guard);
console.log('Report card manager comparisons PASS');

const managerRoutes={stilly:'Stilly',stew:'Stew',tom:'Thommy',stover:'Stover',birch:'Birch',tony:'Tony',mitch:'Mitch',kuhl:'Kuhl',jmid:'JMid',scott:'Scott'};
// The current profile uses one shared, source-aware feature menu. Links are
// generated at runtime for each manager rather than duplicated in ten HTML files.
const sharedProfileNav=fs.readFileSync('assets/manager-profile-tabs.mjs','utf8');
if(!sharedProfileNav.includes("['Report Card','Overall ratings")||
   !sharedProfileNav.includes("'../../analytics/manager-report-cards.html?manager='+encodeURIComponent(name)+'")||
   !sharedProfileNav.includes("a.href=href"))
 throw Error('Shared manager profile report-card deep links are missing');
for(const [slug,name] of Object.entries(managerRoutes)){
 const profile=fs.readFileSync('managers/'+slug+'/index.html','utf8');
 if(!profile.includes('manager-profile-tabs.mjs')||
    !profile.includes('<h1>'+name+'</h1>'))
  throw Error('Manager profile cannot mount its report-card link for '+name);
}
console.log('All 10 manager profiles mount manager-specific report-card deep links');

const auditHTML=fs.readFileSync('analytics/manager-decision-audit.html','utf8');
const auditJS=fs.readFileSync('assets/manager-decision-audit.mjs','utf8');
if(!auditHTML.includes('manager-decision-audit.mjs')||!fs.readFileSync('analytics/manager-report-cards.html','utf8').includes('manager-decision-audit.html'))throw Error('Decision audit not wired');
for(const source of ['draftProduction','legacyTradeResearch','waiverAwardEvidence'])if(!auditJS.includes("'"+source+"'"))throw Error('Decision audit source missing: '+source);
for(const rule of ["!x.keeper","x.year<=2025","String(x.confidence).startsWith('verified')","x.provisional===false","No qualifying evidence","no fallback values shown"])if(!auditJS.includes(rule))throw Error('Decision audit evidence guard missing: '+rule);
console.log('Decision audit source and certification guard PASS');

if(!auditHTML.includes('id="season"'))throw Error('Decision audit year selector unavailable');
for(const expected of ["const matchesYear=x=>","x.year<=2025&&matchesYear(x)","matchesYear(x)&&x.provisional===false",".filter(matchesYear)","for(const id of ['manager','type','season'])"])if(!auditJS.includes(expected))throw Error('Decision audit season filter not applied consistently: '+expected);
for(const file of ['v9_draft_engine.json','v9_trade_engine.json','waiver_award_candidates.json'])if(!auditHTML.includes('../data/'+file))throw Error('Decision audit provenance link missing: '+file);
console.log('Decision audit season filtering and source links PASS');

const annualHTML=fs.readFileSync('analytics/manager-annual-report-cards.html','utf8');
const annualJS=fs.readFileSync('assets/manager-annual-report-cards.mjs','utf8');
if(!annualHTML.includes('manager-annual-report-cards.mjs')||!fs.readFileSync('analytics/manager-report-cards.html','utf8').includes('manager-annual-report-cards.html'))throw Error('Annual report cards not integrated');
for(const source of ['seasonGuide','seasonEndings','espnBrackets','sleeperBrackets','draftProduction','legacyTradeResearch','waiverAwardEvidence','acquisitionSeasons','homeProjection'])if(!annualJS.includes("'"+source+"'"))throw Error('Annual report source missing '+source);
for(const rule of ["standing=guide[year].standings.find","year===home.year&&!guide[year].champion?'Season ongoing'","['Champion','Runner-up'].includes","x.provisional===false","!x.keeper","No scores are shown when source loading fails"])if(!annualJS.includes(rule))throw Error('Annual evidence rule missing '+rule);
console.log('Annual report card source and incomplete-season protections PASS');

for(const row of rows){if(row.evidence.gradedWeight!==row.availableWeight||row.evidence.ungradedWeight!==100-row.availableWeight||row.evidence.notAStatisticalConfidenceInterval!==true)throw Error('Report-card evidence coverage inconsistent '+row.name)}
const timelineHTML=fs.readFileSync('analytics/manager-performance-timeline.html','utf8'),timelineJS=fs.readFileSync('assets/manager-performance-timeline.mjs','utf8');
for(const expected of ['manager-performance-timeline.mjs','id="seasons"','not an overall manager skill rating','ESPN and Sleeper used different scoring formats'])if(!timelineHTML.toLowerCase().includes(expected.toLowerCase()))throw Error('Missing historical timeline guard '+expected);
for(const source of ['seasonGuide','seasonEndings','homeProjection','currentRosters'])if(!timelineJS.includes("'"+source+"'"))throw Error('Timeline missing source '+source);
if(!timelineJS.includes('record.w+.5*record.t')||!timelineJS.includes("year===home.year&&!guide[year].champion?'Ongoing")||!timelineJS.includes('No substitute scores displayed.'))throw Error('Timeline scoring and provisional-year guard missing');
console.log('Timeline and evidence coverage integrity PASS');

import {scoutingProfile} from '../assets/manager-scouting-profile.mjs';
for(const row of rows){const d=scoutingProfile(row);if(!d.headline||!d.limitations.includes('comprehensive waiver and legal start/sit evidence unavailable')||!d.evidence.includes('not an independent fantasy-expert certification'))throw Error('Unqualified scouting claims for '+row.name);}
const reportPage=fs.readFileSync('assets/manager-report-card-page.mjs','utf8');
if(!reportPage.includes("import {scoutingProfile}")||!reportPage.includes('Detailed scouting dossier')||!reportPage.includes('report-scouting-more')||!reportPage.includes('report-evidence-details'))throw Error('Nested scouting dossier integration missing');
console.log('Evidence-limited manager scouting dossiers PASS');

import {draftContext,tradeContext,managerDecisionSummary} from '../assets/manager-decision-context.mjs';
const matchedDrafts=draftContext(read('v9_draft_engine.json'));
const verifiedSides=tradeContext(read('v9_trade_engine.json'));
if(matchedDrafts.some(x=>x.keeper||x.year>2025)||verifiedSides.some(x=>x.provisional||!String(x.confidence).startsWith('verified')))throw Error('Decision context leaked uncertified records');
const synthetic=draftContext([{year:2023,round:3,position:'RB',manager:'Tom',surplus:20,keeper:false},{year:2023,round:3,position:'RB',manager:'Stew',surplus:10,keeper:false},{year:2023,round:3,position:'RB',manager:'Stilly',surplus:0,keeper:false}]);
if(synthetic[0].peerAdjusted!==15||synthetic[0].canonicalManager!=='Thommy')throw Error('Draft peer comparisons or canonical alias failed');
if(managerDecisionSummary('Thommy',synthetic,[]).avgPeerAdjusted!==15)throw Error('Manager cohort summary failed');
for(const name of ['Stilly','Stew','Thommy','Stover','Birch','Tony','Mitch','Kuhl','JMid','Scott']){
 const s=managerDecisionSummary(name,matchedDrafts,verifiedSides);
 if(s.comparablePicks>s.picks||s.tradesWithStarts>s.verifiedTradeSides)throw Error('Decision context coverage invalid '+name);
}
const contextPage=fs.readFileSync('assets/manager-decision-audit.mjs','utf8');
if(!contextPage.includes("from './manager-decision-context.mjs'")||!contextPage.includes('stats.avgPeerAdjusted'))throw Error('Matched draft/trade context not displayed');
console.log('Within-cohort draft and verified trade context PASS');

const benchmarkHTML=fs.readFileSync('analytics/manager-league-benchmarks.html','utf8');
const benchmarkJS=fs.readFileSync('assets/manager-league-benchmarks.mjs','utf8');
if(!benchmarkHTML.includes('manager-league-benchmarks.mjs')||!fs.readFileSync('analytics/manager-report-cards.html','utf8').includes('manager-league-benchmarks.html'))throw Error('League benchmark routes disconnected');
if(!benchmarkJS.includes('managerDecisionSummary')||!benchmarkJS.includes('draftContext(drafts)')||!benchmarkJS.includes('tradeContext(trades)'))throw Error('League benchmarks not derived from shared source models');
if(!benchmarkHTML.includes('not counting independent trade events')||!benchmarkHTML.includes('at least two other eligible picks'))throw Error('League comparison missing critical evidence caveat');
console.log('League manager benchmark source and methodology checks PASS');

import {tradeEvents,tradeManagerSummary} from '../assets/manager-trade-intelligence.mjs';
const eventGroups=tradeEvents(read('v9_trade_engine.json'));
const eventKeys=new Set(eventGroups.map(x=>x.key));
if(eventKeys.size!==eventGroups.length)throw Error('Trade event groups duplicated');
if(eventGroups.some(x=>!x.sides.length||x.sides.some(s=>s.provisional||!String(s.confidence).startsWith('verified'))))throw Error('Uncertified trade fragments included');
const syntheticTrades=tradeEvents({sides:[{year:2024,week:3,trade_id:'A',manager:'Tom',confidence:'verified',provisional:false,direct_edge:10,assets:['X']},{year:2024,week:3,trade_id:'A',manager:'Stew',confidence:'verified',provisional:false,direct_edge:-10,assets:['Y']},{year:2024,week:5,trade_id:'B',manager:'Tom',confidence:'verified',provisional:false,direct_edge:4},{year:2024,week:5,trade_id:'B',manager:'Stilly',confidence:'partial',provisional:false,direct_edge:-4}]});
if(syntheticTrades.length!==2||!syntheticTrades.find(x=>x.tradeId==='A').complete||syntheticTrades.find(x=>x.tradeId==='B').complete)throw Error('Trade grouping/completeness test failed');
if(tradeManagerSummary(syntheticTrades,'Thommy').certifiedEvents!==2)throw Error('Tom identity reconciliation failed');
if(!fs.readFileSync('analytics/manager-report-cards.html','utf8').includes('manager-trade-intelligence.html'))throw Error('Trade intelligence link missing');
if(!fs.readFileSync('analytics/manager-trade-intelligence.html','utf8').includes('manager-trade-intelligence-page.mjs'))throw Error('Trade explorer source disconnected');
console.log('Certified trade event grouping and provenance PASS');

const lineagePage=fs.readFileSync('assets/manager-trade-intelligence-page.mjs','utf8');
const lineageHTML=fs.readFileSync('analytics/manager-trade-intelligence.html','utf8');
const lineageSource=read('trade_lineage_v2.json');
if(!Array.isArray(lineageSource.chains)||!lineageSource.chains.length)throw Error('Trade-lineage archive missing');
const sharedLeagueSources=fs.readFileSync('assets/league-data.mjs','utf8');
if(!lineagePage.includes("from './league-data.mjs'")||!lineagePage.includes("loadLeagueData('tradeLineage')")||!sharedLeagueSources.includes("tradeLineage:'trade_lineage_v2.json'")||!lineagePage.includes("e.transfer_confidence")||!lineagePage.includes('not proof of uninterrupted ownership'))throw Error('Trade lineage provenance and caution disconnected');
if(!lineageHTML.includes('id="asset-query"')||!lineageHTML.includes('id="lineage"'))throw Error('Trade lineage search UI missing');
console.log('Trade lineage archive and source confidence presentation PASS');

import {tradeImpactReadiness,aggregateTradeImpactReadiness} from '../assets/manager-trade-impact-readiness.mjs';
const tradeGate=read('war_2025_coverage_gates.json');
if(tradeGate.summary.starterCoveredWeeks!==14||tradeGate.summary.benchCoveredWeeks!==2||tradeGate.summary.replacementReadyWeeks!==0)throw Error('Roster source readiness changed; re-audit');
const gateTest=tradeImpactReadiness({year:2025,week:1,sides:[{direct_edge:25}]},tradeGate);
if(!gateTest.weeklyStartersVerified||!gateTest.benchSnapshotAvailable||gateTest.causalTradeWarReady||gateTest.decisionQualityReady)throw Error('Week 1 roster gate incorrectly certifies causal outcome');
const missingWeek=tradeImpactReadiness({year:2025,week:2,sides:[]},tradeGate);
if(missingWeek.benchSnapshotAvailable||missingWeek.causalTradeWarReady)throw Error('Week 2 non-snapshot incorrectly certified');
const aggregateGate=aggregateTradeImpactReadiness(eventGroups,tradeGate);
if(aggregateGate.certifiedCausalWar!==0||aggregateGate.certifiedExAnteDecisionGrades!==0)throw Error('Trade WAR published without ownership/availability evidence');
const impactPage=fs.readFileSync('assets/manager-trade-intelligence-page.mjs','utf8');
if(!impactPage.includes("loadLeagueData('tradeCoverage')")||!sharedLeagueSources.includes("tradeCoverage:'war_2025_coverage_gates.json'")||!impactPage.includes('certifiedCausalWar'))throw Error('Trade impact readiness not connected');
console.log('Historical trade impact eligibility gate PASS');

const lineupResearchHTML=fs.readFileSync('analytics/manager-lineup-research.html','utf8');
const lineupResearchJS=fs.readFileSync('assets/manager-lineup-research-page.mjs','utf8');
if(!lineupResearchHTML.includes('manager-lineup-research-page.mjs')||!lineupResearchHTML.includes('rather than a certified manager-skill grade'))throw Error('Lineup pilot missing provenance warning');
if(!lineupResearchJS.includes('loadWeeklyRosterEvidence(year,week)')||!lineupResearchJS.includes('evaluate(r)')||!sharedLeagueSources.includes('export function loadWeeklyRosterEvidence(year,week)')||!sharedLeagueSources.includes('sleeper_roster_snapshots_')||!sharedLeagueSources.includes('war_rosters_2025_week'))throw Error('Lineup research shared source linkage missing');
if(!fs.readFileSync('analytics/manager-report-cards.html','utf8').includes('manager-lineup-research.html'))throw Error('Lineup research navigation missing');
console.log('Six-season lineup research page provenance and navigation PASS');

const lineup2026=fs.readFileSync('assets/manager-lineup-research-page.mjs','utf8');
const lineup2026Html=fs.readFileSync('analytics/manager-lineup-research.html','utf8');
const completed2026=read('fellas-central-player-starts-v1.json').coverage.throughWeek;
if(!Number.isInteger(completed2026)||completed2026<8||completed2026>14||
 !lineup2026.includes('current2026Weeks=count')||
 !lineup2026.includes("if(count>=9&&Date.now()<Date.parse('2026-11-10T06:00:00Z'))")||
 !lineup2026Html.includes('2026 (Weeks 1–'+completed2026+')'))
 throw Error('2026 Start/Sit must follow validated completed-week archive and preserve Week 9 finality guard');
if(completed2026===8&&(!lineup2026.includes("'92.4'")||!lineup2026.includes("'83.1'")))
 throw Error('Frozen Sleeper Week 8 screenshot benchmarks missing');
await import('./test-lineup-review.mjs');
await import('./check-hub.mjs');
const scott2026=JSON.parse(fs.readFileSync('data-integrity/2026-week7-scott-score-discrepancy.json','utf8'));
if(scott2026.status!=='resolved_provider_confirmed_canonical_corrected'||scott2026.rosterPoints!==scott2026.canonicalMatchupPoints)throw Error('Unexpected Scott source reconciliation status');
console.log('2026 Start/Sit research disclosure and reconciled score PASS');

// Deduplicated pickup coverage is descriptive, never scored as waiver skill.
const acquisitionCoverage=JSON.parse(fs.readFileSync('data/manager_acquisition_distinct_v1.json','utf8'));
const acquisitionRaw=JSON.parse(fs.readFileSync('data/manager_acquisition_coverage_v1.json','utf8'));
const distinctTotal=acquisitionCoverage.byManager.reduce((s,r)=>s+r.distinctSeasonPlayerAcquisitions,0);
const repeatedTotal=acquisitionCoverage.byManager.reduce((s,r)=>s+r.reacquisitions,0);
const observedTotal=acquisitionRaw.byManager.reduce((s,r)=>s+r.recordedAcquiredPlayers,0);
if(distinctTotal!==1472||repeatedTotal!==158||observedTotal!==1630||distinctTotal+repeatedTotal!==observedTotal)throw Error('Acquisition deduplication coverage mismatch');
const ui=fs.readFileSync('assets/manager-report-card-page.mjs','utf8');
if(!ui.includes("'acquisitionSeasons'")||!ui.includes('reportAcquisitionTotals(pickupSeasons)')||!ui.includes('distinctSeasonPlayerAcquisitions')||!ui.includes('withRecordedLaterStart')||!ui.includes('not a FAAB skill grade')||!ui.includes('never started is not automatically a bad pickup'))throw Error('KISS pickup usage evidence or no-skill-grade disclosure missing');
// Independently verify the live adapter against the complete central source, not stale W8 totals.
const {reportAcquisitionTotals,reportFaabTotals}=await import('../assets/report-card-central-evidence.mjs');
const currentAcquisitions=read('fellas-central-manager-acquisition-seasons-v1.json'),currentClaims=read('fellas-central-waiver-receipts-v1.json');
const liveAcquisitions=reportAcquisitionTotals(currentAcquisitions);
for(const row of liveAcquisitions.byManager){const annual=currentAcquisitions.rows.filter(r=>r.manager===row.manager);for(const [a,b] of [['distinctSeasonPlayerAcquisitions','distinctPlayerAdds'],['withRecordedLaterStart','withLaterRecordedStarts'],['reacquisitions','repeatedEventRows']])if(row[a]!==annual.reduce((n,r)=>n+r[b],0))throw Error('Central acquisition adapter mismatch '+row.manager);}
const liveFaab=reportFaabTotals(currentClaims),legacyFaab=JSON.parse(fs.readFileSync('data-integrity/faab-manager-spend-research-v1.json','utf8'));
for(const row of legacyFaab.managerSeasons.filter(r=>r.year<2026)){const actual=liveFaab.managerSeasons.find(r=>r.year===row.year&&r.manager===row.manager);if(!actual||Object.keys(row).some(k=>row[k]!==actual[k]))throw Error('Historical FAAB adapter mismatch '+row.year+' '+row.manager);}
const sameWeek=JSON.parse(fs.readFileSync('data-integrity/ACQUISITION_SAME_WEEK_AMBIGUITIES_2020_2026.json','utf8'));
if(sameWeek.sameWeekRepeatGroups!==7||sameWeek.additionalSameWeekEventRows!==8||sameWeek.cases.some(x=>x.recordedEvents<2))throw Error('Same-week duplicate acquisition event coverage unexpected');
// Three visible examples per manager are selected from confirmed later starts.
// They must never be labeled comprehensive or as replacement-value skill.
const notable=JSON.parse(fs.readFileSync('data/waiver_award_candidates.json','utf8'));
for(const manager of ['Stilly','Stew','Thommy','Stover','Birch','Tony','Mitch','Kuhl','JMid','Scott']){
 const key=manager==='Thommy'?'Tom':manager;
 const samples=notable.managers[key];
 if(!Array.isArray(samples)||samples.filter(x=>x.manager===key&&
  Number.isInteger(x.starts)&&x.starts>0&&Number.isFinite(x.points)).length<3)
  throw Error('Insufficient verified pickup highlights for '+manager);
}
if(!ui.includes('notablePickups(x.name)')||!ui.includes('Not all pickups')||
 !ui.includes('Not a FAAB skill grade')||!ui.includes('lineup pts')||
 !ui.includes('pickup-facts')||!ui.includes('pickup-cost'))
 throw Error('Report cards missing compact source-backed pickup highlights or limitations');
// Exact completed player receipt matching is required before classification.
if(!ui.includes("t.status==='complete'")||
 !ui.includes("(t.added??[]).some(p=>p.name===player)")||
 !ui.includes("pickupCostLabel(hits[0])")||
 !ui.includes("details.addEventListener('toggle'"))
 throw Error('Pickup cost must use exact successful provider receipt');
const costSource=fs.readFileSync('assets/pickup-cost-label.mjs','utf8');
for(const claim of ["receipt.type==='add'&&receipt.faabBid===null",
 "receipt.type==='waiver'&&Number.isSafeInteger(receipt.faabBid)&&receipt.faabBid>=0",
 'Free agent (after waivers)','FAAB · Waiver claim','N/A (incomplete bid evidence)'])
 if(!costSource.includes(claim))throw Error('Missing free-agent/waiver distinction: '+claim);
console.log('Recorded pickup evidence deduplicated and not misrepresented as skill PASS');
console.log('Same-week duplicate-acquisition event caveats PASS');

const annualAcquisitions=JSON.parse(fs.readFileSync('data/manager_acquisition_by_season_v1.json','utf8'));
if(annualAcquisitions.rows.length!==70||annualAcquisitions.rows.reduce((s,x)=>s+x.distinctPlayerAdds,0)!==1472||annualAcquisitions.rows.some(x=>x.withLaterRecordedStarts>x.distinctPlayerAdds))throw Error('Annual acquisition evidence coverage inconsistent');
const annualUI=fs.readFileSync('assets/manager-annual-report-cards.mjs','utf8');
if(!annualUI.includes("'acquisitionSeasons'")||!annualUI.includes('Distinct recorded pickups'))throw Error('Annual report cards missing deduplicated acquisition evidence');
console.log('Annual acquisition evidence and manager views PASS');

// Recovered benches and certified, legal lineup alternatives are distinct evidence tiers.
const rosterAudit=JSON.parse(fs.readFileSync('data-integrity/ROSTER_COVERAGE_RECONCILIATION_2025.json','utf8'));
if(rosterAudit.coverage.weeks!==14||rosterAudit.coverage.teamWeeksWithBench!==140||rosterAudit.coverage.benchPlayerRows!==923||rosterAudit.coverage.verifiedReserveTaxiClassifierRows!==0)throw Error('2025 observational roster coverage drift');
const faabLegacy=JSON.parse(fs.readFileSync('data-integrity/faab-legacy-claim-verification-v1.json','utf8'));
if(faabLegacy.cases.length!==16||faabLegacy.cases.some(x=>x.bidVerified!==true||x.outcomeGradeVerified!==false))throw Error('FAAB source evidence qualification drift');
for(const page of ['labs/faab.html','labs/faab/index.html']){
 const html=fs.readFileSync(page,'utf8');
 const modern=page.endsWith('/index.html');
 const bidLabel=modern?'Historical bids, with editorial evaluations':'BID PRICES VERIFIED · OUTCOME RATINGS EDITORIAL';
 const priceContext=modern?'All 16 displayed bid prices are matched to recorded Sleeper transactions.':'All 16 displayed FAAB prices';
 if(!html.includes(bidLabel)||!html.includes(priceContext)||!html.includes('editorial opinions')||html.includes('ARCHIVAL CLAIMS NOT VERIFIED'))throw Error('FAAB archive bid/grade provenance disclosure mismatch: '+page);
 const sourceLink=(page.endsWith('/index.html')?'../../':'../')+'data-integrity/faab-legacy-claim-verification-v1.json';
 if(!html.includes('href="'+sourceLink+'"'))throw Error('FAAB archive missing source evidence link: '+page);
}
console.log('FAAB archive provenance and 2025 roster observation-vs-certification guard PASS');

// Verify all yearly acquisition schemas expose no bid price fields; never certify FAAB without receipts.
for(let year=2020;year<=2026;year++){
 const data=JSON.parse(fs.readFileSync('data/acquisitions_'+year+'.json','utf8'));
 const events=data.weeks.flatMap(week=>week.tx||[]);
 if(events.some(event=>!event.id||!Array.isArray(event.teamIds)||!Array.isArray(event.players)))throw Error('Missing acquisition event provenance '+year);
 const bidEvents=events.filter(event=>Object.keys(event).some(key=>/^(faab|bid|waiver_bid|waiverBid|amount|cost|price)$/i.test(key)));
 if(bidEvents.length)throw Error('New FAAB pricing evidence detected for '+year+'; reconcile against archival claims and update audit');
}
const historicalLineupScript=fs.readFileSync('scripts/analyze-six-season-lineups.mjs','utf8');
if(!historicalLineupScript.includes("rows.length!==830")||!historicalLineupScript.includes('Not ex-ante skill'))throw Error('Six-season lineup research must retain coverage and non-skill disclosure');
console.log('Annual acquisition FAAB schema and historical lineup evidence guard PASS');

const lineupPage=fs.readFileSync('analytics/manager-lineup-research.html','utf8');
const lineupSource=fs.readFileSync('assets/manager-lineup-research-page.mjs','utf8');
if(!lineupPage.includes('value="all"')||!lineupPage.includes('Completed seasons (2020–2025)')||!lineupSource.includes("selected==='all'?[2020,2021,2022,2023,2024,2025]")||!lineupSource.includes("dillionpanthers15:'Stover'"))throw Error('Six-season canonical manager lineup coverage missing');
if(!lineupSource.includes("if(!name)throw Error('Unmapped historical owner"))throw Error('Historical manager mapping must fail closed');
console.log('Six-season canonical manager lineup coverage UI PASS');

const lineupExclusions=fs.readFileSync('assets/manager-lineup-research-page.mjs','utf8')+fs.readFileSync('assets/lineup-review.mjs','utf8');
for(const reason of ['Duplicate player IDs','Nonstandard starter position','Starter-score mismatch','No feasible lineup under assumed slots','Optimizer below observed score'])if(!lineupExclusions.includes(reason))throw Error('Lineup exclusion reason missing '+reason);
if(!lineupExclusions.includes('exclusionReasons.set'))throw Error('Lineup research exclusions must be aggregated');
console.log('Lineup research exclusion reason disclosures PASS');

// Execute the deterministic complete-archive diagnostic during canonical validation.
const {execFileSync}=await import('node:child_process');
execFileSync(process.execPath,['scripts/audit-lineup-exclusion-reasons.mjs'],{stdio:'pipe'});
const audit=JSON.parse(fs.readFileSync('data-integrity/lineup-source-exclusion-audit-2020-2025.json','utf8'));
if(audit.totalTeamWeeks!==830||audit.bySeason.length!==6||audit.bySeason.reduce((s,x)=>s+x.teamWeeks,0)!==830)throw Error('Incomplete lineup-source diagnostic');
console.log('Complete six-season lineup source exclusions audit PASS',JSON.stringify(audit.counts));

// Every title is also a championship-game appearance; runner-up is not synonymous with finals.
for(const row of rows){
 if(row.coverage.championshipGameAppearances!==row.coverage.verifiedChampionships+row.coverage.verifiedRunnersUp)throw Error('Finalist count excludes a title for '+row.name);
}
const stover=rows.find(x=>x.name==='Stover');
if(!stover||stover.coverage.verifiedChampionships!==1||stover.coverage.championshipGameAppearances<1)throw Error('Stover 2022 title missing from finals appearances');
const bracket2022=read('verified_sleeper_playoff_brackets_2020_2025.json').seasons.find(s=>s.year===2022);
if(bracket2022.champion!=='Stover'||!bracket2022.finalists.includes('Stover'))throw Error('Stover 2022 championship bracket evidence changed');
console.log('Championship-game appearances include wins and runner-up finishes PASS');
