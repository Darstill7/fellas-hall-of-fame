import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildGMGrades} from '../assets/gm-grades-v1.mjs';
import {decisions,rankedSeasonDecisions} from '../assets/gm-insights.mjs';
import {decisionPoints,decisionStanding,signedGradePoints} from '../assets/gm-decision-display.mjs';
import {why} from '../assets/gm-pick-explainer.mjs';
const read=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f+'.json',import.meta.url)));
const gmEvidenceV1=read('fellas-gm-evidence-v1');
const trades=JSON.parse(fs.readFileSync(new URL('../assets/fellas-trade-museum-data.js',import.meta.url),'utf8').split('window.FELLAS_TRADE_MUSEUM=')[1].trim().replace(/;$/,''));
const grades=buildGMGrades({gmEvidenceV1,gmHistoryV1:read('fellas-gm-history-v1'),draftReceipts:read('fellas-central-draft-receipts-v1'),acquisitionReceipts:read('fellas-central-acquisition-receipts-v1'),playerStarts:read('fellas-central-player-starts-v1'),trades});
const snapshot=JSON.stringify(grades);
assert.equal(decisionPoints(0),'0.0');assert.equal(decisionPoints(-0.0001),'0.0');assert.equal(decisionPoints(-1.60840532),'−16.1');
let count=0;
for(const s of grades.seasons){
 const ranked=rankedSeasonDecisions(s,gmEvidenceV1.reference);
 const pool=[...ranked.values()].flat();
 for(const r of s.reports){
  const original=decisions(s,r,gmEvidenceV1.reference);
  assert.deepEqual(ranked.get(r.manager).map(e=>e.impact),original.map(e=>e.impact));
 }
 for(const e of pool){
  const peers=pool.filter(p=>p.source===e.source);
  assert.equal(e.decisionRank,1+peers.filter(p=>p.impact>e.impact).length);
  assert.equal(e.decisionCount,peers.length);
  assert(Math.abs(Number(decisionPoints(e.impact).replace('−','-'))-e.impact*10)<=.05000001);
  count++;
 }
 if(s.year===2026){
  const adams=ranked.get('Stilly').find(e=>e.id==='2133'&&e.source==='draft');
  assert.equal(decisionPoints(adams.impact),'+9.5');
  assert.equal(signedGradePoints(adams.impact),'+0.95');
  assert.equal(signedGradePoints(adams.categoryImpact),'+2.37');
  assert.equal(decisionStanding(adams),'Draft rank #27 of 130');
  assert.match(why(adams),/\+9\.5 decision points.*Overall grade impact \+0\.95.*Draft category impact \+2\.37/s);
  assert.equal(s.reports.find(r=>r.manager==='Stilly').overall.score,81.36);
  const nix=ranked.get('Stilly').find(e=>e.name==='Bo Nix'&&e.source==='draft');
  assert.equal(decisionPoints(nix.impact),'0.0');
 }
}
assert.equal(JSON.stringify(grades),snapshot,'The display and ranking layer must not mutate any underlying grade or receipt');
console.log('PASS:',count,'decisions across seven seasons; 10× display scale, full-precision category ranks, unchanged underlying grades and receipts.');
