import {draftReturns} from './draft-returns.mjs';

const cents=n=>Math.round(n*100)/100;
function median(rows){
 const a=rows.map(p=>p.startedPoints).sort((a,b)=>a-b);
 if(!a.length)throw Error('Missing draft peers');
 return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
}
function totals(rows){
 return {startedPoints:cents(rows.reduce((v,p)=>v+p.startedPoints,0)),starts:rows.reduce((v,p)=>v+p.starts,0)};
}
function byRound(rows){
 return [...new Set(rows.map(p=>p.round))].sort((a,b)=>a-b).map(round=>{
  const group=rows.filter(p=>p.round===round);
  return {round,picks:group.length,...totals(group)};
 });
}

export function regularResearch(board,draft,ledger,trades,owner){
 const {season:year,throughWeek}=owner;
 if(year!==ledger.coverage.year||throughWeek!==ledger.coverage.throughWeek||owner.rows.length!==10)throw Error('Draft and owner coverage disagree');
 const selections=draftReturns(board,draft,ledger,trades);
 const picks=selections.filter(p=>!p.keeper).map(p=>({...p,startedPoints:p.reg_starter_points,starts:p.reg_starts,tradedSameSeason:p.traded_same_season}));
 const draftPicks=picks.map(p=>{
  for(const radius of [2,3,5,15]){
   const peers=picks.filter(q=>q!==p&&q.position===p.position&&Math.abs(q.round-p.round)<=radius);
   if(peers.length>=4||radius===15)return {...p,peerCount:peers.length,peerRoundWindow:radius,peerMedianStartedPoints:cents(median(peers))};
  }
 });
 const managerGrades=owner.rows.map(({manager})=>{
  const rows=picks.filter(p=>p.manager===manager),late=rows.filter(p=>p.round>=10);
  if(rows.length!==13)throw Error('Missing nonkeeper picks for '+manager);
  return {manager,nonKeeperPicks:rows.length,verifiedStarts:totals(rows).starts,startedPoints:totals(rows).startedPoints,
   lateRoundPicks:late.length,lateRoundStarts:totals(late).starts,lateRoundStartedPoints:totals(late).startedPoints,
   byRound:byRound(rows),isFinalGrade:false};
 });
 const keeperObservations2026=[];
 const keepers=owner.rows.map(r=>({
  manager:r.manager,observedStartedPoints:r.regularStartedPoints,pointsVsStarterMedian:r.regularVsStarterMedian,
  keepers:r.keepers.map(k=>{
   const p=selections.find(p=>p.keeper&&p.playerId===k.playerId);
   if(!p||p.manager!==r.manager||p.round!==k.round||p.reg_starts!==k.starts||p.reg_starter_points!==k.startedPoints||
    !Number.isFinite(k.pointsAbovePositionalMedian)||!Number.isFinite(k.positionalStarterMedianPoints))throw Error('Keeper mismatch for '+k.name);
   keeperObservations2026.push({...k,year,manager:r.manager,player:k.name,costRound:k.round});
   const peers=picks.filter(p=>p.round===k.round);
   return {...k,nonkeeperSameRoundPeerCount:peers.length,observedRoundSlotReturn:peers.length?cents(k.startedPoints-median(peers)):null};
  })
 }));
 if(new Set(keeperObservations2026.map(k=>k.playerId)).size!==20||new Set(managerGrades.map(r=>r.manager)).size!==10)throw Error('Incomplete draft research');
 return {draftPicks,keeperObservations2026,keepers,summary:{year,completed:true,throughWeek,managerGrades,byRound:byRound(picks),selectionCount:picks.length,keeperExcluded:true}};
}
