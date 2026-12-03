import assert from 'node:assert/strict';
import {playoffBounds} from '../assets/playoff-record-bounds.mjs';
import {readFileSync} from 'node:fs';
const race=JSON.parse(readFileSync(new URL('../data/playoff_race_v1.json',import.meta.url),'utf8'));
const config={endWeek:race.assumed_regular_season_end_week,playoffTeams:race.playoff_format.teams,byes:race.playoff_format.first_round_byes};
const sample={verified_through_week:1,teams:{A:{w:1,l:0},B:{w:1,l:0},C:{w:0,l:1},D:{w:0,l:1}},fixtures:{2:[['A','C'],['B','D']]}};
const test=playoffBounds(sample,{endWeek:2,playoffTeams:2,byes:1});
assert.equal(test.combinations,9);
assert.equal(test.rows.find(r=>r.manager==='A').guaranteed,6);
assert.equal(test.rows.find(r=>r.manager==='A').possible,9);
assert.equal(test.rows.find(r=>r.manager==='D').possible,3);
assert.throws(()=>playoffBounds(sample,{endWeek:3,playoffTeams:2,byes:1}),/Incomplete fixtures/);
for(const includeTies of [false,true]){
 const remaining=config.endWeek-race.verified_through_week;
 if(remaining<0||(includeTies?3:2)**(remaining*Object.keys(race.teams).length/2)>1000000)continue;
 const result=playoffBounds(race,{...config,includeTies});
 assert.equal(result.combinations,(includeTies?3:2)**(remaining*Object.keys(race.teams).length/2));
 for(const row of result.rows){
  assert(row.guaranteed<=row.possible&&row.possible<=result.combinations);
  assert(row.byeGuaranteed<=row.byePossible&&row.byePossible<=row.possible);
  assert(row.bestRank<=row.worstRank);
 }
 if(race.verified_through_week===12&&config.endWeek===14&&Object.keys(race.teams).length===10&&race.teams.Stew?.w===9&&race.teams.Kuhl?.w===0){
  assert.equal(result.rows.find(r=>r.manager==='Stew').status,'clinched');
  assert.equal(result.rows.find(r=>r.manager==='Kuhl').status,'eliminated');
 }
}
console.log('PASS: playoff bounds, ties, invalid schedule and archived scenario invariants');
