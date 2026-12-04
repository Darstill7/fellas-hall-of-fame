// Independent SQLite audit of actual positional starts and completed-season FAAB.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const group=(a,k)=>{const m=new Map();for(const x of a){const key=k(x);if(!m.has(key))m.set(key,[]);m.get(key).push(x)}return [...m.values()]};
const payloads=t=>db.prepare('SELECT payload FROM '+t).all().map(x=>JSON.parse(x.payload));
try{
 const games=payloads('matchup').filter(g=>g.stage==='regular'&&g.year>=2020);
 const identities=payloads('identity'),owners=new Map(identities.map(x=>[x.year+':'+x.roster,norm(x.manager)]));
 const completed=new Set(payloads('championship_matchup').map(g=>g.year));
 const score=new Map(),rows=[];
 for(const g of games)for(const [m,p,o] of [[g.home,g.homeScore,g.away],[g.away,g.awayScore,g.home]]){const k=[g.year,g.week,norm(m)].join(':');assert(!score.has(k));score.set(k,{score:Math.round(p*100),opp:norm(o)});}
 const positions=['QB','RB','WR','TE','DEF'];
 for(const a of group(payloads('starter'),x=>[x.year,x.week,x.roster].join(':'))){
  const {year,week,roster}=a[0],manager=owners.get(year+':'+roster),key=[year,week,manager].join(':'),g=score.get(key);if(!g)continue;
  const p=a.map(x=>({id:x.playerId,pos:x.year===2025&&x.playerId==='12530'&&x.position==='DB'?'WR':x.position,c:Math.round(x.points*100)}));
  assert(p.length>=1&&p.length<=9&&new Set(p.map(x=>x.id)).size===p.length,key);
  assert(p.every(x=>positions.includes(x.pos)&&Number.isFinite(x.c)),key);
  assert.equal(p.reduce((s,x)=>s+x.c,0),g.score,key);
  assert(p.filter(x=>x.pos==='QB').length<=1&&p.filter(x=>x.pos==='DEF').length<=1,key);
  rows.push({year,week,manager,key,opp:g.opp,score:g.score,p});
 }
 const ix=new Map(rows.map(t=>[t.key,t]));assert.equal(ix.size,rows.length);assert.equal(rows.length,score.size,'Missing reconciled actual lineup');
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(x=>{const c=JSON.parse(x.payload);return[c.id,c]})),checks=[];
 const check=(id,a,low=false)=>{assert(a.length,id);const value=(low?Math.min:Math.max)(...a.map(x=>x.value)),holders=[...new Set(a.filter(x=>x.value===value).map(x=>x.manager))].sort(),c=candidates.get(id);assert(c,id);if(c.holders[0].value!==value||JSON.stringify([...new Set(c.holders.map(x=>norm(x.manager)))].sort())!==JSON.stringify(holders))console.log(JSON.stringify({discrepancy:id,independent:a.filter(x=>x.value===value),candidate:c.holders}));assert.equal(c.holders[0].value,value,id);assert.deepEqual([...new Set(c.holders.map(x=>norm(x.manager)))].sort(),holders,id);checks.push({id,value,holders})};
 const sum=(t,p)=>t.p.filter(x=>x.pos===p).reduce((s,x)=>s+x.c,0);
 for(const p of positions){
  const pre=p.toLowerCase()+'-';
  for(const low of [false,true]){
   const suffix=low?'min':'max';
   check(pre+'individual-starter-'+suffix,rows.flatMap(t=>t.p.filter(x=>x.pos===p).map(x=>({manager:t.manager,value:x.c/100}))),low);
   check(pre+'position-group-'+suffix,rows.map(t=>({manager:t.manager,value:sum(t,p)/100})),low);
   const season=group(rows.filter(t=>completed.has(t.year)),t=>t.year+':'+t.manager).filter(a=>a.length>=13);
   const career=group(rows,t=>t.manager).filter(a=>a.length>=50);
   for(const [k,g] of [['completed-season',season],['observed-career',career]])check(pre+k+'-average-'+suffix,g.map(a=>({manager:a[0].manager,value:Math.round(a.reduce((s,t)=>s+sum(t,p),0)/a.length)/100})),low);
   check(pre+'completed-season-total-'+suffix,season.map(a=>({manager:a[0].manager,value:a.reduce((s,t)=>s+sum(t,p),0)/100})),low);
  }
  check(pre+'observed-career-total-max',group(rows,t=>t.manager).map(a=>({manager:a[0].manager,value:a.reduce((s,t)=>s+sum(t,p),0)/100})));
  const weeks=group(rows,t=>t.year+':'+t.week);assert(weeks.every(a=>a.length===10));
  const winners=weeks.flatMap(a=>a.filter(t=>sum(t,p)===Math.max(...a.map(t=>sum(t,p)))));
  check(pre+'weekly-scoring-titles-max',group(winners,t=>t.manager).map(a=>({manager:a[0].manager,value:a.length})));
  check(pre+'season-weekly-titles-max',group(winners.filter(t=>completed.has(t.year)),t=>t.year+':'+t.manager).map(a=>({manager:a[0].manager,value:a.length})));
  const runs=[];for(const a of group(winners,t=>t.year+':'+t.manager)){let n=0,prev=-1;for(const t of a.sort((a,b)=>a.week-b.week)){n=t.week===prev+1?n+1:1;prev=t.week;runs.push({manager:t.manager,value:n})}}
  check(pre+'consecutive-weekly-titles-max',runs);
  check(pre+'largest-team-scoring-share-max',rows.filter(t=>t.score>0).map(t=>({manager:t.manager,value:Math.round(sum(t,p)/t.score*10000)/100})));
  const pairs=rows.map(t=>({...t,edge:sum(t,p)-sum(ix.get([t.year,t.week,t.opp].join(':')),p)}));
  check(pre+'highest-position-score-in-loss-max',pairs.filter(t=>t.edge<0).map(t=>({manager:t.manager,year:t.year,week:t.week,opponent:t.opp,opponentPoints:sum(ix.get([t.year,t.week,t.opp].join(':')),p)/100,value:sum(t,p)/100})));
  check(pre+'largest-head-to-head-position-edge-max',pairs.map(t=>({manager:t.manager,value:t.edge/100})));
 }
 assert.equal(checks.length,85);
 const covered=new Set(db.prepare('SELECT year,through_week FROM waiver_receipt_coverage').all().filter(x=>completed.has(x.year)&&x.through_week>=18).map(x=>x.year));
 const claims=db.prepare('SELECT * FROM waiver_receipt').all().filter(x=>covered.has(x.year)).map(x=>({...x,managers:JSON.parse(x.managers).map(norm)}));
 const season=identities.filter(x=>covered.has(x.year)).map(x=>{const manager=norm(x.manager),a=claims.filter(c=>c.year===x.year&&c.managers.includes(manager)),won=a.filter(c=>c.status==='complete');return{manager,year:x.year,completedClaims:won.length,paidWins:won.filter(c=>c.bid>0).length,zeroDollarWins:won.filter(c=>c.bid===0).length,failedClaims:a.filter(c=>c.status==='failed').length,completedBidSpend:won.reduce((s,c)=>s+c.bid,0)}});
 for(const key of ['completedClaims','paidWins','zeroDollarWins','failedClaims','completedBidSpend']){
  for(const low of [false,true])check('faab-season-'+key+'-'+(low?'min':'max'),season.map(x=>({manager:x.manager,value:x[key]})),low);
  check('faab-career-'+key+'-max',group(season,x=>x.manager).map(a=>({manager:a[0].manager,value:a.reduce((s,x)=>s+x[key],0)})));
 }
 check('faab-largest-winning-bid',claims.filter(x=>x.status==='complete').map(x=>({manager:x.managers[0],value:x.bid})));
 assert.equal(checks.length,101);assert.equal(new Set(checks.map(c=>c.id)).size,101);
 console.log(JSON.stringify({status:'RESEARCH_ONLY',lineups:rows.length,expected:score.size,checks},null,2));
}finally{db.close()}
