import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildKeeperCandidates} from '../assets/keeper-candidate-evidence.mjs';
import {buildOffseasonPlanner,assessOffseasonPair,pairInventory} from '../assets/offseason-planner.mjs';
const read=p=>JSON.parse(readFileSync('data/'+p+'.json'));
const roster=read('current-rosters-v1'),draft=read('fellas-central-draft-receipts-v1'),acquisition=read('fellas-central-acquisition-receipts-v1'),selections=read('fellas-central-keeper-selections-v1'),rules=read('keeper_rules_commissioner_confirmed_2026_v1'),budget=read('fellas-central-roster-budget-2026'),supplement=read('keeper-live-acquisition-evidence-v1');
const raw=readFileSync('assets/fellas-trade-museum-data.js','utf8'),prefix='/* Generated from the central Fellas database; do not edit. */\nwindow.FELLAS_TRADE_MUSEUM=';
assert(raw.startsWith(prefix)&&raw.endsWith(';\n'));
const trades=JSON.parse(raw.slice(prefix.length,-2));
const candidates=buildKeeperCandidates(roster,draft,acquisition,selections,trades,rules,{...supplement,rows:[...supplement.rows,...budget.additions]});
const planner=buildOffseasonPlanner(candidates,selections,rules,budget);
assert.equal(planner.managers.length,10);
assert.equal(planner.rows.length,budget.players);
assert.deepEqual(planner.completeKeeperYears,[2025,2026]);
for(const m of planner.managers){
 const counts=pairInventory(planner,m.manager);
 assert.equal(Object.values(counts).reduce((a,b)=>a+b),m.rows.length*(m.rows.length-1)/2);
 assert.equal(m.rows.length,roster.teams.find(r=>r.manager===m.manager).starters.length+roster.teams.find(r=>r.manager===m.manager).bench.length+roster.teams.find(r=>r.manager===m.manager).reserve.length+roster.teams.find(r=>r.manager===m.manager).taxi.length);
}
const m=planner.managers.find(r=>r.manager==='Stilly'),id=m.rows[0].playerId;
assert.equal(assessOffseasonPair(planner,m.manager,[id,id]).status,'conflict');
assert.equal(assessOffseasonPair(planner,m.manager,['not-owned']).status,'conflict');
assert.equal(assessOffseasonPair(planner,m.manager,[]).status,'empty');
const fixture=structuredClone(planner),[a,b]=fixture.managers.find(r=>r.manager==='Stilly').rows;
// The structured clone preserves references shared between the manager and flat row lists.
Object.assign(a,{conditionalRound:1,tenureStatus:'known',recordedConsecutiveSelections:0});
Object.assign(b,{conditionalRound:1,tenureStatus:'known',recordedConsecutiveSelections:0});
assert.equal(assessOffseasonPair(fixture,'Stilly',[a.playerId,b.playerId]).status,'unresolved');
b.conditionalRound=2;
assert.equal(assessOffseasonPair(fixture,'Stilly',[a.playerId,b.playerId]).status,'conditional');
b.tenureStatus='missing_history';
assert.equal(assessOffseasonPair(fixture,'Stilly',[a.playerId,b.playerId]).status,'unresolved');
b.tenureStatus='exhausted';b.recordedConsecutiveSelections=3;
assert.equal(assessOffseasonPair(fixture,'Stilly',[a.playerId,b.playerId]).status,'conflict');
assert.throws(()=>buildOffseasonPlanner(candidates,selections,rules,{...budget,observedAt:'2026-01-01'}));
assert.throws(()=>buildOffseasonPlanner(candidates,{rows:[]},rules,budget));
console.log('Verified',planner.rows.length,'roster assets,',planner.managers.reduce((n,m)=>n+m.knownCosts,0),'conditional costs,',planner.managers.reduce((n,m)=>n+m.tenureReview,0),'tenure review cases; all pair combinations');

const {buildKeeperValues,compareKeeperValue}=await import('../assets/keeper-value.mjs');
const production=read('fellas-central-keeper-production-2026');
const values=buildKeeperValues(planner,production);
assert.equal(values.rows.length,planner.rows.length);
const scored=values.rows.filter(r=>r.surplus!==null).sort(compareKeeperValue);
assert(scored.length>0);
for(const r of scored){
 assert(r.peerCount>=5&&r.starts>0&&r.positionRank!==null);
 assert(Math.abs(r.surplus-(r.points-r.baseline))<=.011);
 const peers=production.rows.filter(p=>p.playerId!==r.playerId&&!p.wasKeeper&&p.draftRound!==null&&p.position===r.position);
 const group=r.peerDescription.startsWith('All')?peers:peers.filter(p=>{const m=r.peerDescription.match(/Round (\d+)–(\d+)/);return p.draftRound>=Number(m[1])&&p.draftRound<=Number(m[2])});
 assert.equal(group.length,r.peerCount);
 const sorted=group.map(p=>p.points).sort((a,b)=>a-b),i=Math.floor(sorted.length/2),med=sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
 assert(Math.abs(med-r.baseline)<=.005001);
}
assert(values.rows.filter(r=>r.starts===0).every(r=>r.surplus===null&&r.positionRank===null));
const corrupt=structuredClone(production);corrupt.rows[0].points+=1;
assert.throws(()=>buildKeeperValues(planner,corrupt));
console.log('Keeper value:',scored.length,'comparable current assets;',values.rows.length-scored.length,'unranked; peer samples and observed totals verified');
