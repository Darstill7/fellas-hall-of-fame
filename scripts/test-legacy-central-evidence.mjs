import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildLegacyEvidence} from '../assets/legacy-central-evidence.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const json=p=>JSON.parse(read(p));
const career=json('data/fellas-central-career-v1.json').core;
const guide=json('data/fellas-central-season-guide-v1.json');
const brackets=json('data/fellas-central-playoffs-v1.json');
const evidence=buildLegacyEvidence(career,guide,brackets);
const latest=Object.values(guide).sort((a,b)=>b.year-a.year)[0];
assert.equal(evidence.managers.length,latest.standings.length);
assert.equal(evidence.championshipCount,brackets.seasons.length);
for(const m of evidence.managers){
 const name=m.manager==='Tom'?'Thommy':m.manager;
 const row=career.managers[name];
 assert.deepEqual([m.career_wins,m.career_losses,m.career_ties],[row.w,row.l,row.t]);
 assert.equal(m.career_win_pct,(row.w+row.t/2)/row.games);
 assert.deepEqual(m.championship_years,brackets.seasons.filter(s=>s.matches.some(x=>x.round==='final'&&x.winner===name)).map(s=>s.year));
 assert.equal(m.championship_component,Math.min(30,30*Math.sqrt(m.titles/4)));
}
const bad=structuredClone(guide);
const completed=Object.values(bad).find(s=>s.champion);
completed.champion='Invalid test champion';
assert.throws(()=>buildLegacyEvidence(career,bad,brackets),/Championship evidence mismatch/);
const missing=structuredClone(career);
delete missing.managers[latest.standings[0].name];
assert.throws(()=>buildLegacyEvidence(missing,guide,brackets),/Invalid career record/);
for(const page of ['goat-debate','legacy-compare','legacy']){
 const html=read('analytics/'+page+'.html');
 assert.match(html,/loadLegacyEvidence\(\)/);
 assert.doesNotMatch(html,/type="application\/json"|data\/league\.json|data\/career_core_generated\.json/);
 assert.match(html,/Verified Legacy evidence unavailable/);
}
console.log('Legacy evidence parity, fail-closed behavior and three shared consumer bindings passed');
