import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {sources,validateHistory} from './build-gm-weeks.mjs';
import {replay,weeklyInputs} from './gm-weekly.mjs';
import {gradeSeason} from '../assets/gm-grades-v1.mjs';
const read=p=>JSON.parse(readFileSync(p));
const starts=read('data/fellas-central-player-starts-v1.json');
const guide=read('data/fellas-central-season-guide-v1.json');
const inputs=sources();
function save(file,value){
 if(process.argv.includes('--check'))assert.deepEqual(read(file),value);
 else writeFileSync(file,JSON.stringify(value)+'\n');
}
const archive={schema:'fellas-gm-history-v1',seasons:[]};
for(let year=2020;year<=2024;year++){
 const {picks,evidence,weeks,names}=read('scripts/fixtures/gm-history-'+year+'.json');
 inputs.draftReceipts.rows.push(...picks);
 inputs.gmEvidenceV1.seasons[year]=evidence;
 const n=evidence.rules.weeks;
 assert.equal(n,weeks.length);
 assert.equal(evidence.rules.keepersPerTeam,0);
 const weekly=replay(inputs,year,weeks);
 for(const week of weekly)for(const report of week.reports){
  assert.equal(report.keeper,null);
  assert.equal(report.ranks.keeper,null);
  const score=(2*report.draft.score+report.pickup.score+(report.trade?.score??0))/(report.trade?4:3);
  assert(Math.abs(score-report.overall.score)<.011);
 }
 const final=weeklyInputs(inputs,year,weeks,n);
 const ledger=d=>Object.entries(d.starts).flatMap(([id,rows])=>rows.filter(r=>r[0]===year)
  .map(([,week,m,,points])=>[id,week,d.managers[m],points].join('/'))).sort();
 assert.deepEqual(ledger(final.playerStarts),ledger(starts));
 for(const row of guide[year].standings){
  const team=Number(picks.find(p=>p.manager===row.name).roster);
  const points=weeks.reduce((a,w)=>a+Math.round(w.games.find(g=>g.team===team).score*100),0);
  assert.equal(points,Math.round(row.pf*100),year+' '+row.name);
 }
 const label=p=>{p.name=names[p.id];assert(p.name)};
 for(const a of final.acquisitionReceipts.rows)label(a.receipt.players[0]);
 for(const t of final.trades)for(const side of t.sides)side.incoming.forEach(label);
 const annual=gradeSeason({...final,playerStarts:starts},year,n);
 assert.deepEqual(annual.reports,weekly.at(-1).reports.map(({ranks,...r})=>r));
 const {coverage:c}=annual;
 console.log(year,c.starts,c.pickups,c.trades,annual.reports[0].manager,annual.reports[0].overall.score);
 archive.seasons.push({year,picks,evidence:final.gmEvidenceV1.seasons[year],adds:final.acquisitionReceipts.rows,trades:final.trades});
 save('data/fellas-gm-weeks-'+year+'.json',validateHistory(year,weekly,null,n));
}
save('data/fellas-gm-history-v1.json',archive);
