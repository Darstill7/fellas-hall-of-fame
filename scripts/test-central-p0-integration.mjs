import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadLeagueData} from '../assets/league-data.mjs';
import {buildAchievements} from '../assets/manager-achievements-record-watch.mjs';
import {selfTest} from './research-trade-grading-v2.mjs';
import {fileURLToPath} from 'node:url';
const reads=new Map();
globalThis.fetch=async url=>{
 const path=fileURLToPath(url);reads.set(path,(reads.get(path)??0)+1);
 return {ok:fs.existsSync(path),status:fs.existsSync(path)?200:404,json:async()=>JSON.parse(fs.readFileSync(path,'utf8'))};
};
const keys=['careerCore','careerRecords','matchups','seasonGuide','seasonEndings','espnBrackets','sleeperBrackets'];
const [core,career,ledger,guide,endings,espn,sleeper]=await Promise.all(keys.map(loadLeagueData));
assert.equal(core.regularSeasonGames,ledger.games.filter(g=>g.stage==='regular').length);
assert.equal(career.regularSeasonGames,core.regularSeasonGames);
assert.equal(await loadLeagueData('matchups'),ledger);
for(const name of ['Stilly','Stew','Thommy','Stover','Birch','Tony','Mitch','Kuhl','JMid','Scott']){
 const record=career.managers.find(m=>m.manager===name);
 assert(record);
 for(const k of ['w','l','t','games'])assert.equal(core.managers[name][k],record.regular[k]);
 const rows=buildAchievements(core,ledger,guide,endings,[espn,sleeper],name);
 assert(rows.length>20);
 assert(rows.every(r=>['earned','locked','unavailable'].includes(r.status)));
 assert(rows.filter(r=>r.status==='earned').every(r=>r.evidence));
}
assert.equal(core.managers.JMid.annual['2023'],undefined);
assert(core.managers.Evans.annual['2023']);
const audit=JSON.parse(fs.readFileSync('data-integrity/trade-grading-v2/cross-season-full-calibration-audit-v1.json','utf8'));
const receipts=JSON.parse(fs.readFileSync('data/trade_receipts_locked_2020_2026_v1.json','utf8'));
assert.equal(audit.coverage.trades,receipts.rows.length);
assert.equal(audit.coverage.conventionalSides+audit.coverage.faabScenarioSides,receipts.rows.flatMap(r=>r.sides).length);
assert.equal(audit.coverage.officialGrades,0);
assert.equal(audit.rankingAuthorized,false);
assert.match(selfTest(),/assertions passed/);
await assert.rejects(loadLeagueData('unknown'),/Unknown league dataset/);
console.log('Central P0 checks: shared projections, ten achievement cabinets, historical identities, trade coverage and grade withholding');
