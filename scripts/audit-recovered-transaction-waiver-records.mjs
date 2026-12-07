// Independent transaction and postclaim rank-one audit, using relational source receipts.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
try{
 const evidence=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=?').all(domain).map(r=>JSON.parse(r.payload));
 const candidates=new Map(evidence('recoveredRecordCandidate').map(c=>[c.id,c]));
 const finals=db.prepare("SELECT payload FROM championship_matchup WHERE round='final'").all().map(r=>JSON.parse(r.payload));
 const windows=evidence('transactionCoverage').filter(c=>c.kind==='archived_all_completed'&&Array.isArray(c.weeks)&&c.weeks.every((w,i)=>w.week===i+1&&w.success===true));
 const eligible=(aggregate)=>new Map(windows.filter(c=>finals.some(g=>g.year===c.year&&c.weeks.length>=(aggregate?Math.max(g.week,...(g.weeksCovered??[])):g.week))).map(c=>[c.year,c.weeks.length]));
 const years=eligible(true),waiverYears=eligible(false);
 const owners=db.prepare('SELECT year,roster,manager FROM identity').all().map(r=>({...r,manager:norm(r.manager)}));
 const ownerMap=new Map(owners.map(r=>[r.year+':'+r.roster,r.manager]));
 const participation=db.prepare(`
 SELECT t.year,t.id,t.type,CAST(json_extract(t.payload,'$.week') AS INTEGER) AS week,
 CAST(j.value AS TEXT) AS roster,t.payload
 FROM transaction_fact t JOIN json_each(t.payload,'$.teamIds') j
 WHERE t.type IN ('waiver','add','free_agent','trade')
 `).all().filter(r=>years.has(r.year)).map(r=>({...r,tx:JSON.parse(r.payload)}));
 const perRoster=group(participation,r=>r.year+':'+r.roster);
 function summarize(manager,year,a,week){
  const adds=a.filter(r=>r.type!=='trade').flatMap(r=>[...new Set(r.tx.adds.map(String))]);
  const drops=a.filter(r=>r.type!=='trade').flatMap(r=>[...new Set(r.tx.drops.map(String))]);
  const partners=new Set(a.filter(r=>r.type==='trade').flatMap(r=>r.tx.teamIds.map(String).filter(x=>x!==r.roster).map(x=>ownerMap.get(year+':'+x))));
  assert(!partners.has(undefined));assert.equal(new Set(a.map(r=>r.id)).size,a.length);
  return {manager,year,...(week?{week}:{}),events:a.length,adds:adds.length,drops:drops.length,freeAgents:a.filter(r=>['add','free_agent'].includes(r.type)).reduce((n,r)=>n+new Set(r.tx.adds.map(String)).size,0),trades:a.filter(r=>r.type==='trade').length,distinctPlayers:new Set(adds).size,activeWeeks:new Set(a.map(r=>r.week)).size,reacquisitions:adds.length-new Set(adds).size,partners:partners.size};
 }
 const seasons=[],weeks=[];
 for(const o of owners.filter(r=>years.has(r.year))){
  const a=perRoster.get(o.year+':'+o.roster)??[];
  assert(a.every(r=>r.week>=1&&r.week<=years.get(o.year)));
  seasons.push(summarize(o.manager,o.year,a));
  for(let w=1;w<=years.get(o.year);w++)weeks.push(summarize(o.manager,o.year,a.filter(r=>r.week===w),w));
 }
 const checks=[];
 function verify(id,rows){
  const c=candidates.get(id);assert(c,id);assert.equal(rows.length,c.entries,id+' population');
  const best=Math[c.direction==='low'?'min':'max'](...rows.map(r=>r.value));
  const key=r=>JSON.stringify([norm(r.manager),r.year??null,r.week??null,r.playerId??null,r.value]);
  assert.deepEqual(rows.filter(r=>r.value===best).map(key).sort(),c.holders.map(key).sort(),id+' rank-one evidence');
  checks.push({id,entries:rows.length,value:best,holders:[...new Set(rows.filter(r=>r.value===best).map(r=>r.manager))].sort()});
 }
 const mark=(r,value)=>({manager:r.manager,...(r.year?{year:r.year}:{}),...(r.week?{week:r.week}:{}),...(r.playerId?{playerId:r.playerId}:{}),value});
 for(const field of ['events','adds','drops','freeAgents','trades','distinctPlayers','activeWeeks','reacquisitions'])for(const suffix of ['max','min'])verify('transaction-season-'+field+'-'+suffix,seasons.map(r=>mark(r,r[field])));
 for(const field of ['events','adds','drops'])verify('transaction-week-'+field+'-max',weeks.map(r=>mark(r,r[field])));
 verify('transaction-season-partners-max',seasons.map(r=>mark(r,r.partners)));
 for(const field of ['events','adds','drops','trades'])verify('transaction-career-'+field+'-max',[...group(seasons,r=>r.manager)].map(([manager,a])=>({manager,value:a.reduce((n,r)=>n+r[field],0)})));
 assert.equal(checks.length,24);
 // Reconstruct postclaim production from claims matched to transaction IDs and
 // later player-changing events. Exclude both boundary weeks.
 const regular=new Set();
 for(const {payload} of db.prepare("SELECT payload FROM matchup WHERE json_extract(payload,'$.stage')='regular'").all()){
  const g=JSON.parse(payload);for(const m of [g.home,g.away])regular.add([g.year,g.week,norm(m)].join(':'));
 }
 const tx=db.prepare('SELECT payload FROM transaction_fact').all().map(r=>JSON.parse(r.payload)).filter(t=>waiverYears.has(t.year)).sort((a,b)=>a.year-b.year||a.timestamp-b.timestamp||a.id.localeCompare(b.id));
 const txById=new Map(tx.map(t=>[t.year+':'+t.id,t]));
 const events=new Map();
 for(const t of tx)for(const p of new Set([...t.adds,...t.drops].map(String))){const k=t.year+':'+p;if(!events.has(k))events.set(k,[]);events.get(k).push(t)}
 const starts=db.prepare('SELECT year,week,roster,player_id,points FROM starter').all();
 const startByPlayer=group(starts,s=>[s.year,s.roster,s.player_id].join(':'));
 const credited=new Set(),production=[];
 for(const c of db.prepare("SELECT * FROM waiver_receipt WHERE status='complete'").all().filter(r=>waiverYears.has(r.year))){
  const t=txById.get(c.year+':'+c.id),managers=JSON.parse(c.managers),payload=JSON.parse(c.payload);
  if(!t||t.type!=='waiver'||t.teamIds.length!==1||managers.length!==1||t.faabBid!==c.bid||t.week!==c.week)continue;
  const roster=String(t.teamIds[0]),manager=ownerMap.get(c.year+':'+roster);
  if(manager!==norm(managers[0]))continue;
  for(const playerId of new Set(payload.playerIds.map(String))){
   if(!t.adds.map(String).includes(playerId))continue;
   const exit=(events.get(c.year+':'+playerId)??[]).find(q=>q.id!==t.id&&q.timestamp>=t.timestamp);
   const a=(startByPlayer.get([c.year,roster,playerId].join(':'))??[]).filter(s=>s.week>t.week&&(!exit||s.week<exit.week)&&regular.has([s.year,s.week,manager].join(':')));
   if(!a.length)continue;
   for(const s of a){const k=[s.year,s.week,roster,playerId].join(':');assert(!credited.has(k),k);credited.add(k)}
   production.push({manager,year:c.year,week:t.week,playerId,bid:c.bid,points:a.reduce((n,s)=>n+Math.round(s.points*100),0),starts:a.length});
  }
 }
 verify('waiver-observed-points-high',production.map(r=>mark(r,r.points/100)));
 verify('waiver-observed-starts-high',production.map(r=>mark(r,r.starts)));
 verify('waiver-zero-dollar-points-high',production.filter(r=>r.bid===0).map(r=>mark(r,r.points/100)));
 const totals=[...group(production,r=>r.year+':'+r.manager).values()].map(a=>({manager:a[0].manager,year:a[0].year,points:a.reduce((n,r)=>n+r.points,0),starts:a.reduce((n,r)=>n+r.starts,0)}));
 verify('waiver-observed-season-points-high',totals.map(r=>mark(r,r.points/100)));
 verify('waiver-observed-season-starts-high',totals.map(r=>mark(r,r.starts)));
 const coverage=evidence('recoveredWaiverProductionCoverage')[0];assert.equal(coverage.creditedStarts,credited.size);assert.equal(coverage.matchedProductiveClaims,production.length);
 assert.equal(checks.length,29);
 console.log('TRANSACTION WAIVER AUDIT '+JSON.stringify({status:'PASS',categories:checks.length,transactionYears:[...years.keys()].sort(),waiverYears:[...waiverYears.keys()].sort(),managerSeasons:seasons.length,creditedStarts:credited.size,checks}));
}finally{db.close()}
