// Enforce completed consumer migrations without banning legitimate evidence or archival research.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>fs.readFileSync(p,'utf8');
const hub=read('assets/league-data.mjs');
const required={
 'analytics/scoring-consistency.html':['matchups','seasonGuide'],
 'analytics/schedule-draw-all-play.html':['matchups','seasonGuide'],
 'analytics/regular-season-close-calls.html':['matchups','seasonGuide'],
 'analytics/sportscenter.html':['matchups','seasonGuide'],
 'assets/manager-encyclopedia.js':['waiverAwardEvidence','legacyTradeResearch','tradeRankingResearch'],
 'assets/franchise-legends.js':['franchisePlayerLegends','franchiseMountRushmore','warResearchLeaderboard'],
 'assets/manager-trophy-cases.js':['statisticalAwards','biographyEvidence','archivedTrophyCases'],
 'assets/manager-report-card-page.mjs':['draftProduction','legacyTradeResearch','careerCore','ratingLuckEvidence','waiverAwardEvidence','seasonEndings','sleeperBrackets','seasonGuide','espnBrackets','finalPlacements','keeperResearch2025','managerDraftTradeEvidence','keeperResearch2026','acquisitionSeasons','lineupHistory','waiverReceipts','startSitResearch'],
 'seasons/unified-record-book.html':['matchups'],
 'seasons/weekly-matchup-archive.html':['matchups','seasonGuide'],
 'assets/manager-verified-season-endings.js':['seasonEndings'],
 'hall/playoff-heroes.html':['championshipBoxscores','playoffBrackets'],
 'analytics/awards.html':['statisticalAwards'],
 'seasons/historical-awards.html':['statisticalAwards','espnPunishmentAwards','placementReceipts'],
 'analytics/awards-show.html':['statisticalAwards','archivedAnnualAwards','espnPunishmentAwards','placementReceipts'],
 'assets/faab-receipts-page.mjs':['waiverReceipts'],
 'seasons/espn-draft-history.html':['espnDraftBoards'],
 'assets/manager-rivalry-resume.js':['matchups'],
 'assets/manager-h2h-explorer.js':['matchups'],
 'assets/manager-season-history.js':['seasonEndings','careerCore'],
 'assets/central-brutal.mjs':['brutalRecords'],
 'assets/central-heartbreak.mjs':['heartbreakRecords'],
 'assets/central-matchup-extremes.mjs':['highestMatchups','lowestMatchups'],
 'assets/manager-historical-records.js':['careerDetail'],
 'assets/opponent-average-record.mjs':['scheduleIntelligence'],
 'assets/schedule-matrix.js':['scheduleIntelligence'],
 'assets/alternate-history-what-if.js':['scheduleIntelligence'],
 'assets/schedule-superlatives.js':['scheduleIntelligence'],
 'assets/all-time-luck.js':['ratingLuckEvidence','homeProjection'],
 'assets/luck-performance-chart.mjs':['luckPerformance'],
 'assets/manager-schedule-luck.mjs':['scheduleLuck','luckPerformance'],
 'assets/manager-luck-performance.mjs':['luckPerformance'],
 'assets/manager-annual-report-cards.mjs':['seasonGuide','seasonEndings','espnBrackets','sleeperBrackets','draftProduction','legacyTradeResearch','waiverAwardEvidence','acquisitionSeasons','homeProjection'],
 'assets/manager-decision-audit.mjs':['draftProduction','legacyTradeResearch','waiverAwardEvidence'],
 'assets/manager-season-evidence.mjs':['seasonEndings','acquisitionSeasons','keeperResearch2025','keeperResearch2026','managerDraftTradeEvidence'],
 'assets/manager-franchise-legends-v46.mjs':['careerCore','matchups','seasonGuide','seasonEndings'],
 'assets/legends-library-v46.mjs':['careerCore','matchups','seasonGuide','seasonEndings'],
 'assets/manager-championship-stories.mjs':['championshipStories','seasonGuide','matchups','playoffBrackets','espnBrackets','sleeperBrackets'],
 'hall/championship-stories.html':['championshipStories','seasonGuide','matchups','playoffBrackets','championshipBoxscores','espnBrackets','sleeperBrackets'],
 'assets/manager-profile-madden.mjs':['seasonGuide','careerCore','ratingLuckEvidence','seasonEndings','espnBrackets','sleeperBrackets','matchups'],
 'assets/manager-madden-cards.mjs':['seasonGuide','careerCore','ratingLuckEvidence','seasonEndings','espnBrackets','sleeperBrackets','draftProduction','legacyTradeResearch','waiverAwardEvidence','matchups'],
 'assets/home-manager-cards.mjs':['seasonGuide','careerCore','ratingLuckEvidence','seasonEndings','espnBrackets','sleeperBrackets'],
 'assets/fellas-rating-page.mjs':['seasonGuide','careerCore','ratingLuckEvidence','seasonEndings','espnBrackets','sleeperBrackets'],
 'assets/manager-dashboard-v42.mjs':['careerCore','seasonGuide','playoffRace','matchups'],
 'assets/manager-franchise-timeline-v43.mjs':['careerCore','seasonGuide','seasonEndings'],
 'assets/manager-rivalry-intelligence-v44.mjs':['careerCore','matchups','frontOffice','espnBrackets','sleeperBrackets'],
 'assets/manager-performance-timeline.mjs':['seasonGuide','seasonEndings','homeProjection','currentRosters'],
 'assets/central-fortune.mjs':['scheduleLuck'],
 'assets/current-advanced-metrics.mjs':['weeklyMatchups','seasonGuide'],
 'assets/expanded-records.mjs':['expandedRecords','finalPlacements'],
 'assets/placement-statistics-ui.mjs':['sleeperPlacements','placementReceipts','finalPlacements'],
 'assets/verified-sleeper-placement-ui.mjs':['placementReceipts'],
 'assets/manager-playoff-resume.mjs':['espnBrackets','sleeperBrackets','placementReceipts','finalPlacements'],
 'analytics/records.html':['matchups','careerRecords','seasonGuide','draftProduction','trades','recordWatch'],
 'analytics/records-archive.html':['matchups','careerRecords','seasonGuide'],
 'assets/legacy-resume.js':['legacyEditorial','biographyEvidence'],
 'assets/manager-personal-records-v45.mjs':['careerCore','matchups','careerRecords','seasonGuide'],
 'assets/manager-profile-tabs.mjs':['careerRecords','seasonGuide'],
 'assets/manager-record-ownership.mjs':['careerRecords','seasonGuide'],
 'assets/manager-weekly-game-log.js':['matchups','careerCore'],
 'assets/canonical-manager-record.js':['careerCore'],
 'analytics/trade-museum.html':['trades','tradeGrades','keeperOwnership'],
 'assets/rivalry-archive-v3.js':['matchups','playoffBrackets','trades'],
 'analytics/keeper-tracker.html':['keeperTracker','keeperRules','keeperOwnership']
};
const retired=/manager_record_books_2016_2026\.json|career_core_generated\.json|unified_record_book_2016_2026\.json|manager_legacy_resumes\.json|fellas-central-(?:career|matchups|season-guide)-v1\.json|fellas-trade-museum-data\.js/;
for(const [file,keys] of Object.entries(required)){
 const s=read(file);
 assert(s.includes('league-data.mjs'),file+' must use shared access');
 for(const key of keys){assert(s.includes("'"+key+"'")||s.includes('"'+key+'"'),file+' missing '+key);assert(hub.includes(key+':')||key==='scheduleIntelligence'&&hub.includes("key==='scheduleIntelligence'")&&hub.includes('buildScheduleIntelligence(ledger,guide)')||key==='ratingLuckEvidence'&&hub.includes("key==='ratingLuckEvidence'")&&hub.includes('deriveRatingLuck(ledger,career)')||key==='biographyEvidence'&&hub.includes("key==='biographyEvidence'")&&hub.includes('buildBiographyEvidence(...args)'),key+' not registered');}
 assert(!retired.test(s),file+' reintroduced direct statistical dependency');
 if(['assets/central-fortune.mjs','assets/current-advanced-metrics.mjs','assets/expanded-records.mjs','assets/placement-statistics-ui.mjs','assets/verified-sleeper-placement-ui.mjs','assets/manager-playoff-resume.mjs'].includes(file))assert(!/\bfetch\s*\(/.test(s),file+' bypassed the shared loader');
}
assert(!read('analytics/records.html').includes('id="book-data"'));
assert(!read('analytics/records-archive.html').includes('id="records-data"'));
assert(!read('analytics/trade-museum.html').includes('id="archive-data"'));
assert(hub.includes("careerCore:'fellas-central-career-v1.json'")&&hub.includes("careerRecords:'fellas-central-career-v1.json'"));
console.log('PASS: '+Object.keys(required).length+' migrated consumers guarded against retired direct statistics sources');
