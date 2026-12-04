// Independent SQL/receipt audit of championship and draft leaders; no generator imports.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const q=(s,...a)=>db.prepare(s).all(...a);
const evidence=d=>q('SELECT payload FROM evidence WHERE domain=?',d).map(r=>JSON.parse(r.payload));
const cents=x=>Math.round(x*100);
const norm=x=>x==='Tom'?'Thommy':x;
const median=a=>{a=[...a].sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2};
const group=(a,k)=>{const m=new Map();for(const x of a){const z=k(x);if(!m.has(z))m.set(z,[]);m.get(z).push(x)}return [...m.values()]};
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const candidates=new Map([...evidence('recoveredRecordCandidate'),...evidence('recoveredPlayerRecord')].map(c=>[c.id,c]));
const checks=[],failures=[];
function check(id,rows,low=false,player=false){
 assert(rows.length,id);const value=(low?Math.min:Math.max)(...rows.map(r=>r.value));
 const c=candidates.get(id);assert(c,id);
 const signature=r=>JSON.stringify([player?String(r.playerId):norm(r.manager),...(player?[]:[r.year??null,r.week??null,r.playerId??null,r.player??null])]);
 const expected=rows.filter(r=>r.value===value).map(signature).sort(),actual=c.holders.map(signature).sort();
 if(c.holders.some(r=>r.value!==value)||JSON.stringify(expected)!==JSON.stringify(actual))failures.push({id,value,expected,actual,candidateValue:c.holders[0]?.value});
 checks.push({id,value,holders:expected});
}
try{
 const boxes=evidence('championLineup');assert.equal(boxes.length,12);
 const raw=q('SELECT payload FROM starter').map(r=>JSON.parse(r.payload));
 const regular=q("SELECT year,week,home,away FROM matchup WHERE stage='regular'");
 const reg=new Set(regular.flatMap(g=>[g.home,g.away].map(m=>[g.year,g.week,norm(m)].join(':'))));
 const completed=new Set(q('SELECT DISTINCT m.year FROM championship_matchup c JOIN matchup m ON m.id=c.matchup_id').map(r=>r.year));
 const starts=raw.map(s=>({...s,score:cents(s.points)}));
 const playerRows=[];
 for(const b of boxes){
  const [g]=q('SELECT m.*,c.round FROM matchup m JOIN championship_matchup c ON c.matchup_id=m.id WHERE m.id=?',b.matchupId);
  assert(g&&g.round===b.round,b.matchupId);const home=norm(g.home)===norm(b.manager);assert(home||norm(g.away)===norm(b.manager));
  assert.equal(cents(b.score),cents(home?g.home_score:g.away_score));assert.equal(cents(b.opponentScore),cents(home?g.away_score:g.home_score));
  assert.equal(b.starters.length,9);assert.equal(sum(b.starters,p=>cents(p.points)),cents(b.score));assert(b.score>b.opponentScore);
  for(const p of b.starters){
   const ids=new Set(starts.filter(s=>s.name.trim().toLowerCase()===p.name.trim().toLowerCase()&&s.position===p.position).map(s=>s.playerId));
   assert.equal(ids.size,1,p.name);
   playerRows.push({playerId:[...ids][0],year:b.year,week:b.week,round:b.round,position:p.position,score:cents(p.points),margin:cents(b.score)-cents(b.opponentScore)});
  }
 }
 assert.equal(playerRows.length,108);
 for(const round of ['final','semifinal']){
  const label=round==='final'?'championship':round,subset=boxes.filter(b=>b.round===round),pr=playerRows.filter(r=>r.round===round);
  for(const low of [false,true])check('player-champion-'+label+'-score-'+(low?'min':'max'),pr.map(p=>({...p,value:p.score/100})),low,true);
  for(const pos of ['QB','RB','WR','TE','DEF']){
   const prefix='champion-'+label+'-'+pos.toLowerCase()+'-';
   const individual=subset.flatMap(b=>b.starters.filter(p=>p.position===pos).map(p=>({manager:b.manager,year:b.year,week:b.week,player:p.name,value:cents(p.points)/100})));
   const team=subset.map(b=>({manager:b.manager,year:b.year,week:b.week,value:sum(b.starters.filter(p=>p.position===pos),p=>cents(p.points))/100}));
   for(const low of [false,true]){const suffix=low?'min':'max';check(prefix+'individual-starter-'+suffix,individual,low);check(prefix+'position-group-'+suffix,team,low)}
   check('player-champion-'+label+'-'+pos.toLowerCase()+'-max',pr.filter(p=>p.position===pos).map(p=>({...p,value:p.score/100})),false,true);
  }
 }
 const career=group(playerRows,p=>p.playerId);
 for(const [id,f] of [['player-champion-run-career-points',a=>sum(a,p=>p.score)/100],['player-champion-run-career-starts',a=>a.length],['player-champion-title-starts',a=>new Set(a.filter(p=>p.round==='final').map(p=>p.year)).size]])check(id,career.map(a=>({playerId:a[0].playerId,value:f(a)})),false,true);
 check('player-champion-single-run-points',group(playerRows,p=>p.playerId+':'+p.year).map(a=>({playerId:a[0].playerId,value:sum(a,p=>p.score)/100})),false,true);
 check('player-champion-close-final-max',playerRows.filter(p=>p.round==='final'&&p.margin<=500).map(p=>({...p,value:p.score/100})),false,true);
 const draft=q("SELECT * FROM draft_receipt WHERE provider='sleeper'").filter(p=>completed.has(p.year)).map(p=>{
  const a=starts.filter(s=>s.year===p.year&&String(s.roster)===p.roster&&String(s.playerId)===p.player_id&&reg.has([s.year,s.week,norm(p.manager)].join(':')));
  return {manager:norm(p.manager),year:p.year,playerId:p.player_id,keeper:p.keeper,round:p.round,position:JSON.parse(p.payload).position,observedPosition:new Set(a.map(s=>s.position)).size===1?a[0].position:null,score:sum(a,s=>s.score),starts:a};
 });
 const keepers=draft.filter(p=>p.keeper===1),pairs=group(keepers,p=>p.year+':'+p.manager).map(a=>{assert.equal(a.length,2);return {manager:a[0].manager,year:a[0].year,score:sum(a,p=>p.score),starts:a.flatMap(p=>p.starts)}});
 const metric=(id,a,f,low=false)=>check(id,a.map(p=>({manager:p.manager,year:p.year,playerId:p.playerId,value:f(p)})),low);
 for(const low of [false,true]){
  const suffix=low?'min':'max';metric('keeper-single-points-'+suffix,keepers,p=>p.score/100,low);metric('keeper-pair-points-'+suffix,pairs,p=>p.score/100,low);metric('keeper-pair-starts-'+suffix,pairs,p=>p.starts.length,low);
  metric('keeper-pair-median-edge-'+suffix,pairs,p=>Math.round(sum(p.starts,s=>s.score-median(starts.filter(t=>t.year===s.year&&t.week===s.week&&t.position===s.position).map(t=>t.score))))/100,low);
 }
 metric('keeper-late-round-points',keepers.filter(p=>p.round>=10),p=>p.score/100);
 for(const pos of ['QB','RB','WR','TE'])metric('keeper-position-'+pos.toLowerCase()+'-points',keepers.filter(p=>p.observedPosition===pos),p=>p.score/100);
 const non=draft.filter(p=>p.keeper===0&&p.position&&Number.isInteger(p.round));
 const peers=non.flatMap(p=>{const a=non.filter(t=>t.year===p.year&&t.round===p.round&&t.position===p.position&&t.playerId!==p.playerId);return a.length?[{...p,edge:Math.round(p.score/100-median(a.map(t=>t.score/100)))/100}]:[]});
 for(const low of [false,true])metric('draft-peer-return-'+(low?'min':'max'),peers,p=>p.edge,low);
 assert.equal(checks.length,74);assert.equal(new Set(checks.map(c=>c.id)).size,74);
 console.log(JSON.stringify({status:failures.length?'FAIL':'PASS',checks,failures,boxscores:boxes.length,playerLinks:playerRows.length,keepers:keepers.length,nonkeepers:non.length,peerEligible:peers.length}));
 assert.deepEqual(failures,[]);
}finally{db.close()}
