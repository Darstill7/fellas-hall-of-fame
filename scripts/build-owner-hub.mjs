import fs from 'node:fs';
import assert from 'node:assert/strict';
import {evaluate} from '../assets/lineup-review.mjs';
const read=name=>JSON.parse(fs.readFileSync('data/'+name+'.json'));
const hub=key=>read('fellas-central-'+key+'-v1');
const {coverage,managers,starts}=hub('player-starts');
const {year:season,throughWeek}=coverage;
assert.equal(season,2026);
const games=hub('matchups').games.filter(x=>x.year===season&&x.stage==='regular');
assert.equal(Math.max(...games.map(x=>x.week)),throughWeek);
const picks=hub('draft-receipts').rows.filter(x=>x.year===season);
const keepers=hub('keeper-selections').rows.filter(x=>x.year===season);
const owners=new Map(keepers.map(x=>[x.roster,x.manager]));
assert.equal(owners.size,10);
const transactions=read('fellas-central-transactions-late-2026');
const trades=hub('trade-grades').rows.filter(t=>t.year===season);
assert.equal(new Set(transactions.rows.map(r=>r[1])).size,transactions.rows.length);
for(const [week,id,type,status,,teams] of transactions.rows){
 assert(week>=9&&week<=throughWeek&&status==='complete');
 if(type==='trade')assert.deepEqual(trades.filter(t=>t.id===id).map(t=>t.manager).sort(),teams.map(t=>owners.get(t)).sort());
}
const original=JSON.parse(fs.readFileSync('data-integrity/keeper-2026-transaction-source-v1.json')).rows;
for(const t of original.filter(t=>t.week>=9&&t.week<=throughWeek)){
 const receipt=transactions.rows.find(row=>row[1]===t.id);
 assert(receipt,'Missing transaction '+t.id);
 assert.deepEqual([...receipt[5]].sort(),[...t.teamIds].sort());
 assert.deepEqual([...receipt[6]].sort(),[...t.adds].sort());
 assert.deepEqual([...receipt[7]].sort(),[...t.drops].sort());
}
const {supplementalAdds}=await import('../assets/gm-supplement.mjs');
const bids=hub('waiver-receipts').rows;
for(const [,id,type,,,teams,added,,bid] of transactions.rows){
 if(type!=='waiver')continue;
 const source=bids.find(x=>x.receipt.id===id);
 const supplemental=supplementalAdds.find(x=>x.receipt.id===id);
 assert.equal(source?source.receipt.bid:supplemental?.bid,bid,'Bid mismatch '+id);
 if(!source){
  assert.equal(String(supplemental.roster),teams[0]);
  assert(added.includes(supplemental.receipt.players[0].id));
 }
}
const weeks=[];
for(let week=1;week<=throughWeek;week++){
 const doc=read((week>8?'lineups/':'')+'sleeper_roster_snapshots_'+season+'_week'+week);
 assert.equal(doc.week,week);
 assert.equal(doc.season??doc.year,season);
 const byOwner=new Map(),positions={};
 for(const team of doc.rosters){
  const name=owners.get(String(team.teamId));
  assert(name&&!byOwner.has(name));
  const game=games.find(g=>g.week===week&&[g.home,g.away].includes(name));
  assert.equal(team.points,game.home===name?game.homeScore:game.awayScore);
  byOwner.set(name,team);
  for(const p of team.starters){
   if(p.empty&&String(p.id)==='0')continue;
   assert(starts[p.id]?.some(([y,w,i,,score])=>y===season&&w===week&&managers[i]===name&&score===Math.round(p.points*100)));
   (positions[p.position]??=[]).push(p.points);
  }
 }
 assert.equal(byOwner.size,10);
 const median=pos=>{const a=positions[pos].sort((a,b)=>a-b);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2};
 weeks.push({byOwner,median});
}
const round=x=>Math.round(x*100)/100;
const capital=read('keeper_2026_website_research_v1').rows;
const rows=[...owners.values()].map(manager=>{
 const own=weeks.map(w=>w.byOwner.get(manager));
 const scores=own.map(r=>evaluate(r)).filter(x=>x.gap!==null);
 assert(scores.length);
 const selected=keepers.filter(p=>p.manager===manager);
 assert.equal(selected.length,2);
 let delta=0;
 const retained=selected.map(p=>{
  const draft=picks.find(d=>d.playerId===p.playerId&&d.keeper&&d.manager===manager);
  assert.equal(draft.round,p.round);
  let points=0,count=0,baseline=0,transferred=false;
  for(const [i,w] of weeks.entries()){
   const player=own[i].starters.find(x=>x.id===p.playerId);
   if(player){points+=player.points;count++;baseline+=w.median(player.position);delta+=player.points-w.median(player.position)}
   for(const [owner,r] of w.byOwner)if(owner!==manager&&[...r.starters,...r.bench].some(x=>x.id===p.playerId))transferred=true;
  }
  const tx=transactions.rows.filter(r=>r[2]==='trade'&&r[6].includes(p.playerId));
  for(const t of tx)assert(transferred&&trades.some(r=>r.id===t[1]&&r.manager===manager));
  return {name:p.player,playerId:p.playerId,round:p.round,position:draft.receipt.position,starts:count,startedPoints:round(points),positionalStarterMedianPoints:round(baseline),pointsAbovePositionalMedian:round(points-baseline),transferredDuringSeason:transferred,tradeIds:tx.map(t=>t[1])};
 });
 const schedule=games.filter(g=>[g.home,g.away].includes(manager));
 const wins=schedule.filter(g=>g.winner===(g.home===manager?'HOME':'AWAY')).length;
 const ties=schedule.filter(g=>g.homeScore===g.awayScore).length;
 return {manager,record:[wins,schedule.length-wins-ties,...(ties?[ties]:[])].join('–'),accuracyPercent:+(scores.reduce((s,x)=>s+x.accuracy,0)/scores.length).toFixed(1),compared:scores.length,keepers:retained,
 regularStartedPoints:round(retained.reduce((s,x)=>s+x.startedPoints,0)),regularVsStarterMedian:round(delta),verifiedOriginalManagerStarts:retained.reduce((s,x)=>s+x.starts,0),nominalDraftCapital:capital.find(r=>r.manager===manager).nominalDraftCapital,officialKeeperDecisionGrade:null,researchScore:null,championshipStarterPoints:null};
});
const draftTrade=rows.map(({manager})=>{
 const own=picks.filter(p=>p.manager===manager).sort((a,b)=>a.overall-b.overall);
 assert.equal(own.length,15);
 const events=trades.filter(t=>t.manager===manager);
 const complete=events.filter(e=>trades.some(t=>t.id===e.id&&t.manager!==manager));
 assert.equal(events.length,new Set(events.map(t=>t.id)).size);
 assert(events.every(t=>t.throughWeek===throughWeek));
 return {manager,year:season,platform:'Sleeper',recordedSelections:own.length,
  recordedKeeperSelections:own.filter(p=>p.keeper).length,unresolvedNames:own.filter(p=>!p.receipt.player).length,
  earlySelections:own.filter(p=>!p.keeper).slice(0,3).map(p=>({round:p.round,overall:p.overall,player:p.receipt.player})),
  trades:{representedEvents:events.length,fullyRepresentedEvents:complete.length,partialEvents:events.length-complete.length}};
});
const output={draftTrade,schema:'fellas-owner-hub-v1',season,throughWeek,rows};
const path='data/fellas-central-owner-v1.json';
if(process.argv.includes('--check'))assert.deepEqual(JSON.parse(fs.readFileSync(path)),output);
else fs.writeFileSync(path,JSON.stringify(output,null,2)+'\n');
console.log('Reconciled',rows.length,'owners through week',throughWeek);
