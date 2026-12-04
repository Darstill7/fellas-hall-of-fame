// Reconcile historical provider observations against independent receipts.
import assert from 'node:assert/strict';
const setKey=a=>JSON.stringify([...new Set(a.map(String))].sort());
const eq=(a,b)=>setKey(a)===setKey(b);
export function reviewTransactionWindows({observations,coverage,claims,acquisitions,transactions,selectedYears=[2023,2024,2025]}){
 const years=[];
 for(const year of selectedYears){
  const windows=coverage.filter(x=>x.year===year).sort((a,b)=>a.week-b.week);
  assert.equal(windows.length,18);
  assert(windows.every((w,i)=>w.week===i+1));
  const rows=observations.filter(x=>x.year===year),map=new Map(rows.map(x=>[x.id,x.payload]));
  assert.equal(map.size,rows.length);
  const check=(items,test)=>({total:items.length,missing:items.filter(c=>!map.has(c.id)).map(c=>c.id),mismatch:items.filter(c=>map.has(c.id)&&!test(c,map.get(c.id))).map(c=>c.id)});
  const waiver=claims.filter(x=>x.year===year);
  const acquisition=acquisitions.filter(x=>x.year===year);
  const trade=transactions.filter(x=>x.year===year&&x.type==='trade');
  const waiverReview=check(waiver,(c,t)=>t.status===c.status&&t.faabBid===c.bid&&t.week===c.week&&eq(t.teamIds,c.rosterIds)&&eq(t.added.map(p=>p.id),c.playerIds));
  const acquisitionReview=check(acquisition,(c,t)=>t.status==='complete'&&(['add','free_agent'].includes(t.type)&&['add','free_agent'].includes(c.type)||t.type===c.type)&&t.week===c.week&&eq(t.teamIds,c.teamIds)&&eq(t.added.map(p=>p.id),c.players.map(p=>p.id)));
  const tradeReview=check(trade,(c,t)=>t.status==='complete'&&t.type==='trade'&&eq(t.teamIds,c.teamIds)&&eq(t.added.map(p=>p.id),c.adds)&&eq(t.dropped.map(p=>p.id),c.drops));
  const extraWaivers=rows.filter(x=>x.payload.type==='waiver'&&['complete','failed'].includes(x.status)&&!waiver.some(c=>c.id===x.id)).map(x=>x.id);
  const extraAcquisitions=rows.filter(x=>x.status==='complete'&&['waiver','add','free_agent'].includes(x.payload.type)&&x.payload.added.length&&!acquisition.some(c=>c.id===x.id)).map(x=>x.id);
  const extraTrades=rows.filter(x=>x.status==='complete'&&x.payload.type==='trade'&&!trade.some(c=>c.id===x.id)).map(x=>x.id);
  const countMismatches=windows.filter(w=>w.reportedRows!==w.normalizedRows).map(w=>w.week);
  const issues=[...Object.values({waiverReview,acquisitionReview,tradeReview}).flatMap(x=>[...x.missing,...x.mismatch]),...extraWaivers,...extraAcquisitions,...extraTrades,...countMismatches];
  years.push({year,windows:windows.length,observations:rows.length,completed:rows.filter(x=>x.status==='complete').length,waiverReview,acquisitionReview,tradeReview,extraWaivers,extraAcquisitions,extraTrades,countMismatches,status:issues.length?'REVIEW_REQUIRED':'CROSS_RECEIPT_PARITY_ONLY',publication:'held'});
 }
 return years;
}
