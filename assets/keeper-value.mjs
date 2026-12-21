const requireValid=(ok,msg)=>{if(!ok)throw Error(msg)};
const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
const roundPoints=n=>Math.round(n*100)/100;
export function buildKeeperValues(planner,production){
 requireValid(production?.schema==='fellas-keeper-production-v1'&&production.year===planner.season-1&&production.throughWeek===14&&production.teamGames===140,'Invalid production coverage');
 const rows=production.rows;
 requireValid(Array.isArray(rows)&&new Set(rows.map(r=>r.playerId)).size===rows.length&&rows.every(r=>typeof r.playerId==='string'&&['QB','RB','WR','TE','DEF'].includes(r.position)&&Number.isInteger(r.starts)&&r.starts>=0&&r.starts<=14&&Number.isFinite(r.points)&&(r.starts||r.points===0)&&
  (r.draftRound===null?r.wasKeeper===null:Number.isInteger(r.draftRound)&&r.draftRound>=1&&r.draftRound<=15&&typeof r.wasKeeper==='boolean')),'Invalid player production');
 requireValid(rows.filter(r=>r.draftRound!==null).length===150&&rows.reduce((n,r)=>n+r.starts,0)===production.starterReceipts&&Math.round(rows.reduce((n,r)=>n+Math.round(r.points*100),0))===Math.round(production.starterPoints*100),'Production totals mismatch');
 const byId=new Map(rows.map(r=>[r.playerId,r]));
 const results=planner.rows.map(candidate=>{
  const r=byId.get(candidate.playerId);
  if(r)requireValid(r.position===candidate.position,'Player position mismatch '+candidate.playerId);
  const starts=r?.starts??0,points=r?.points??0;
  const ranked=rows.filter(p=>p.position===candidate.position&&p.starts>0);
  const rank=starts?1+ranked.filter(p=>p.points>points).length:null;
  const result={...candidate,starts,points,pointsPerStart:starts?roundPoints(points/starts):null,positionRank:rank,positionRankCount:ranked.length,baseline:null,surplus:null,peerCount:0,peerDescription:null};
  if(!starts||candidate.conditionalRound===null)return result;
  const peers=rows.filter(p=>p.playerId!==candidate.playerId&&p.position===candidate.position&&p.draftRound!==null&&p.wasKeeper===false);
  for(const window of [2,4,Infinity]){
   const group=peers.filter(p=>Math.abs(p.draftRound-candidate.conditionalRound)<=window);
   if(group.length<5)continue;
   const baseline=median(group.map(p=>p.points));
   return {...result,baseline:roundPoints(baseline),surplus:roundPoints(points-baseline),peerCount:group.length,peerDescription:window===Infinity?'All same-position nonkeepers':'Round '+Math.max(1,candidate.conditionalRound-window)+'–'+Math.min(15,candidate.conditionalRound+window)+' nonkeepers'};
  }
  return result;
 });
 return {throughWeek:production.throughWeek,year:production.year,rows:results};
}
export function compareKeeperValue(a,b){
 return (b.surplus!==null)-(a.surplus!==null)||(b.surplus??0)-(a.surplus??0)||b.points-a.points||a.player.localeCompare(b.player);
}
