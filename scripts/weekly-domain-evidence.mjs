// Provider evidence normalization. No writes, inference of bids, or historical mutations.
import assert from 'node:assert/strict';
export function buildWeeklyEvidence({league,year,week,providerWeek,matchups,transactions,players,rosterNames,games}){
 assert.equal(league,'1340027406009761792');assert.equal(year,2026);
 assert(Number.isInteger(week)&&week>=1&&week<=14&&providerWeek>week,'Week not finalized');
 assert.equal(rosterNames.size,10);assert.equal(matchups.length,10);assert.equal(games.length,5);
 const cents=n=>Math.round(n*100),ids=new Set(),scores=new Map();
 for(const g of games){
  assert.equal(g.year,year);assert.equal(g.week,week);assert.equal(g.stage,'regular');
  for(const [n,p] of [[g.home,g.homeScore],[g.away,g.awayScore]]){assert(!scores.has(n)&&Number.isFinite(p),'Invalid score candidate');scores.set(n,cents(p));}
 }
 const describe=id=>{const p=players[id];assert(p,'Missing player metadata '+id);const name=p.full_name||[p.first_name,p.last_name].filter(Boolean).join(' ');assert(name&&p.position,'Incomplete player metadata '+id);return {id,name,position:p.position};};
 const teams=matchups.map(r=>{
  const roster=r.roster_id,manager=rosterNames.get(roster);
  assert(manager&&!ids.has(roster),'Invalid roster '+roster);ids.add(roster);
  assert(Number.isFinite(r.points)&&cents(r.points)===scores.get(manager),'Starter matchup total differs from candidate');
  assert(Array.isArray(r.starters)&&Array.isArray(r.starters_points)&&r.starters.length===r.starters_points.length&&r.starters.length===9,'Incomplete starter slots '+manager);
  const seen=new Set(),rows=r.starters.flatMap((p,i)=>{
   const id=String(p),points=r.starters_points[i];assert(Number.isFinite(points),'Missing starter points');
   if(id==='0'){assert.equal(points,0,'Empty slot has nonzero points');return [];}
   assert(!seen.has(id),'Duplicate starter '+id);seen.add(id);
   const d=describe(id);return [[id,d.name,d.position,points]];
  });
  assert.equal(rows.reduce((n,p)=>n+cents(p[3]),0),cents(r.points),'Starter score sum mismatch '+manager);
  return {roster,players:rows};
 }).sort((a,b)=>a.roster-b.roster);
 assert(Array.isArray(transactions),'Missing explicit transaction window');
 const txIds=new Set(),claims=[],acquisitions=[],completed=[];
 for(const t of transactions){
  const id=String(t.transaction_id??'');assert(/^\d+$/.test(id)&&!txIds.has(id),'Missing or duplicate transaction ID');txIds.add(id);
  assert(['complete','failed'].includes(t.status),'Unresolved provider transaction '+id);
  const rosterIds=(t.roster_ids??[]).map(String);assert(rosterIds.length&&new Set(rosterIds).size===rosterIds.length&&rosterIds.every(r=>rosterNames.has(Number(r))),'Unknown transaction owner '+id);
  const adds=Object.keys(t.adds??{}),drops=Object.keys(t.drops??{});
  const timestamp=t.status_updated??t.created;assert(Number.isFinite(timestamp),'Missing transaction timestamp '+id);
  const date=new Date(timestamp).toISOString().slice(0,10);
  if(t.status==='complete')completed.push({id,type:t.type,date,timestamp,week,teamIds:rosterIds,adds,drops,sides:t.type==='trade'?rosterIds.map(teamId=>({teamId,adds:adds.filter(p=>String(t.adds[p])===teamId),drops:drops.filter(p=>String(t.drops[p])===teamId)})):null});
  if(t.type==='waiver'){
   const bid=t.settings?.waiver_bid;assert(Number.isSafeInteger(bid)&&bid>=0,'Missing explicit waiver bid '+id);
   assert(rosterIds.length===1&&adds.length>0&&adds.every(p=>String(t.adds[p])===rosterIds[0]),'Ambiguous waiver owner '+id);
   const archived=t.status==='complete';
   claims.push({id,week,bid,type:'waiver',status:t.status,rosterIds,playerIds:adds,archived,archiveType:archived?'waiver':null,rosterMatch:archived,playerMatch:archived});
  }
  if(t.status==='complete'&&['add','waiver'].includes(t.type)&&adds.length){
   assert(rosterIds.length===1&&adds.every(p=>String(t.adds[p])===rosterIds[0]),'Ambiguous acquisition owner '+id);
   acquisitions.push({id,date,week,type:t.type,teamIds:rosterIds,players:adds.map(describe)});
  }
 }
 return {schema:'fellas-weekly-domain-evidence-v1',status:'REVIEW_REQUIRED',league,year,week,providerWeek,source:'Sleeper public API explicit finalized matchup and transaction windows',starterWeek:{week,teams},transactionWindow:{week,count:transactions.length,ok:true},completedTransactions:completed,waiverReceipts:claims,acquisitionWeek:{week,tx:acquisitions},rawTransactions:transactions,rawMatchups:matchups.map(r=>({roster_id:r.roster_id,points:r.points,starters:r.starters,starters_points:r.starters_points})),playerMetadata:Object.fromEntries([...new Set([...teams.flatMap(t=>t.players.map(p=>p[0])),...acquisitions.flatMap(t=>t.players.map(p=>p.id))])].map(id=>[id,players[id]]))};
}
