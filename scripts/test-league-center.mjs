import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {weekResults,publicationDay,rankStories} from '../assets/league-center.mjs';
import {normalizeManager} from '../assets/league-config.mjs';

const source=JSON.parse(readFileSync(new URL('../data/home-current-season-v1.json',import.meta.url)));
const history={};
for(const g of source.games){
 for(const [team,rival,pf,pa] of [[g.home,g.away,g.homeScore,g.awayScore],[g.away,g.home,g.awayScore,g.homeScore]])
  (history[normalizeManager(team)]??=[]).push({week:g.week,opponent:normalizeManager(rival),pf,pa});
}
const pair=g=>[normalizeManager(g.home)+' '+g.homeScore,normalizeManager(g.away)+' '+g.awayScore].sort().join('|');
for(let week=1;week<=source.throughWeek;week++){
 const actual=weekResults(history,week);
 assert.equal(actual.length,5);
 assert.deepEqual(actual.map(pair).sort(),source.games.filter(g=>g.week===week).map(pair).sort());
}
assert.throws(()=>weekResults(history,source.throughWeek+1));
Object.values(history)[0][0].pf+=1;
assert.throws(()=>weekResults(history,Object.values(history)[0][0].week));
const recap={day:publicationDay('2026 · Week 15 · December 22, 2026')};
const preview={day:publicationDay('Issue 07 · December 24, 2026 · Week 16')};
assert.equal(rankStories([recap,preview]),preview);
assert.equal(rankStories([preview,recap]),preview);
assert.equal(rankStories([undefined,recap]),recap);
assert.equal(rankStories([undefined,{day:null}]),undefined);
assert.equal(publicationDay('February 30, 2026'),null);
assert(publicationDay('January 1, 2027')>preview.day);
console.log(source.games.length+' games reconciled, invalid data and editorial ordering checks passed');
