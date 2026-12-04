// Independent transaction and waiver leader audit from central analytical facts.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const q=(s,...a)=>db.prepare(s).all(...a);
const ev=d=>q('SELECT payload FROM evidence WHERE domain=?',d).map(r=>JSON.parse(r.payload));
const norm=n=>n==='Tom'?'Thommy':n;
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const group=(a,k)=>{const m=new Map();for(const x of a){const z=k(x);if(!m.has(z))m.set(z,[]);m.get(z).push(x)}return [...m.values()]};
const candidates=new Map(ev('recoveredRecordCandidate').map(c=>[c.id,c]));
const checks=[],failures=[];
function check(id,rows,low=false){
 assert(rows.length,id);const value=(low?Math.min:Math.max)(...rows.map(r=>r.value));
 const sig=r=>JSON.stringify([norm(r.manager),r.year??null,r.week??null,r.playerId??null]);
 const expected=rows.filter(r=>r.value===value).map(sig).sort(),c=candidates.get(id);assert(c,id);
 const actual=c.holders.map(sig).sort();
 if(c.holders.some(r=>r.value!==value)||JSON.stringify(expected)!==JSON.stringify(actual))failures.push({id,value,expected,actual,candidateValue:c.holders[0]?.value});
 checks.push({id,value,holders:expected});
}
try{
 const tx=ev('reviewedTransactionAnalysis'),cov=ev('reviewedTransactionAnalysisCoverage');
 const years=[2020,2021,2022,2023,2024,2025];assert.deepEqual(cov.map(c=>c.year).sort(),years);
 const owners=q('SELECT year,roster,manager FROM identity').filter(r=>years.includes(r.year));
 const season=[],weeks=[];
 function count(a,roster,year){
  const non=a.filter(t=>t.type!=='trade'),tr=a.filter(t=>t.type==='trade'),adds=non.flatMap(t=>[...new Set(t.adds.map(String))]);
  return {events:a.length,adds:adds.length,drops:sum(non,t=>new Set(t.drops.map(String)).size),freeAgents:sum(non.filter(t=>['add','free_agent'].includes(t.type)),t=>new Set(t.adds.map(String)).size),trades:tr.length,distinctPlayers:new Set(adds).size,activeWeeks:new Set(a.map(t=>t.week)).size,reacquisitions:adds.length-new Set(adds).size,partners:new Set(tr.flatMap(t=>t.teamIds.map(String).filter(x=>x!==roster).map(x=>{const o=owners.find(y=>y.year===year&&y.roster===x);assert(o);return norm(o.manager)}))).size};
 }
 for(const o of owners){
  const a=tx.filter(t=>t.year===o.year&&t.teamIds.map(String).includes(o.roster)&&['waiver','add','free_agent','drop','trade'].includes(t.type));
  const base={year:o.year,manager:norm(o.manager)};
  season.push({...base,...count(a,o.roster,o.year)});
  for(const w of cov.find(c=>c.year===o.year).weeks)weeks.push({...base,week:w.week,...count(a.filter(t=>t.week===w.week),o.roster,o.year)});
 }
 const metric=(id,a,k,low=false)=>check(id,a.map(r=>({manager:r.manager,year:r.year,week:r.week,playerId:r.playerId,value:r[k]})),low);
 for(const k of ['events','adds','drops','freeAgents','trades','distinctPlayers','activeWeeks','reacquisitions'])for(const low of [false,true])metric('transaction-season-'+k+'-'+(low?'min':'max'),season,k,low);
 for(const k of ['events','adds','drops'])metric('transaction-week-'+k+'-max',weeks,k);
 metric('transaction-season-partners-max',season,'partners');
 for(const k of ['events','adds','drops','trades'])metric('transaction-career-'+k+'-max',group(season,r=>r.manager).map(a=>({manager:a[0].manager,[k]:sum(a,r=>r[k])})),k);
 const starts=q("SELECT s.year,s.week,s.roster,s.player_id,s.points,i.manager FROM starter s JOIN identity i ON i.year=s.year AND i.roster=s.roster WHERE EXISTS(SELECT 1 FROM matchup m WHERE m.year=s.year AND m.week=s.week AND m.stage='regular' AND (m.home=i.manager OR m.away=i.manager OR (i.manager='Tom' AND (m.home='Thommy' OR m.away='Thommy'))))");
 const claims=q("SELECT * FROM waiver_receipt WHERE status='complete'").filter(c=>years.includes(c.year));
 const production=[],credited=new Set();
 for(const c of claims){
  const t=tx.find(t=>t.year===c.year&&t.id===c.id);
  assert(t&&t.type==='waiver'&&t.teamIds.length===1&&t.faabBid===c.bid&&t.week===c.week,c.id);
  const roster=String(t.teamIds[0]),o=owners.find(o=>o.year===c.year&&o.roster===roster);assert(o);
  for(const playerId of [...new Set(JSON.parse(c.payload).playerIds.map(String))]){
   assert(t.adds.map(String).includes(playerId),c.id);
   const subsequent=tx.filter(x=>x.year===c.year&&x.id!==c.id&&x.timestamp>=t.timestamp&&[...x.adds,...x.drops].map(String).includes(playerId)).sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id));
   const end=subsequent[0]?.week??Infinity;
   const a=starts.filter(s=>s.year===c.year&&s.roster===roster&&s.player_id===playerId&&s.week>c.week&&s.week<end);
   if(!a.length)continue;
   for(const s of a){const k=[s.year,s.week,s.roster,s.player_id].join(':');assert(!credited.has(k),k);credited.add(k)}
   production.push({manager:norm(o.manager),year:c.year,week:c.week,playerId,bid:c.bid,points:sum(a,s=>Math.round(s.points*100))/100,starts:a.length});
  }
 }
 metric('waiver-observed-points-high',production,'points');metric('waiver-observed-starts-high',production,'starts');metric('waiver-zero-dollar-points-high',production.filter(p=>p.bid===0),'points');
 const totals=group(production,p=>p.year+':'+p.manager).map(a=>({manager:a[0].manager,year:a[0].year,points:sum(a,p=>Math.round(p.points*100))/100,starts:sum(a,p=>p.starts)}));
 metric('waiver-observed-season-points-high',totals,'points');metric('waiver-observed-season-starts-high',totals,'starts');
 assert.equal(checks.length,29);
 console.log(JSON.stringify({status:failures.length?'FAIL':'PASS',checks,failures,years,transactions:tx.length,productiveClaims:production.length,creditedStarts:credited.size}));
 assert.deepEqual(failures,[]);
}finally{db.close()}
