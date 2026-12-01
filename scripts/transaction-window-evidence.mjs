// Independent transaction observations never imply finalized matchup scores.
import assert from 'node:assert/strict';
export function normalizeTransactionWindow({week,transactions,players,rosterNames}){
 assert(Number.isInteger(week)&&week>=1&&week<=18);
 const describe=id=>{const p=players[id];assert(p,'Missing player metadata '+id);const name=p.full_name||[p.first_name,p.last_name].filter(Boolean).join(' ');assert(name&&p.position,'Incomplete player metadata '+id);return {id,name,position:p.position};};
 assert(Array.isArray(transactions),'Missing explicit transaction window');
 const txIds=new Set(),claims=[],acquisitions=[],completed=[];
 for(const t of transactions){
  const id=String(t.transaction_id??'');assert(/^\d+$/.test(id)&&!txIds.has(id),'Missing or duplicate transaction ID');txIds.add(id);
  assert(['complete','failed'].includes(t.status),'Unresolved provider transaction '+id);
  const rosterIds=(t.roster_ids??[]).map(String);assert(rosterIds.length&&new Set(rosterIds).size===rosterIds.length&&rosterIds.every(r=>rosterNames.has(Number(r))),'Unknown transaction owner '+id);
  const adds=Object.keys(t.adds??{}),drops=Object.keys(t.drops??{});
  const timestamp=t.status_updated??t.created;assert(Number.isFinite(timestamp),'Missing transaction timestamp '+id);
  const date=new Date(timestamp).toISOString().slice(0,10);
  if(t.status==='complete')completed.push({id,type:t.type==='free_agent'?'add':t.type,date,timestamp,week,teamIds:rosterIds,adds,drops,sides:t.type==='trade'?rosterIds.map(teamId=>({teamId,adds:adds.filter(p=>String(t.adds[p])===teamId),drops:drops.filter(p=>String(t.drops[p])===teamId)})):null});
  if(t.type==='waiver'){
   const bid=t.settings?.waiver_bid;assert(Number.isSafeInteger(bid)&&bid>=0,'Missing explicit waiver bid '+id);
   assert(rosterIds.length===1&&adds.length>0&&adds.every(p=>String(t.adds[p])===rosterIds[0]),'Ambiguous waiver owner '+id);
   const archived=t.status==='complete';
   claims.push({id,week,bid,type:'waiver',status:t.status,rosterIds,playerIds:adds,archived,archiveType:archived?'waiver':null,rosterMatch:archived,playerMatch:archived});
  }
  if(t.status==='complete'&&['add','free_agent','waiver'].includes(t.type)&&adds.length){
   assert(rosterIds.length===1&&adds.every(p=>String(t.adds[p])===rosterIds[0]),'Ambiguous acquisition owner '+id);
   acquisitions.push({id,date,week,type:t.type==='free_agent'?'add':t.type,teamIds:rosterIds,players:adds.map(describe)});
  }
 }
 return {transactionWindow:{week,count:transactions.length,ok:true},completedTransactions:completed,waiverReceipts:claims,acquisitionWeek:{week,tx:acquisitions}};
}
