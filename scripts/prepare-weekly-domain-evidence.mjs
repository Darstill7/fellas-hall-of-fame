// Append one reviewed evidence window; preserve all earlier receipts.
import assert from 'node:assert/strict';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
export const rosterNames=new Map([[1,'Stilly'],[2,'JMid'],[3,'Thommy'],[4,'Stew'],[5,'Scott'],[6,'Mitch'],[7,'Tony'],[8,'Stover'],[9,'Kuhl'],[10,'Birch']]);
export const paths={starters:'data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json',tx:'data-integrity/keeper-2026-transaction-source-v1.json',waivers:'data-integrity/faab-provider-receipts-2026.json',acq:'data/acquisitions_2026.json',manager:'data-integrity/faab-manager-spend-research-v1.json'};
export function prepareWeeklyEvidence(candidate,bundle,read){
 const {week,year,league}=candidate;
 assert.equal(bundle.status,'REVIEW_REQUIRED');assert.equal(bundle.schema,'fellas-weekly-domain-evidence-v1');
 assert.equal(bundle.week,week);assert.equal(bundle.year,year);assert.equal(bundle.league,league);
 const b=buildWeeklyEvidence({league,year,week,providerWeek:bundle.providerWeek,matchups:bundle.rawMatchups,transactions:bundle.rawTransactions,players:bundle.playerMetadata,rosterNames,games:candidate.games});
 for(const key of ['starterWeek','transactionWindow','completedTransactions','waiverReceipts','acquisitionWeek'])assert.deepEqual(bundle[key],b[key],'Evidence normalization changed '+key);
 const docs=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,structuredClone(read(p))]));
 const {starters,tx,waivers,acq,manager}=docs;
 assert.equal(starters.weeks.at(-1).week,week-1,'Starter extension not contiguous');
 assert.equal(waivers.weeks.at(-1).week,week-1,'Waiver coverage not contiguous');
 assert.equal(acq.weeks.at(-1).week,week-1,'Acquisition coverage not contiguous');
 starters.weeks.push(b.starterWeek);
 const sameSet=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
 // Previously observed current-window transactions may grow; none may disappear or change identity.
 const oldWindow=tx.rows.filter(r=>r.week===week);
 for(const r of oldWindow){const n=b.completedTransactions.find(t=>t.id===r.id);assert(n&&r.type===n.type&&sameSet(r.teamIds,n.teamIds)&&sameSet(r.adds,n.adds)&&sameSet(r.drops,n.drops),'Observed transaction changed '+r.id);}
 if(year===2026)assert(b.completedTransactions.filter(t=>t.type==='trade').every(t=>tx.rows.some(r=>r.type==='trade'&&r.id===t.id)),'Unexpected completed trade after closed inventory: Commissioner review required');
 const previousIds=new Set(tx.rows.filter(r=>r.week!==week).map(r=>r.id));
 assert(b.completedTransactions.every(r=>!previousIds.has(r.id)),'Cross-week transaction duplicate');
 tx.rows=tx.rows.filter(r=>r.week!==week).concat(b.completedTransactions);
 tx.coverage=tx.coverage.filter(r=>r.week!==week).concat({week,count:b.transactionWindow.count,window:{mode:'explicit_week',weeks:[week],returned_rows:b.transactionWindow.count},limitations:null}).sort((a,b)=>a.week-b.week);
 tx.source='Archived completed provider transactions with explicit observed windows; approved weekly extensions from Sleeper public API';
 waivers.weeks.push(b.transactionWindow);
 const claimIds=new Set(waivers.receipts.map(r=>r.id)),acqIds=new Set(acq.weeks.flatMap(w=>w.tx.map(r=>r.id)));
 assert(b.waiverReceipts.every(r=>!claimIds.has(r.id))&&b.acquisitionWeek.tx.every(r=>!acqIds.has(r.id)),'Duplicate historical receipt');
 waivers.receipts.push(...b.waiverReceipts);acq.weeks.push(b.acquisitionWeek);
 waivers.archiveRecords=acq.weeks.flatMap(w=>w.tx).length;waivers.archiveWaivers=acq.weeks.flatMap(w=>w.tx).filter(r=>r.type==='waiver').length;
 const claims=waivers.receipts,win=claims.filter(r=>r.status==='complete'),fail=claims.filter(r=>r.status==='failed');
 waivers.outcomeSummary={completedClaims:win.length,failedClaims:fail.length,completedSpend:win.reduce((n,r)=>n+r.bid,0),failedAttemptedBidTotal:fail.reduce((n,r)=>n+r.bid,0),completedWithArchiveMatch:win.filter(r=>r.archived).length};
 const fields=['completedClaims','failedClaims','paidWins','zeroDollarWins','completedBidSpend','failedAttemptedBidTotal','completedNotInOldArchive'];
 for(const r of b.waiverReceipts){const name=rosterNames.get(Number(r.rosterIds[0])),row=manager.managerSeasons.find(x=>x.year===year&&x.manager===name),total=manager.managerTotals.find(x=>x.manager===name);assert(row&&total,'Unknown FAAB manager '+name);
  for(const x of [row,total])if(r.status==='complete'){x.completedClaims++;x.completedBidSpend+=r.bid;x[r.bid?'paidWins':'zeroDollarWins']++;if(!r.archived)x.completedNotInOldArchive++;}else{x.failedClaims++;x.failedAttemptedBidTotal+=r.bid;}
 }
 const largest=manager.largestCompletedBids;
 for(const r of b.waiverReceipts.filter(r=>r.status==='complete'))largest.push({year,manager:rosterNames.get(Number(r.rosterIds[0])),week,transactionId:r.id,bid:r.bid,playerIds:r.playerIds,archiveMatch:r.archived});
 const unique=[...new Map(largest.map(r=>[r.transactionId,r])).values()];
 manager.largestCompletedBids=unique.sort((a,b)=>b.bid-a.bid).slice(0,largest.length-b.waiverReceipts.filter(r=>r.status==='complete').length);
 manager.scope=manager.scope.replace(/2026 weeks 1-\d+ \(partial\)/,'2026 weeks 1-'+week+' (partial)');
 for(const total of manager.managerTotals)for(const k of fields)assert.equal(total[k],manager.managerSeasons.filter(r=>r.manager===total.manager).reduce((n,r)=>n+r[k],0),'Manager receipt total mismatch');
 return Object.fromEntries(Object.entries(paths).map(([k,p])=>[p,docs[k]]));
}
