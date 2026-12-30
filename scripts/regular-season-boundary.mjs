import assert from 'node:assert/strict';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

export function regularSeasonClosed(games){
 const rows=games.filter(g=>g.year===2026&&g.stage==='regular');
 const last=Math.max(0,...rows.map(g=>g.week));
 assert(Number.isInteger(last)&&last<=14&&rows.length===last*5,'Invalid regular season length');
 for(let w=1;w<=last;w++){
  const active=new Set();
  for(const game of rows.filter(g=>g.week===w)){
   assert(Number.isFinite(game.homeScore)&&Number.isFinite(game.awayScore),'Incomplete scores');
   for(const manager of [game.home,game.away]){
    assert(!active.has(manager),'Duplicate manager in Week '+w);
    active.add(manager);
   }
  }
  assert.deepEqual(active,new Set(rosterNames.values()),'Missing or unknown manager in Week '+w);
 }
 return last===14;
}
