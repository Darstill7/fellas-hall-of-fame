// Pure all-play scoring for one verified paired week; score comparisons use integer cents.
// Historical paired-only weeks may have fewer managers; current weeks supply expected membership.
export function scorePairedWeek(games,expectedNames=null){
 if(!Array.isArray(games)||!games.length)throw Error('Incomplete Week: no paired games');
 const seen=new Set(),entries=[];
 const {year,week}=games[0];
 for(const g of games){
  if(g.stage!=='regular'||g.year!==year||g.week!==week||!Number.isInteger(year)||!Number.isInteger(week)||week<1||g.home===g.away||![g.homeScore,g.awayScore].every(Number.isFinite))throw Error('Invalid weekly matchup');
  for(const [name,pf,pa] of [[g.home,g.homeScore,g.awayScore],[g.away,g.awayScore,g.homeScore]]){
   if(typeof name!=='string'||!name.trim()||seen.has(name))throw Error('Duplicate or invalid weekly owner '+name);
   seen.add(name);entries.push({name,pf:Math.round(pf*100),pa:Math.round(pa*100)});
  }
 }
 if(expectedNames&&(new Set(expectedNames).size!==expectedNames.length||entries.length!==expectedNames.length||expectedNames.some(n=>!seen.has(n))))throw Error('Incomplete Week '+week+' membership');
 return entries.map(r=>{
  const peers=entries.filter(o=>o.name!==r.name),allWins=peers.filter(o=>r.pf>o.pf).length,allTies=peers.filter(o=>r.pf===o.pf).length;
  const w=Number(r.pf>r.pa),l=Number(r.pf<r.pa),t=Number(r.pf===r.pa);
  return {...r,pf:r.pf/100,pa:r.pa/100,games:1,w,l,t,allWins,allTies,allLosses:peers.length-allWins-allTies,actualWins:w+t/2,expectedWins:(allWins+allTies/2)/peers.length};
 });
}
