// Independent championship and keeper rank-one audit from box scores and SQL receipts.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
const median=values=>{const a=[...values].sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2:null};
try{
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(r=>{const c=JSON.parse(r.payload);return [c.id,c]}));
 const playoffs=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
 const boxes=JSON.parse(fs.readFileSync('data/championship_player_boxscores_2020_2025_v1.json','utf8')).games;
 const checks=[];
 function verify(id,rows){
  const c=candidates.get(id);assert(c,id);assert.equal(rows.length,c.entries,id+' population');
  const best=Math[c.direction==='low'?'min':'max'](...rows.map(r=>r.value));
  const key=r=>JSON.stringify([norm(r.manager),r.year??null,r.week??null,r.playerId??null,r.player??null,r.value]);
  assert.deepEqual(rows.filter(r=>r.value===best).map(key).sort(),c.holders.map(key).sort(),id+' rank-one evidence');
  checks.push({id,entries:rows.length,value:best,holders:[...new Set(rows.filter(r=>r.value===best).map(r=>r.manager))].sort()});
 }
 const seen=new Set();
 for(const b of boxes){
  const round=b.round==='championship'?'final':b.round;
  const manager=norm(b.champion),key=b.year+':'+round;assert(!seen.has(key));seen.add(key);
  const final=playoffs.filter(g=>g.year===b.year&&g.round==='final');assert.equal(final.length,1);assert.equal(norm(final[0].winner),manager);
  const game=playoffs.filter(g=>g.year===b.year&&g.week===b.week&&g.round===round&&norm(g.winner)===manager);
  assert.equal(game.length,1,key);
  const g=game[0],home=norm(g.home)===manager;assert.equal(cents(b.score),cents(home?g.homeScore:g.awayScore));assert.equal(cents(b.opponentScore),cents(home?g.awayScore:g.homeScore));
  assert.equal(b.starters.length,9);assert.equal(b.starters.reduce((s,p)=>s+cents(p.points),0),cents(b.score));
  assert.equal(b.starters.filter(p=>p.position==='QB').length,1);assert.equal(b.starters.filter(p=>p.position==='DEF').length,1);
 }
 for(const year of new Set(boxes.map(b=>b.year)))for(const round of ['semifinal','final'])assert(seen.has(year+':'+round));
 for(const round of ['championship','semifinal'])for(const p of ['QB','RB','WR','TE','DEF']){
  const a=boxes.filter(b=>b.round===round),prefix='champion-'+round+'-'+p.toLowerCase()+'-';
  const mark=(b,v)=>({manager:norm(b.champion),year:b.year,week:b.week,value:v});
  const individual=a.flatMap(b=>b.starters.filter(s=>s.position===p).map(s=>({...mark(b,cents(s.points)/100),player:s.name})));
  const grouped=a.map(b=>mark(b,b.starters.filter(s=>s.position===p).reduce((n,s)=>n+cents(s.points),0)/100));
  for(const suffix of ['max','min']){verify(prefix+'individual-starter-'+suffix,individual);verify(prefix+'position-group-'+suffix,grouped)}
 }
 // Join draft selections to the drafting roster's actual starts and restrict to recorded regular-season games.
 const picks=db.prepare(`
 SELECT d.year,d.roster,d.manager,d.player_id,d.round,d.keeper,d.receipt_key,json_extract(d.payload,'$.position') AS draft_position
 FROM draft_receipt d WHERE d.provider='sleeper' AND d.keeper IN (0,1)
 AND EXISTS(SELECT 1 FROM championship_matchup p WHERE json_extract(p.payload,'$.year')=d.year)
 `).all();
 const regular=new Set();
 for(const {payload} of db.prepare("SELECT payload FROM matchup WHERE json_extract(payload,'$.stage')='regular'").all()){
  const g=JSON.parse(payload);for(const m of [g.home,g.away])regular.add([g.year,g.week,norm(m)].join(':'));
 }
 const starts=db.prepare("SELECT year,week,roster,player_id,points,json_extract(payload,'$.position') AS position FROM starter").all();
 const byPick=new Map(),byPositionWeek=new Map();
 for(const s of starts){
  const k=[s.year,s.roster,s.player_id].join(':');if(!byPick.has(k))byPick.set(k,[]);byPick.get(k).push(s);
  const w=[s.year,s.week,s.position].join(':');if(!byPositionWeek.has(w))byPositionWeek.set(w,[]);byPositionWeek.get(w).push(cents(s.points));
 }
 const observed=picks.map(p=>{
  const manager=norm(p.manager),a=(byPick.get([p.year,p.roster,p.player_id].join(':'))??[]).filter(s=>regular.has([s.year,s.week,manager].join(':')));
  const pos=new Set(a.map(s=>s.position));
  return {...p,manager,playerId:p.player_id,starts:a.length,points:a.reduce((n,s)=>n+cents(s.points),0),position:pos.size===1?[...pos][0]:null,rows:a};
 });
 const keepers=observed.filter(p=>p.keeper===1),groups=new Map();
 for(const p of keepers){const k=p.year+':'+p.manager;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}
 const pairs=[...groups.values()].map(a=>{assert.equal(a.length,2);return {manager:a[0].manager,year:a[0].year,points:a.reduce((n,p)=>n+p.points,0),starts:a.reduce((n,p)=>n+p.starts,0),rows:a.flatMap(p=>p.rows)}});
 const mark=(r,value)=>({manager:r.manager,year:r.year,...(r.playerId?{playerId:r.playerId}:{}),value});
 for(const suffix of ['max','min']){
  verify('keeper-single-points-'+suffix,keepers.map(r=>mark(r,r.points/100)));
  verify('keeper-pair-points-'+suffix,pairs.map(r=>mark(r,r.points/100)));
  verify('keeper-pair-starts-'+suffix,pairs.map(r=>mark(r,r.starts)));
 }
 verify('keeper-late-round-points',keepers.filter(r=>r.round>=10).map(r=>mark(r,r.points/100)));
 for(const p of ['QB','RB','WR','TE'])verify('keeper-position-'+p.toLowerCase()+'-points',keepers.filter(r=>r.position===p).map(r=>mark(r,r.points/100)));
 const edges=pairs.flatMap(r=>{
  let edge=0;for(const s of r.rows){const a=byPositionWeek.get([s.year,s.week,s.position].join(':'))??[];if(a.length<2)return [];edge+=cents(s.points)-median(a)}
  return [mark(r,Math.round(edge)/100)];
 });
 for(const suffix of ['max','min'])verify('keeper-pair-median-edge-'+suffix,edges);
 const cohorts=new Map(),nonkeepers=observed.filter(p=>p.keeper===0&&p.draft_position&&Number.isInteger(p.round));
 for(const p of nonkeepers){const k=[p.year,p.round,p.draft_position].join(':');if(!cohorts.has(k))cohorts.set(k,[]);cohorts.get(k).push(p)}
 const returns=nonkeepers.flatMap(p=>{
  const peers=cohorts.get([p.year,p.round,p.draft_position].join(':')).filter(q=>q.playerId!==p.playerId);
  if(!peers.length)return [];
  return [mark(p,Math.round(p.points-median(peers.map(q=>q.points)))/100)];
 });
 for(const suffix of ['max','min'])verify('draft-peer-return-'+suffix,returns);
 assert.equal(checks.length,55);
 console.log('CHAMPIONSHIP KEEPER AUDIT '+JSON.stringify({status:'PASS',categories:checks.length,championLineups:boxes.length,keeperSelections:keepers.length,keeperPairs:pairs.length,nonkeeperPeerReturns:returns.length,checks}));
}finally{db.close()}
