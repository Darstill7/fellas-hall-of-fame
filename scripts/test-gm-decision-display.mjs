import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildGMGrades} from '../assets/gm-grades-v1.mjs';
import {decisions,rankedSeasonDecisions} from '../assets/gm-insights.mjs';
import {decisionPoints,decisionStanding,signedGradePoints} from '../assets/gm-decision-display.mjs';
import {tradeMatrixIndex,tradeDecisionMarkup,tradeMatrixLabel,compareTradeMatrixDecisions} from '../assets/gm-trade-matrix.mjs';
import {validateTradeGrades} from '../assets/trade-grade-release.mjs';
import {why} from '../assets/gm-pick-explainer.mjs';
const read=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f+'.json',import.meta.url)));
const gmEvidenceV1=read('fellas-gm-evidence-v1');
const trades=JSON.parse(fs.readFileSync(new URL('../assets/fellas-trade-museum-data.js',import.meta.url),'utf8').split('window.FELLAS_TRADE_MUSEUM=')[1].trim().replace(/;$/,''));
const inputs={gmEvidenceV1,gmHistoryV1:read('fellas-gm-history-v1'),draftReceipts:read('fellas-central-draft-receipts-v1'),acquisitionReceipts:read('fellas-central-acquisition-receipts-v1'),playerStarts:read('fellas-central-player-starts-v1'),trades};
const grades=buildGMGrades(inputs);
const snapshot=JSON.stringify(grades);
assert.equal(decisionPoints(0),'0.0');assert.equal(decisionPoints(-0.0001),'0.0');assert.equal(decisionPoints(-1.60840532),'−16.1');
const matrix=validateTradeGrades(read('fellas-central-trade-grades-v1'));
const matrixIndex=tradeMatrixIndex(matrix);
const matched=new Set();let withheld=0;
let count=0;
for(const s of grades.seasons){
 const ranked=rankedSeasonDecisions(s,gmEvidenceV1.reference,matrixIndex);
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
  if(e.source==='trade'){
   const m=matrix.rows.find(r=>r.id===e.id&&r.manager===e.manager&&r.year===s.year);
   assert(m,'Every GM trade must have a canonical Matrix side');
   assert.equal(e.matrix.side,m);
   assert.deepEqual(e.matrix.peers,matrix.rows.filter(r=>r.year===s.year&&r.id===e.id&&r.manager!==e.manager));
   matched.add(m);
   const html=tradeDecisionMarkup(e);
   assert(html.includes('trade='+e.id));
   assert(html.includes('manager='+encodeURIComponent(e.manager)));
   assert(html.includes(m.classification));
   for(const [side,names] of [['incoming',e.name],['outgoing',e.gave]]){
    const packageMarkup=html.match(new RegExp('class="gm-trade-package '+side+'">([\\s\\S]*?)</div>'))[1];
    for(const name of names.split(', ').filter(Boolean)){
     const escaped=name.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
     assert(packageMarkup.includes('<li>'+escaped+'</li>'),side+' '+name);
    }
   }
   if(m.candidate){assert.equal(tradeMatrixLabel(e),m.candidate.grade+' · '+m.candidate.score.toFixed(2)+'/100');assert(html.includes(m.candidate.score.toFixed(2)+'/100'))}
   else{
    withheld++;assert(html.includes('Scenario only'));
    if(e.matrixScore===null){assert(html.includes('Excluded from the GM grade'));assert(!html.includes('data-metric="decision"'));}
    if(m.cashScenario)assert(html.includes('$'+m.cashScenario.faab+' FAAB'));
   }
  }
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
  assert.match(why(adams),/Trade Matrix: B\+ · 89\.65\/100/);
  const own=ranked.get('Stilly').filter(e=>e.source==='trade');
  assert.deepEqual([...own].sort(compareTradeMatrixDecisions).map(e=>e.id),['1413584172332654592','1428887570439245824','1399889389147979776']);
  const byId=id=>own.find(e=>e.id===id);
  assert.equal(tradeMatrixLabel(byId('1413584172332654592')),'B+ · 89.65/100');
  assert.equal(tradeMatrixLabel(byId('1428887570439245824')),'B+ · 88.58/100');
  assert.equal(tradeMatrixLabel(byId('1399889389147979776')),'C- · 72.23/100');
  assert.match(tradeDecisionMarkup({...byId('1413584172332654592'),matrix:null}),/Trade Matrix grade unavailable/);
  const nix=ranked.get('Stilly').find(e=>e.name==='Bo Nix'&&e.source==='draft');
  assert.equal(decisionPoints(nix.impact),'0.0');
 }
}
assert.equal(matched.size,matrix.rows.length,'Every Matrix side must have its GM counterpart');
assert.equal(withheld,matrix.summary.withheld);
assert.equal(matrixIndex.lookup(2025,'1413584172332654592','Stilly'),null);
assert.equal(matrixIndex.lookup(2026,'1413584172332654592','Evans'),null);
console.log('PASS: all',matched.size,'Trade Matrix sides linked,',withheld,'scenario-only sides preserved.');
assert.equal(JSON.stringify(grades),snapshot,'The display and ranking layer must not mutate any underlying grade or receipt');
console.log('PASS:',count,'decisions across seven seasons; 10× display scale, full-precision category ranks, unchanged underlying grades and receipts.');
const unified=buildGMGrades({...inputs,tradeGrades:matrix});
for(const season of unified.seasons){
 const decisionsByOwner=rankedSeasonDecisions(season,gmEvidenceV1.reference,matrixIndex);
 for(const r of season.reports){
  const sides=matrix.rows.filter(m=>m.year===season.year&&m.manager===r.manager&&m.candidate);
  const expected=matrix.seasonManagers.find(m=>m.year===season.year&&m.manager===r.manager);
  assert.equal(r.trade?.score??null,expected?.mean??null);
  assert.equal(r.matrixCount,sides.length);
  const moves=decisionsByOwner.get(r.manager).filter(e=>e.source==='trade');
  assert.equal(moves.filter(e=>e.decisionRank).length,sides.length);
  for(const e of moves.filter(e=>e.matrixScore===null)){
   const html=tradeDecisionMarkup(e);
   assert(html.includes('Excluded from the GM grade'));
   assert(!html.includes('data-metric="decision"'));
  }
  const raw=moves.reduce((n,e)=>n+e.categoryImpact,0);
  if(sides.length)assert(Math.abs(raw+80-r.trade.score)<.0051);
  if(r.manager==='Stilly'&&season.year===2026){
   console.log('2026 Stilly',r,moves.map(m=>[m.name,decisionPoints(m.impact)]));
   assert.equal(r.trade.score,83.49);
  }
 }
}
import {careerBoard} from '../assets/gm-careers.mjs';
import {buildInsights} from '../assets/gm-insights.mjs';
const insights=buildInsights(unified,read('fellas-central-season-guide-v1'),read('manager_verified_season_endings_v1'),gmEvidenceV1,matrix);

assert.equal(careerBoard(insights.seasons,'spread')[0].manager,'Tony');
const stilly=insights.seasons.at(-1).reports.find(r=>r.manager==='Stilly');
assert.equal(stilly.context.trade.rank,4);
assert.equal(stilly.overall.score,82.04);
assert.equal(read('fellas-gm-weeks-2026').weeks.at(-1).reports.find(r=>r.manager==='Stilly').overall.score,81.36);
for(const award of [...insights.records,...insights.seasons.flatMap(s=>s.awards)])for(const w of award.winners){
 if(w.source)assert(insights.seasons.find(s=>s.year===w.year).reports.find(r=>r.manager===w.manager).moves.some(e=>e.source===w.source&&e.tx===w.tx&&e.id===w.id));
}
console.log('PASS: season Matrix grades, career ranks, archived weekly scores and award decision links.');
