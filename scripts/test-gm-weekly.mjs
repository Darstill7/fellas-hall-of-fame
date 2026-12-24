import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sources,validateHistory} from './build-gm-weeks.mjs';
import {configFor,completedWeek,weeklyInputs,replay} from './gm-weekly.mjs';
import {gradeSeason} from '../assets/gm-grades-v1.mjs';

const read=p=>JSON.parse(readFileSync(p));
const data=sources(), raw=read('scripts/fixtures/gm-2026-replay.json');
const config=configFor(data,2026), weeks=replay(data,2026,raw);
const saved=read('data/fellas-gm-weeks-2026.json');
assert.deepEqual(validateHistory(2026,weeks,saved,14),saved);
assert.equal(weeks.length,14);
const central=read('data/fellas-central-player-starts-v1.json');
const starts=d=>Object.entries(d.starts).flatMap(([id,rows])=>rows.filter(r=>r[0]===2026)
 .map(([,week,m,,points])=>[id,week,d.managers[m],points].join('/'))).sort();
const final=weeklyInputs(data,2026,raw,14);
assert.deepEqual(starts(final.playerStarts),starts(central));
assert.deepEqual(final.gmEvidenceV1.seasons[2026].closed,data.gmEvidenceV1.seasons[2026].closed);
for(const [index,w] of weeks.entries()){
 assert.equal(w.reports.length,10);
 assert.deepEqual(replay(data,2026,raw.slice(0,index+1)).at(-1),w);
 for(const r of w.reports)for(const key of Object.keys(r.ranks)){
  const scores=w.reports.filter(x=>x[key]).map(x=>x[key].score).sort((a,b)=>b-a);
  assert.equal(r.ranks[key],r[key]?scores.indexOf(r[key].score)+1:null);
 }
}
const adams=w=>gradeSeason(weeklyInputs(data,2026,raw,w),2026,w).receipts.find(r=>r.id==='2133'&&r.tx==='draft');
assert.equal(adams(4).sale,null);
assert(adams(5).sale);
assert.equal(adams(5).value,adams(14).value);
assert.equal(adams(14).starts.length,4);
const nfl={season:'2026',season_type:'regular',week:2};
assert.equal(completedWeek(config,nfl,Date.parse('2026-09-15T03:59Z')),0);
assert.equal(completedWeek(config,nfl,Date.parse('2026-09-15T04:00Z')),1);
assert.equal(completedWeek(config,{...nfl,week:16},Date.parse('2026-12-23')),14);
for(const breakFeed of [g=>g.pop(),g=>g[0].score++,g=>g[0].roster.pop()]){
 const bad=structuredClone(raw[0]);breakFeed(bad.games);
 assert.throws(()=>replay(data,2026,[bad]));
}
assert.throws(()=>validateHistory(2026,weeks.slice(0,13),saved,14),/roll back/);
const edited=structuredClone(weeks);
edited[0].reports[0].overall.score++;
assert.throws(()=>validateHistory(2026,edited,saved,14),/locked/);
// Move the same football calendar forward exactly 52 weeks with a 13-week season.
const next=sources(),shift=364*86400000;
const season=next.gmEvidenceV1.seasons[2027]=next.gmEvidenceV1.seasons[2026];
Object.assign(season.rules,{weeks:13,firstTuesday:'2027-09-07',draftEnd:season.rules.draftEnd+shift});
for(const p of next.draftReceipts.rows)if(p.year===2026)p.year=2027;
const short=structuredClone(raw.slice(0,13));
for(const w of short)for(const t of w.events)t.time+=shift;
assert.equal(replay(next,2027,short).at(-1).confidence,'Final');
console.log('Verified all weekly cutoffs, starts, acquisition windows, final reports, ranks and alternate calendar');

const {loadGMWeeks}=await import('../assets/league-data.mjs');
const original=globalThis.fetch;
try{
 globalThis.fetch=async url=>new Response(readFileSync(url));
 assert.deepEqual(await loadGMWeeks(2026),saved);
 await assert.rejects(loadGMWeeks('../invalid'));
}finally{globalThis.fetch=original}

const previous=read('scripts/fixtures/gm-2025-replay.json');
const historical=read('data/fellas-gm-weeks-2025.json');
const priorWeeks=replay(data,2025,previous);
assert.deepEqual(validateHistory(2025,priorWeeks,historical,14),historical);
const oldFinal=weeklyInputs(data,2025,previous,14);
assert.deepEqual(oldFinal.gmEvidenceV1.seasons[2025].closed,data.gmEvidenceV1.seasons[2025].closed);
const oldStarts=d=>Object.entries(d.starts).flatMap(([id,rows])=>rows.filter(r=>r[0]===2025)
 .map(([,week,m,,points])=>[id,week,d.managers[m],points].join('/'))).sort();
assert.deepEqual(oldStarts(oldFinal.playerStarts),oldStarts(central));
const removed=structuredClone(previous.slice(0,9));
const archived=removed.at(-1);
archived.events=archived.events.filter(t=>t.id!=='1291491395206397952');
assert.throws(()=>weeklyInputs(data,2025,removed,9),/Roster mismatch/);
archived.games.find(g=>g.team===4).roster.push('11994');
assert.deepEqual(replay(data,2025,removed),priorWeeks.slice(0,9));
console.log('Verified 2025 published reports, 1,260 starts and Tuesday roster boundary');

// The league played without keepers through 2024. Exercise both denominator
// paths on the synthetic 13-week calendar, with and without a trade.
season.rules.keepersPerTeam=0;
for(const p of next.draftReceipts.rows)if(p.year===2027)p.keeper=false;
const noKeepers=replay(next,2027,short);
assert(noKeepers[0].reports.some(r=>r.trade)&&noKeepers[0].reports.some(r=>!r.trade));
for(const w of noKeepers)for(const r of w.reports){
 assert.equal(r.keeper,null);
 assert.equal(r.ranks.keeper,null);
 const score=(2*r.draft.score+r.pickup.score+(r.trade?.score??0))/(r.trade?4:3);
 assert(Math.abs(score-r.overall.score)<.011);
}
console.log('Verified pre-keeper weights with and without trades');
