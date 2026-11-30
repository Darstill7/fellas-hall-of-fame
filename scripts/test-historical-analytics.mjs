import fs from 'node:fs';
import assert from 'node:assert/strict';
import {deriveHistoricalAnalytics} from '../assets/historical-analytics.mjs';
import {buildScheduleIntelligence} from '../assets/schedule-intelligence.mjs';
const read=p=>JSON.parse(fs.readFileSync('data/'+p,'utf8'));
const ledger=read('fellas-central-matchups-v1.json'),guide=read('fellas-central-season-guide-v1.json');
const d=deriveHistoricalAnalytics(ledger,guide),schedule=buildScheduleIntelligence(ledger,guide);
assert.equal(d.coverage.regular,ledger.games.filter(g=>g.stage==='regular').length);
for(const row of d.all.mostAboveExpectation){const s=schedule.years[row.year].stats.find(x=>x.manager===row.manager);assert.ok(Math.abs(s.expectedWins-row.expectedWins)<1e-9);assert.ok(Math.abs(s.luck-row.scheduleDrawSurplus)<1e-9);}
for(const key of ['closestGames','highestScoringLosses','lowestScoringWins','largestMargins']){assert.equal(d.completedSeason[key].length,d.coverage.completedDecided);for(const r of d.completedSeason[key]){const g=ledger.games.find(x=>x.id===r.matchupId);assert.equal(g.stage,'regular');assert.ok(guide[r.year].champion);assert.ok(r.margin>0);}}
for(const r of d.runner){const peers=ledger.games.filter(g=>g.year===r.year&&g.week===r.week&&g.stage==='regular').flatMap(g=>[g.homeScore,g.awayScore]);assert.equal(peers.filter(p=>p>r.managerPoints).length,1);assert.ok(r.opponentPoints>r.managerPoints);}
assert.equal(d.seasons.find(r=>r.year===2024&&r.manager==='JMid').bestStrictlyOver100.length,13);
assert.equal(d.seasons.find(r=>r.year===2025&&r.manager==='Mitch').bestAtLeast105.length,12);
const rivalry=d.rivalries.find(r=>r.a==='Stew'&&r.b==='Stilly');const actual=ledger.games.filter(g=>g.stage==='regular'&&[g.home,g.away].includes('Stew')&&[g.home,g.away].includes('Stilly'));assert.equal(rivalry.played,actual.length);
const broken=structuredClone(ledger);broken.games.splice(broken.games.findIndex(g=>g.stage==='regular'),1);assert.throws(()=>deriveHistoricalAnalytics(broken,guide),/Incomplete paired week/);
console.log('PASS: historical analytics reconcile with shared weekly calculations and verified matchup receipts');
