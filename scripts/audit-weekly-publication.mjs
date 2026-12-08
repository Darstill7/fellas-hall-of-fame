import {verifyMuseumProjection} from './verify-central-museum-projection.mjs';
// Audit what the public site can actually show after a weekly Sleeper review.
// This is a READ-ONLY report: it never changes, certifies or publishes league results.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = path => JSON.parse(fs.readFileSync(path,'utf8'));
const games = read('data/unified_record_book_2016_2026.json').games.filter(
  x => x.year === 2026 && x.stage === 'regular'
);
const canonicalWeek = Math.max(0,...games.map(x=>x.week));
const race = read('data/playoff_race_v1.json');
const museum = verifyMuseumProjection();
const museumHTML = fs.readFileSync('analytics/trade-museum.html','utf8');
const raceHTML = fs.readFileSync('analytics/playoff-race.html','utf8');
assert.ok(raceHTML.includes("loadLeagueData('playoffRace')") && fs.readFileSync("assets/league-data.mjs","utf8").includes("playoffRace:'playoff_race_v1.json'"),'Playoff Race must fetch the canonical projection file');
assert.ok(museumHTML.includes('id="tm-audit-cutoff"') && museumHTML.includes('latest2026Trade'),'Trade Museum must display its actual audited cutoff');
for(let week=1;week<=canonicalWeek;week++) {
  assert.equal(games.filter(g=>g.week===week).length,5,'Canonical week '+week+' is incomplete');
}
const museum2026 = museum.filter(t=>t.year===2026);
const scoreWeeks= museum2026.map(t=>t.scoring_through_week);
const tradeStarterScoringWeek=scoreWeeks.length>0&&scoreWeeks.every(w=>Number.isInteger(w)&&w>=1&&w<=14)
 ? Math.min(...scoreWeeks):null;
const newestTrade = museum2026.map(t=>t.date).sort().at(-1)||null;
const latestTradeWeek = Math.max(0,...museum2026.map(t=>Number(t.week)||0));
const raceWeek = Number(race.verified_through_week);
const expectedArg = process.argv.find(a=>a.startsWith('--expected-week='));
const expectedWeek = expectedArg ? Number(expectedArg.split('=')[1]) : null;
if(expectedArg && (!Number.isInteger(expectedWeek)||expectedWeek<1||expectedWeek>14))
 throw Error('Expected week must be an integer from 1 to 14');
const failures = [],warnings = [];
const tx=read('data-integrity/keeper-2026-transaction-source-v1.json');
const locked=read('data/trade_receipts_locked_2020_2026_v1.json').rows.filter(t=>t.year===2026);
const observedWeeks=new Set(tx.coverage.map(r=>r.week));
const missingWeeks=Array.from({length:canonicalWeek},(_,i)=>i+1).filter(w=>!observedWeeks.has(w));
if(missingWeeks.length)failures.push('Missing reviewed transaction coverage: '+missingWeeks.join(', '));
const lockedIds=new Set(locked.map(t=>t.id));
const cashIds=new Set(read('data/trade_receipts_locked_2020_2026_v1.json').cashOnlyTransfers.map(t=>t.id));
const unexpected=tx.rows.filter(t=>t.type==='trade'&&t.week<=canonicalWeek&&!lockedIds.has(t.id)&&!cashIds.has(t.id));
if(unexpected.length)failures.push('Unreconciled completed trades: '+unexpected.map(t=>t.id).join(', '));
if(raceWeek!==canonicalWeek)failures.push('Playoff Race Week '+raceWeek+' does not match approved canonical Week '+canonicalWeek);
if(expectedWeek!==null && canonicalWeek<expectedWeek)failures.push(
 'Approved canonical Week '+canonicalWeek+' trails the externally verified finalized Week '+expectedWeek
);
if(tradeStarterScoringWeek!==canonicalWeek)failures.push('Central trade attribution cutoff '+tradeStarterScoringWeek+' does not match canonical Week '+canonicalWeek);
warnings.push('Central trade starter production is attributed regular-season scoring through the reviewed cutoff, not live in-game totals.');
const report = {
  auditedAt: new Date().toISOString(),
  canonicalWeek,
  canonicalGames: games.length,
  playoffRaceWeek: raceWeek,
  tradeMuseum: {totalReceipts:museum.length,receipts2026:museum2026.length,latestListed2026TradeDate:newestTrade,latestListed2026TradeWeek:latestTradeWeek,scoringCutoffWeek2026:tradeStarterScoringWeek,transactionCoverageThroughWeek:missingWeeks.length?missingWeeks[0]-1:canonicalWeek,scoring:'central-attributed-regular-season'},
  expectedVerifiedWeek:expectedWeek,
  failures,warnings,
  publicationReady:failures.length===0
};
console.log(JSON.stringify(report,null,2));
if(process.env.GITHUB_STEP_SUMMARY){
 const lines = [
  '## Fellas weekly publication audit',
  '| Surface | Approved data |',
  '| --- | --- |',
  '| Canonical matchups | Week '+canonicalWeek+' ('+games.length+' games) |',
  '| Playoff Race | Week '+raceWeek+' |',
  '| Trade Museum | Last 2026 trade '+(newestTrade||'not established')+'; Week '+latestTradeWeek+'; 2026 starter-point audit through Week '+(tradeStarterScoringWeek??'unverified')+' |',
  '',
  ...failures.map(x=>'**FAIL:** '+x),
  ...warnings.map(x=>'**REVIEW:** '+x),
  '',
  'Trade receipts are immutable; central attributed scoring regenerates each reviewed week. Staged Sleeper results are not published until reviewed and merged.'
 ];
 fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');
}
if(failures.length)process.exitCode=1;
// Fail closed on stale scoring or missing transaction coverage.
