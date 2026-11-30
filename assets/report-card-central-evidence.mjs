// Descriptive report-card adapters derived from central receipt projections.
export function reportAcquisitionTotals(doc){
 const by=new Map();
 for(const r of doc.rows){const a=by.get(r.manager)??{manager:r.manager,distinctSeasonPlayerAcquisitions:0,withRecordedLaterStart:0,reacquisitions:0};a.distinctSeasonPlayerAcquisitions+=r.distinctPlayerAdds;a.withRecordedLaterStart+=r.withLaterRecordedStarts;a.reacquisitions+=r.repeatedEventRows;by.set(r.manager,a)}
 return {byManager:[...by.values()]};
}
export function reportFaabTotals(doc){
 const by=new Map(),totals=new Map();
 const blank=()=>({completedClaims:0,failedClaims:0,paidWins:0,zeroDollarWins:0,completedBidSpend:0,failedAttemptedBidTotal:0,completedNotInOldArchive:0});
 for(const r of doc.rows){
  if(r.managers.length!==1)throw Error('Ambiguous FAAB claimant');
  const manager=r.managers[0],key=r.year+':'+manager,tx=r.receipt;
  const row=by.get(key)??{year:r.year,manager,...blank()};
  if(tx.status==='complete'){row.completedClaims++;row.completedBidSpend+=tx.bid;row[tx.bid?'paidWins':'zeroDollarWins']++;if(!tx.archived)row.completedNotInOldArchive++}
  else if(tx.status==='failed'){row.failedClaims++;row.failedAttemptedBidTotal+=tx.bid}else throw Error('Unknown waiver status');
  by.set(key,row);
 }
 for(const row of by.values()){const t=totals.get(row.manager)??{manager:row.manager,seasons:0,...blank()};t.seasons++;for(const key of Object.keys(blank()))t[key]+=row[key];totals.set(row.manager,t)}
 const managerSeasons=[...by.values()].sort((a,b)=>a.year-b.year||a.manager.localeCompare(b.manager));
 const managerTotals=[...totals.values()];
 for(const [key,source] of [['completedClaims','complete'],['failedClaims','failed'],['completedBidSpend','spend']])if(managerTotals.reduce((n,r)=>n+r[key],0)!==doc.totals[source])throw Error('FAAB total mismatch '+key);
 return {status:'provider_observed_no_skill_grade',scope:doc.coverage.map(r=>r.year+' W1–'+r.throughWeek).join('; '),managerSeasons,managerTotals};
}
