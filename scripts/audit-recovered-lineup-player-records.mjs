// Read-only independent audit of observed lineup calculations and player-owned champion records.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()]};
try{
 const evidence=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=?').all(domain).map(r=>JSON.parse(r.payload));
 const candidates=new Map([...evidence('recoveredRecordCandidate'),...evidence('recoveredPlayerRecord')].map(c=>[c.id,c]));
 const checks=[];
 function verify(id,rows){
  const c=candidates.get(id);assert(c,id);assert.equal(rows.length,c.entries,id+' population');
  assert(rows.length>0,id+' empty population');
  const best=Math[c.direction==='low'?'min':'max'](...rows.map(r=>r.value));
  const key=r=>JSON.stringify(c.ownerType==='player'?[r.playerId,r.value]:[norm(r.manager),r.year??null,r.week??null,r.value]);
  assert.deepEqual(rows.filter(r=>r.value===best).map(key).sort(),c.holders.map(key).sort(),id+' rank-one evidence');
  checks.push({id,entries:rows.length,value:best,holders:[...new Set(rows.filter(r=>r.value===best).map(r=>r.playerId??r.manager))].sort()});
 }
 const official=new Map();
 for(const {payload} of db.prepare("SELECT payload FROM matchup WHERE json_extract(payload,'$.stage')='regular'").all()){
  const g=JSON.parse(payload);
  for(const [manager,actual,against] of [[g.home,g.homeScore,g.awayScore],[g.away,g.awayScore,g.homeScore]]){
   const k=[g.year,g.week,norm(manager)].join(':');assert(!official.has(k));official.set(k,{actual:cents(actual),against:cents(against)});
  }
 }
 const accepted=[],seen=new Set();let observed=0;
 for(let year=2020;year<=2025;year++){
  const doc=JSON.parse(fs.readFileSync('data-integrity/lineup-audit-staging-'+year+'.json','utf8'));assert.equal(doc.year,year);
  for(const x of doc.rows){
   observed++;
   const manager=year===2023&&x.manager==='JMid'?'Evans':norm(x.manager),k=[year,x.week,manager].join(':');
   assert(!seen.has(k));seen.add(k);const g=official.get(k);
   if(!g||![x.actual,x.optimal,x.gap,x.accuracy].every(Number.isFinite)||cents(x.actual)!==g.actual||cents(x.optimal)-g.actual!==cents(x.gap)||x.optimal<=0||x.gap<0)continue;
   assert(Math.abs(100*x.actual/x.optimal-x.accuracy)<.001,k);
   accepted.push({manager,year,week:x.week,actual:g.actual,against:g.against,optimal:cents(x.optimal),gap:cents(x.gap),efficiency:Math.round(x.actual/x.optimal*10000),optimalCount:Number(cents(x.gap)===0),correctable:Number(g.actual<g.against&&cents(x.optimal)>g.against)});
  }
 }
 const mark=(r,v)=>({manager:r.manager,...(r.year?{year:r.year}:{}),...(r.week?{week:r.week}:{}),value:v});
 verify('lineup-week-gap-max',accepted.map(r=>mark(r,r.gap/100)));
 verify('lineup-week-efficiency-min',accepted.map(r=>mark(r,r.efficiency/100)));
 verify('lineup-week-optimum-max',accepted.map(r=>mark(r,r.optimal/100)));
 verify('lineup-loss-gap-max',accepted.filter(r=>r.actual<r.against).map(r=>mark(r,r.gap/100)));
 for(const [kind,min] of [['season',12],['career',50]]){
  const rows=group(accepted,r=>kind==='season'?r.year+':'+r.manager:r.manager).filter(a=>a.length>=min).map(a=>({manager:a[0].manager,...(kind==='season'?{year:a[0].year}:{}),meanGap:Math.round(a.reduce((n,r)=>n+r.gap,0)/a.length),efficiency:Math.round(a.reduce((n,r)=>n+r.efficiency,0)/a.length),optimal:a.reduce((n,r)=>n+r.optimalCount,0),correctable:a.reduce((n,r)=>n+r.correctable,0)}));
  for(const suffix of ['max','min']){
   verify('lineup-'+kind+'-mean-gap-'+suffix,rows.map(r=>mark(r,r.meanGap/100)));
   verify('lineup-'+kind+'-efficiency-'+suffix,rows.map(r=>mark(r,r.efficiency/100)));
  }
  verify('lineup-'+kind+'-optimal-count-max',rows.map(r=>mark(r,r.optimal)));
  verify('lineup-'+kind+'-correctable-loss-count-max',rows.map(r=>mark(r,r.correctable)));
 }
 const lc=evidence('recoveredLineupCoverage')[0];assert.equal(lc.observations,observed);assert.equal(lc.accepted,accepted.length);assert.equal(checks.length,16);
 // Verify unique exact name-position links against stable IDs using SQL DISTINCT.
 const links=db.prepare(`SELECT lower(trim(json_extract(payload,'$.name'))) AS name,json_extract(payload,'$.position') AS position,count(DISTINCT player_id) AS ids,min(player_id) AS playerId FROM starter GROUP BY name,position`).all();
 const ids=new Map(links.filter(r=>r.ids===1).map(r=>[r.name+'|'+r.position,r.playerId]));
 const boxes=JSON.parse(fs.readFileSync('data/championship_player_boxscores_2020_2025_v1.json','utf8')).games;
 const playoff=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
 const all=[];
 for(const b of boxes){
  const round=b.round==='championship'?'final':b.round,manager=norm(b.champion);
  const final=playoff.filter(g=>g.year===b.year&&g.round==='final');assert.equal(final.length,1);assert.equal(norm(final[0].winner),manager);
  const g=playoff.filter(g=>g.year===b.year&&g.week===b.week&&g.round===round&&norm(g.winner)===manager);assert.equal(g.length,1);
  const home=norm(g[0].home)===manager;assert.equal(cents(b.score),cents(home?g[0].homeScore:g[0].awayScore));assert.equal(cents(b.opponentScore),cents(home?g[0].awayScore:g[0].homeScore));
  assert.equal(b.starters.length,9);assert.equal(b.starters.reduce((n,p)=>n+cents(p.points),0),cents(b.score));
  for(const p of b.starters)all.push({playerId:ids.get(p.name.trim().toLowerCase()+'|'+p.position)??null,position:p.position,year:b.year,round,points:cents(p.points),margin:cents(b.score)-cents(b.opponentScore)});
 }
 const linked=all.filter(r=>r.playerId!==null);
 const pm=(r,v)=>({playerId:r.playerId,value:v});
 for(const round of ['semifinal','final']){
  const a=linked.filter(r=>r.round===round),label=round==='final'?'championship':round;
  for(const suffix of ['max','min'])verify('player-champion-'+label+'-score-'+suffix,a.map(r=>pm(r,r.points/100)));
  for(const p of ['QB','RB','WR','TE','DEF'])verify('player-champion-'+label+'-'+p.toLowerCase()+'-max',a.filter(r=>r.position===p).map(r=>pm(r,r.points/100)));
 }
 const career=group(linked,r=>r.playerId);
 verify('player-champion-run-career-points',career.map(a=>pm(a[0],a.reduce((n,r)=>n+r.points,0)/100)));
 verify('player-champion-run-career-starts',career.map(a=>pm(a[0],a.length)));
 verify('player-champion-title-starts',career.map(a=>pm(a[0],new Set(a.filter(r=>r.round==='final').map(r=>r.year)).size)));
 verify('player-champion-single-run-points',group(linked,r=>r.playerId+':'+r.year).map(a=>pm(a[0],a.reduce((n,r)=>n+r.points,0)/100)));
 verify('player-champion-close-final-max',linked.filter(r=>r.round==='final'&&r.margin<=500).map(r=>pm(r,r.points/100)));
 const pc=evidence('recoveredPlayerCoverage')[0];assert.equal(pc.observed,all.length);assert.equal(pc.linked,linked.length);assert.equal(pc.unlinked.length,all.length-linked.length);
 assert.equal(checks.length,35);
 console.log('LINEUP PLAYER AUDIT '+JSON.stringify({status:'PASS',categories:checks.length,lineupObservations:observed,acceptedLineups:accepted.length,championStarterObservations:all.length,linkedPlayers:linked.length,unresolved:all.length-linked.length,checks}));
}finally{db.close()}
