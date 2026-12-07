// Read-only cross-feature context. Stable IDs only; never modify a grade.
export function buildNflRankingIndex(career){
 const players=new Map((career?.players??[]).map(p=>[String(p.playerId),p]));
 return (id,year)=>{
  const p=players.get(String(id));
  const r=p?.seasonRankings?.find(x=>x.year===Number(year));
  return r?{...r,profileId:p.playerId,label:r.position+r.positionRank+' · #'+r.overallRank+' overall'+(r.complete?'':' · through W'+r.throughWeek)}:null;
 };
}
export function buildDraftRankingLookup(career,receipts){
 const lookup=buildNflRankingIndex(career),index=new Map();
 const key=(year,manager,round,name)=>JSON.stringify([Number(year),manager,Number(round),String(name).trim().toLowerCase()]);
 for(const r of receipts?.rows??[]){
  if(r.provider!=='sleeper'||!r.pickOrderVerified||!r.playerId||!r.receipt?.playerName)continue;
  const k=key(r.year,r.manager,r.round,r.receipt.playerName);
  index.set(k,index.has(k)?null:r.playerId);
 }
 return (year,manager,round,name)=>{
  const id=index.get(key(year,manager,round,name));
  return id?lookup(id,year):null;
 };
}
