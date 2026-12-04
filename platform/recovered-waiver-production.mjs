// Scoped postclaim production: only complete archived transaction inventories.
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
export function buildRecoveredWaiverProduction(games,playoffs,starts,identity,claims,transactions,coverage){
 const finalWeeks=new Map(playoffs.filter(g=>g.round==='final').map(g=>[g.year,g.week]));
 const eligible=new Set(coverage.filter(c=>['archived_all_completed','cross_receipt_reviewed_observations'].includes(c.kind)&&finalWeeks.has(c.year)&&Array.isArray(c.weeks)&&c.weeks.length>=finalWeeks.get(c.year)&&c.weeks.every((w,i)=>w.week===i+1&&w.success===true)).map(c=>c.year));
 const owners=new Map(identity.map(r=>[r.year+':'+r.roster,norm(r.manager)]));
 const regular=new Set(games.filter(g=>g.stage==='regular').flatMap(g=>[[g.year,g.week,norm(g.home)].join(':'),[g.year,g.week,norm(g.away)].join(':')]));
 const tx=transactions.filter(t=>eligible.has(t.year)).sort((a,b)=>a.year-b.year||a.timestamp-b.timestamp||a.id.localeCompare(b.id));
 const byId=new Map(tx.map(t=>[t.year+':'+t.id,t]));assert.equal(byId.size,tx.length);
 const credited=new Set(),production=[],excluded=[];
 for(const c of claims.filter(c=>eligible.has(c.year)&&c.status==='complete').sort((a,b)=>a.year-b.year||a.week-b.week||a.id.localeCompare(b.id))){
  const t=byId.get(c.year+':'+c.id);
  if(!t||t.type!=='waiver'||t.teamIds.length!==1||c.managers.length!==1||t.faabBid!==c.bid||t.week!==c.week){excluded.push({year:c.year,id:c.id,reason:'missing or conflicting completed transaction'});continue}
  const roster=String(t.teamIds[0]),manager=owners.get(c.year+':'+roster);
  if(manager!==norm(c.managers[0])){excluded.push({year:c.year,id:c.id,reason:'owner mismatch'});continue}
  for(const playerId of [...new Set(c.payload.playerIds.map(String))].sort()){
   if(!t.adds.map(String).includes(playerId)){excluded.push({year:c.year,id:c.id,playerId,reason:'player not in transaction additions'});continue}
   // Any later ownership-changing event involving this player ends the window.
   // Same-week acquisition and exit starts are excluded because kickoff timing
   // is not established by the archived weekly starter records.
   const exit=tx.find(q=>q.year===t.year&&q.id!==t.id&&q.timestamp>=t.timestamp&&(q.adds.map(String).includes(playerId)||q.drops.map(String).includes(playerId)));
   const rows=starts.filter(s=>s.year===t.year&&String(s.roster)===roster&&String(s.playerId)===playerId&&s.week>t.week&&(!exit||s.week<exit.week)&&regular.has([s.year,s.week,manager].join(':'))).sort((a,b)=>a.week-b.week);
   if(!rows.length)continue;
   for(const s of rows){const k=[s.year,s.week,roster,playerId].join(':');assert(!credited.has(k),'Duplicate postclaim credit '+k);credited.add(k)}
   production.push({manager,year:t.year,week:t.week,playerId,bid:c.bid,points:rows.reduce((n,s)=>n+cents(s.points),0)/100,starts:rows.length,evidence:{transactionId:c.id,exitId:exit?.id??null,exitWeek:exit?.week??null,starterRows:rows}});
  }
 }
 const scope='Observed regular-season postclaim starter production in archived and cross-receipt reviewed transaction inventory seasons '+[...eligible].sort().join(', ')+'. Excludes acquisition and exit weeks, stops at next observed ownership event, excludes unverified claims; 2023–2025 provider completeness unverified; not full-career acquisition value.';
 const categories=[];
 const add=(id,title,rows,field,unit)=>{
  const rankings=rows.map(r=>({manager:r.manager,year:r.year,...(r.week?{week:r.week}:{}),...(r.playerId?{playerId:r.playerId}:{}),value:r[field],evidence:r.evidence})).sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager)||a.year-b.year||(a.week??0)-(b.week??0)||String(a.playerId??'').localeCompare(String(b.playerId??'')));
  let prior,rank;rankings.forEach((r,i)=>{assert(Number.isFinite(r.value),id);if(i===0||r.value!==prior)rank=i+1;prior=r.value;r.rank=rank});
  categories.push({id,title,direction:'high',unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 add('waiver-observed-points-high','Most observed starter points after one waiver acquisition',production,'points','pts');
 add('waiver-observed-starts-high','Most observed starts after one waiver acquisition',production,'starts','starts');
 add('waiver-zero-dollar-points-high','Most observed starter points after a zero-dollar waiver acquisition',production.filter(r=>r.bid===0),'points','pts');
 const groups=new Map();for(const p of production){const k=p.year+':'+p.manager;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}
 const seasons=[...groups.values()].map(a=>({manager:a[0].manager,year:a[0].year,points:a.reduce((n,r)=>n+cents(r.points),0)/100,starts:a.reduce((n,r)=>n+r.starts,0),evidence:a}));
 add('waiver-observed-season-points-high','Most observed postclaim starter points in a season',seasons,'points','pts');
 add('waiver-observed-season-starts-high','Most observed postclaim starts in a season',seasons,'starts','starts');
 return {categories,coverage:{eligibleYears:[...eligible].sort(),matchedProductiveClaims:production.length,creditedStarts:credited.size,excluded}};
}
