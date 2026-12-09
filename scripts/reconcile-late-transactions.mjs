// Reconcile additive late-arriving transactions without changing finalized scores.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {rosterNames,paths} from './prepare-weekly-domain-evidence.mjs';
export function reconcileLateTransactions({year,week,evidence,read}){
 const docs=Object.fromEntries(Object.entries(paths).filter(([k])=>k!=='starters').map(([k,p])=>[k,structuredClone(read(p))]));
 const {tx,waivers,acq,manager}=docs;
 const window=tx.coverage.find(w=>w.week===week),waiverWindow=waivers.weeks.find(w=>w.week===week),acqWindow=acq.weeks.find(w=>w.week===week);
 assert(window&&waiverWindow&&acqWindow,'Missing archived transaction window');
 assert.equal(window.count,waiverWindow.count,'Archived transaction coverage mismatch');
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 function additions(oldRows,newRows,label){
  const by=new Map(newRows.map(r=>[r.id,r]));
  assert.equal(by.size,newRows.length,'Duplicate '+label);
  for(const old of oldRows)assert(by.has(old.id)&&isDeepStrictEqual(canonical(old),canonical(by.get(old.id))),'Existing '+label+' changed or disappeared: '+old.id);
  const ids=new Set(oldRows.map(r=>r.id));
  return newRows.filter(r=>!ids.has(r.id));
 }
 const newTx=additions(tx.rows.filter(r=>r.week===week),evidence.completedTransactions,'transaction');
 const newClaims=additions(waivers.receipts.filter(r=>r.week===week),evidence.waiverReceipts,'waiver');
 const newAcq=additions(acqWindow.tx,evidence.acquisitionWeek.tx,'acquisition');
 assert(newTx.every(r=>['add','waiver','drop'].includes(r.type)),'New trade or unknown receipt requires exception review');
 const collisions=[];
 for(const r of newTx){const prior=tx.rows.find(t=>t.id===r.id);if(prior)collisions.push({domain:'transaction',id:r.id,archivedWeek:prior.week,officialWeek:week,archived:prior,observed:r})}
 for(const r of newClaims){const prior=waivers.receipts.find(t=>t.id===r.id);if(prior)collisions.push({domain:'waiver',id:r.id,archivedWeek:prior.week,officialWeek:week,archived:prior,observed:r})}
 for(const r of newAcq)for(const w of acq.weeks){const prior=w.tx.find(t=>t.id===r.id);if(prior)collisions.push({domain:'acquisition',id:r.id,archivedWeek:w.week,officialWeek:week,archived:prior,observed:r})}
 assert.equal(collisions.length,0,'Cross-window receipt collision '+JSON.stringify(collisions));
 assert.equal(evidence.transactionWindow.count-window.count,newTx.length+newClaims.filter(r=>r.status==='failed').length,'Unexplained transaction count delta');
 tx.rows.push(...newTx);window.count=evidence.transactionWindow.count;window.window.returned_rows=window.count;
 waiverWindow.count=window.count;waivers.receipts.push(...newClaims);acqWindow.tx.push(...newAcq);
 waivers.archiveRecords=acq.weeks.flatMap(w=>w.tx).length;waivers.archiveWaivers=acq.weeks.flatMap(w=>w.tx).filter(r=>r.type==='waiver').length;
 const win=waivers.receipts.filter(r=>r.status==='complete'),fail=waivers.receipts.filter(r=>r.status==='failed');
 waivers.outcomeSummary={completedClaims:win.length,failedClaims:fail.length,completedSpend:win.reduce((n,r)=>n+r.bid,0),failedAttemptedBidTotal:fail.reduce((n,r)=>n+r.bid,0),completedWithArchiveMatch:win.filter(r=>r.archived).length};
 const limit=manager.largestCompletedBids.length;
 for(const r of newClaims){
  const name=rosterNames.get(Number(r.rosterIds[0])),row=manager.managerSeasons.find(x=>x.year===year&&x.manager===name),total=manager.managerTotals.find(x=>x.manager===name);
  assert(row&&total,'Missing manager FAAB evidence');
  for(const x of [row,total])if(r.status==='complete'){x.completedClaims++;x.completedBidSpend+=r.bid;x[r.bid?'paidWins':'zeroDollarWins']++;if(!r.archived)x.completedNotInOldArchive++}else{x.failedClaims++;x.failedAttemptedBidTotal+=r.bid}
  if(r.status==='complete')manager.largestCompletedBids.push({year,manager:name,week,transactionId:r.id,bid:r.bid,playerIds:r.playerIds,archiveMatch:r.archived});
 }
 manager.largestCompletedBids=manager.largestCompletedBids.sort((a,b)=>b.bid-a.bid).slice(0,limit);
 for(const total of manager.managerTotals)for(const k of ['completedClaims','failedClaims','paidWins','zeroDollarWins','completedBidSpend','failedAttemptedBidTotal','completedNotInOldArchive'])assert.equal(total[k],manager.managerSeasons.filter(r=>r.manager===total.manager).reduce((n,r)=>n+r[k],0),'Manager aggregate mismatch');
 return {updates:Object.fromEntries(Object.entries(docs).map(([k,v])=>[paths[k],v])),summary:{year,week,newCompleted:newTx.length,newClaims:newClaims.length,newAcquisitions:newAcq.length,providerCount:window.count}};
}
