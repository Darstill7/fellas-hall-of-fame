import assert from 'node:assert/strict';
import {letter,buildCandidates,aggregateCandidates,buildHeadToHead,buildBangers,attachCashScenarios,buildSeasonManagerCandidates,buildCandidateReview} from '../platform/trade-grade-candidates.mjs';
const row={year:2025,id:'x',manager:'A',kind:'player-trade',transactionWeek:4,throughWeek:14,issues:[],incoming:[{name:'X'}],outgoing:[{name:'Y'}],starts:1,points:20,utility:10,exposure:2,assets:[{observed:[{week:5,points:20,baseline:10}],boundaries:[]}],keeperRetention:[{playerId:'1'}],netFaab:0,unresolvedBoundaryStarts:0};
const rows=buildCandidates([row,{...row,manager:'B',keeperRetention:[]}]);assert.equal(rows[0].keeperBonus,2);assert.equal(rows[1].keeperBonus,0);assert.equal(rows[0].candidate.score,Math.round((rows[1].candidate.score+2)*100)/100);assert.equal(rows[0].officialGrade,null);assert.equal(aggregateCandidates(rows).length,2);assert.equal(letter(97),'A+');assert.equal(letter(59),'F');
assert.equal(buildCandidates([{...row,kind:'player-for-FAAB'},{...row,manager:'B'}])[0].candidate,null);
console.log('PASS: grade anchors, retention bonus, aggregation and FAAB exclusion');

const three=buildCandidates([row,{...row,manager:'B',keeperRetention:[]},{...row,manager:'C',keeperRetention:[]}]);assert.equal(buildHeadToHead(three).length,6);assert(buildHeadToHead(three).every(p=>p.count===1&&p.events[0].multiTeam));assert.equal(buildBangers(three).length,1);assert(buildBangers(three)[0].reasons.includes('Multi-manager deal'));

const cash=attachCashScenarios([{...row,kind:'player-for-FAAB',netFaab:-5,explanation:'Cash.'}],[{id:'x',buyer:'A',seller:'B',faab:5,sensitivity:[0,1,2,4].map(n=>({manager:'A',assumedUtilityPerFaab:n,score:70+n,grade:'C-'}))}]);assert.equal(cash[0].cashScenario.rankingEligible,false);assert.equal(cash[0].cashScenario.scenarios.length,4);assert.equal(buildSeasonManagerCandidates(three).length,3);assert.equal(buildCandidateReview(three).rows.length,3);

// Known zero net compensation must not generate hypothetical asset uncertainty.
assert.equal(rows[0].assetSensitivity[0],rows[0].assetSensitivity[1]);
const unknown=buildCandidates([{...row,netFaab:10},{...row,manager:'B',netFaab:-10}]);assert(unknown[0].assetSensitivity[0]<unknown[0].assetSensitivity[1]);
assert.equal(unknown[0].assetBasis,'UNCERTAIN_COMPENSATION');
assert(rows[0].postseasonSensitivity[0]<=rows[0].postseasonSensitivity[1]);

assert(buildBangers(three,{featuredIds:['x']})[0].rating>=4);
assert(buildBangers(three,{headlineIds:['x']})[0].reasons.includes('Documented championship trade headline'));
assert(rows[0].explanation.includes('Leading acquired starter'));
