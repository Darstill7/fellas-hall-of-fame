// Maximum downside is the typical original-team production bought by the slot.
// Use only pre-keeper classes. Pool adjacent medians if they rise later.
export function slotLimits(board,weeks){
 const blocks=[];
 for(let r=1;r<=15;r++){
  const values=board.filter(p=>p.year>=2020&&p.year<=2024&&p.round===r&&!p.keeper)
   .map(p=>p.reg_starter_points*weeks/(p.year<=2021?13:14)).sort((a,b)=>a-b);
  if(values.length!==50)throw Error('Missing historical slot samples');
  let b={sum:(values[24]+values[25])/2,count:1};
  while(blocks.length&&blocks.at(-1).sum/blocks.at(-1).count<b.sum/b.count){
   const a=blocks.pop();
   b={sum:a.sum+b.sum,count:b.count+a.count};
  }
  blocks.push(b);
 }
 return blocks.flatMap(b=>Array(b.count).fill(Math.max(0,Math.round(100*b.sum/b.count)/100)));
}
const cents=v=>Math.round(100*v)/100;
export function pricePicks(pilot,board){
 const limits={2025:slotLimits(board,14),2026:slotLimits(board,pilot.throughWeek??8)};
 return {...pilot,draftPicks:pilot.draftPicks.map(p=>{
  if(p.keeper)return p;
  const limit=limits[p.year][p.round-1];
  const cost=Math.min(limit,Math.max(0,p.peerMedianStartedPoints));
  return {...p,limit,cost,pointsAbovePeerMedian:cents(Math.max(0,p.startedPoints)-cost),originalManagerStarts:p.starts,verifiedStarts:p.starts};
 })};
}
export function reports(archive,pilot){
 const sum=ps=>cents(ps.reduce((v,p)=>v+p.pointsAbovePeerMedian,0));
 const byRound=(rows,ps)=>rows.map(r=>({...r,...(ps.length===13?ps.find(p=>p.round===r.round):{}),peerSurplus:sum(ps.filter(p=>p.round===r.round))}));
 const seasonSummaries=archive.seasonSummaries.map(s=>{
  const picks=pilot.draftPicks.filter(p=>!p.keeper&&p.year===s.year).sort((a,b)=>b.pointsAbovePeerMedian-a.pointsAbovePeerMedian||a.overall-b.overall);
  const managerGrades=s.managerGrades.map(m=>{
   const ps=picks.filter(p=>p.manager===m.manager);
   if(ps.length!==m.nonKeeperPicks)throw Error('Incomplete returns '+m.manager);
   return {...m,pointsAbovePeerMedian:sum(ps),averageSurplusPerPick:cents(sum(ps)/ps.length),byRound:byRound(m.byRound,ps),
    highestReturnPicks:ps.filter(p=>p.pointsAbovePeerMedian>0).slice(0,3),
    lowestReturnPicks:ps.filter(p=>p.pointsAbovePeerMedian<0).reverse().slice(0,2)};
  }).sort((a,b)=>b.pointsAbovePeerMedian-a.pointsAbovePeerMedian);
  for(const m of managerGrades){
   m.rankByObservedSurplus=managerGrades.findIndex(t=>t.pointsAbovePeerMedian===m.pointsAbovePeerMedian)+1;
   if(m.isFinalGrade)m.observedReturnGrade2025='AABBCCDDFF'[m.rankByObservedSurplus-1];
  }
  return {...s,managerGrades,byRound:byRound(s.byRound,picks),lateRoundSteals:picks.filter(p=>p.round>=10&&p.starts>=3&&p.pointsAbovePeerMedian>0)};
 });
 return {...archive,seasonSummaries};
}
export async function loadResearch(source){
 const {loadLeagueData:data}=await import('./league-data.mjs');
 const [{regularResearch},history,legacy,board,draft,ledger,trades,owner]=await Promise.all([
  import('./draft-research.mjs'),source??data('draftIntelligence'),data('draftKeeperValue'),
  ...['draftProduction','draftReceipts','playerStarts','trades','ownerHub'].map(data)
 ]);
 const current=regularResearch(board,draft,ledger,trades,owner);
 const pilot=pricePicks({throughWeek:owner.throughWeek,keeperObservations2026:current.keeperObservations2026,
  draftPicks:[...legacy.draftPicks.filter(p=>p.year===2025),...current.draftPicks]},board);
 const archive=reports({archive2020to2024:history.archive2020to2024,espnArchive2016to2019:history.espnArchive2016to2019,
  keeperResearch:{season2025:history.keeperResearch.season2025,season2026:current.keepers},
  seasonSummaries:[history.seasonSummaries.find(s=>s.year===2025),current.summary]},pilot);
 return {archive,pilot,board};
}
export async function loadReturns(source){
 const {loadLeagueData:data}=await import('./league-data.mjs');
 const {archive:results,pilot:priced,board}=await loadResearch(source);
 const [{gmHistory},{fellasLeague},draft,trades,ledger,adds,schedule,career]=await Promise.all([
  import('./gm-performance.mjs'),import('./league-config.mjs'),
  ...['draftReceipts','trades','playerStarts','acquisitionReceipts','matchups','playerCareerPreview'].map(data)
 ]);
 const history=gmHistory({teams:fellasLeague.managers,draft,trades,ledger,adds,schedule},board,career.players);
 const completed=results.seasonSummaries.find(s=>s.year===2025);
 for(const m of completed.managerGrades){
  m.gm=history.find(s=>s.year===2025).league.find(r=>r.owner===m.manager);
 }
 completed.managerGrades.sort((a,b)=>a.gm.draftRank-b.gm.draftRank);
 return {archive:results,pilot:priced};
}