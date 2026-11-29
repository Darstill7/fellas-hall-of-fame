import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRecordsArchive} from '../assets/records-archive-data.mjs';
const read=p=>JSON.parse(fs.readFileSync('data/'+p,'utf8'));
const ledger=read('fellas-central-matchups-v1.json'),career=read('fellas-central-career-v1.json'),guide=read('fellas-central-season-guide-v1.json');
const r=buildRecordsArchive(ledger,career,guide);
const scores=ledger.games.filter(g=>g.year===2026&&g.stage==='regular').flatMap(g=>[g.homeScore,g.awayScore]);
assert.equal(r.high_scores[0].points,Math.max(...scores));
assert.equal(r.low_scores[0].points,Math.min(...scores));
assert.equal(r.championships.length,10);
// Validate against independently verified championship fixtures, not remembered winners.
const brackets=read('playoff_explorer_verified_2016_2025_v1.json');
const expected=brackets.seasons.map(s=>{
 const finals=s.matches.filter(m=>m.round==='final');
 assert.equal(finals.length,1,'Unique championship fixture '+s.year);
 assert.equal(finals[0].winner,s.champion,'Bracket winner '+s.year);
 return {year:s.year,manager:finals[0].winner};
}).sort((a,b)=>a.year-b.year);
assert.deepEqual(r.championships,expected);
assert.equal(r.career_records.reduce((n,m)=>n+m.titles,0),10);
assert.equal(r.career_records.reduce((n,m)=>n+m.w+m.l+m.t,0),career.regularSeasonGames*2);
const html=fs.readFileSync('analytics/records-archive.html','utf8');
assert(!html.includes('id="records-data"'));
assert(html.includes("['matchups','careerRecords','seasonGuide'].map(loadLeagueData)"));
console.log('PASS: central records archive and championship chronology');
