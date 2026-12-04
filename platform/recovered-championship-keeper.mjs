// Recovered title-winning lineup records and observed keeper production.
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
const positions=['QB','RB','WR','TE','DEF'];
export function reconcileChampionLineups(boxes,playoffs){
 const finals=playoffs.filter(g=>g.round==='final');
 const rows=[],seen=new Set();
 for(const box of boxes){
  const manager=norm(box.champion),round=box.round==='championship'?'final':box.round;
  const key=box.year+':'+round;assert(!seen.has(key),key);seen.add(key);
  assert(['semifinal','final'].includes(round),key);
  assert.equal(norm(finals.find(g=>g.year===box.year)?.winner),manager,key+' title winner');
  const matches=playoffs.filter(g=>g.year===box.year&&g.week===box.week&&g.round===round&&norm(g.winner)===manager);
  assert.equal(matches.length,1,key);
  const g=matches[0],home=norm(g.home)===manager;
  assert.equal(cents(box.score),cents(home?g.homeScore:g.awayScore),key);
  assert.equal(cents(box.opponentScore),cents(home?g.awayScore:g.homeScore),key);
  assert.equal(box.starters.length,9,key);
  assert(box.starters.every(p=>typeof p.name==='string'&&positions.includes(p.position)&&Number.isFinite(p.points)),key);
  assert.equal(box.starters.reduce((s,p)=>s+cents(p.points),0),cents(box.score),key);
  rows.push({manager,year:box.year,week:box.week,round,matchupId:g.matchupId,starters:box.starters,score:box.score,opponentScore:box.opponentScore});
 }
 for(const year of new Set(rows.map(r=>r.year)))for(const round of ['semifinal','final'])assert(seen.has(year+':'+round));
 return rows.sort((a,b)=>a.year-b.year||a.week-b.week||a.round.localeCompare(b.round));
}
export function buildRecoveredChampionshipKeeper(games,playoffs,boxes,starts,draft){
 const categories=[];
 const add=(id,title,rows,direction,unit,scope)=>{
  const rankings=rows.sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0)||String(a.playerId??'').localeCompare(String(b.playerId??''))||String(a.player??'').localeCompare(String(b.player??'')));
  let prev,rank;rankings.forEach((r,i)=>{assert(Number.isFinite(r.value),id);if(i===0||r.value!==prev)rank=i+1;prev=r.value;r.rank=rank});
  categories.push({id,title,direction,unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 const scope='Observed, score-reconciled title-winning team semifinal and final lineups; individual NFL positions include FLEX starters; not all-era coverage.';
 for(const position of positions)for(const round of ['final','semifinal']){
  const selected=boxes.filter(g=>g.round===round),rname=round==='final'?'championship':round;
  const individual=selected.flatMap(g=>g.starters.filter(p=>p.position===position).map(p=>({manager:g.manager,year:g.year,week:g.week,player:p.name,value:cents(p.points)/100,evidence:{matchupId:g.matchupId,starter:p}})));
  const grouped=selected.map(g=>({manager:g.manager,year:g.year,week:g.week,value:g.starters.filter(p=>p.position===position).reduce((n,p)=>n+cents(p.points),0)/100,evidence:{matchupId:g.matchupId,starters:g.starters.filter(p=>p.position===position)}}));
  for(const [kind,rows] of [['individual-starter',individual],['position-group',grouped]])for(const [direction,suffix] of [['high','max'],['low','min']])add('champion-'+rname+'-'+position.toLowerCase()+'-'+kind+'-'+suffix,(direction==='high'?'Highest':'Lowest')+' '+position+' '+kind+' in champion '+rname,rows.map(r=>({...r})),direction,'pts',scope);
 }
 const completed=new Set(playoffs.map(g=>g.year));
 const eligible=draft.filter(p=>p.provider==='sleeper'&&p.keeper===true&&completed.has(p.year));
 const regular=new Set(games.filter(g=>g.stage==='regular').flatMap(g=>[[g.year,g.week,norm(g.home)].join(':'),[g.year,g.week,norm(g.away)].join(':')]));
 const observed=eligible.map(p=>{
  const rows=starts.filter(s=>s.year===p.year&&s.roster===p.roster&&s.playerId===p.playerId&&regular.has([s.year,s.week,norm(p.manager)].join(':'))).sort((a,b)=>a.week-b.week);
  const positions=[...new Set(rows.map(r=>r.position))];
  return {manager:norm(p.manager),year:p.year,playerId:p.playerId,round:p.round,position:positions.length===1?positions[0]:null,points:rows.reduce((n,r)=>n+cents(r.points),0)/100,starts:rows.length,evidence:{receiptKey:p.receiptKey,starterRows:rows}};
 });
 const groups=new Map();for(const p of observed){const k=p.year+':'+p.manager;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}
 const pairs=[...groups.values()].map(a=>{assert.equal(a.length,2);return {manager:a[0].manager,year:a[0].year,points:a.reduce((n,p)=>n+cents(p.points),0)/100,starts:a.reduce((n,p)=>n+p.starts,0),evidence:a.sort((a,b)=>a.playerId.localeCompare(b.playerId))}});
 const ks='Verified completed-season keeper selections; observed regular-season starts by original drafting roster; not uninterrupted ownership, opportunity cost or decision grade.';
 const metric=(id,title,rows,field,direction,unit)=>add(id,title,rows.map(r=>({manager:r.manager,year:r.year,...(r.playerId?{playerId:r.playerId}:{}),value:r[field],evidence:r})),direction,unit,ks);
 for(const [direction,suffix] of [['high','max'],['low','min']]){
  metric('keeper-single-points-'+suffix,'Observed individual keeper points',observed,'points',direction,'pts');
  metric('keeper-pair-points-'+suffix,'Observed combined keeper points',pairs,'points',direction,'pts');
  metric('keeper-pair-starts-'+suffix,'Observed combined keeper starts',pairs,'starts',direction,'starts');
 }
 metric('keeper-late-round-points','Observed keeper points costing round 10 or later',observed.filter(p=>p.round>=10),'points','high','pts');
 for(const p of ['QB','RB','WR','TE'])metric('keeper-position-'+p.toLowerCase()+'-points','Observed keeper points at '+p,observed.filter(r=>r.position===p),'points','high','pts');

 // Compare observed original-roster starter production, not hypothetical draft choices.
 const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2:null};
 const knownPosition=p=>p.payload?.position??null;
 const weekPosition=new Map();
 for(const s of starts){
  const k=[s.year,s.week,s.position].join(':');
  if(!weekPosition.has(k))weekPosition.set(k,[]);
  weekPosition.get(k).push(cents(s.points));
 }
 const pairEdges=pairs.map(pair=>{
  const a=pair.evidence.flatMap(p=>p.evidence.starterRows.map(s=>{const peers=weekPosition.get([s.year,s.week,s.position].join(':'))??[];return {playerId:s.playerId,week:s.week,points:cents(s.points),median:median(peers),peerCount:peers.length}}));
  if(a.some(r=>r.median===null||r.peerCount<2))return null;
  return {...pair,edge:Math.round(a.reduce((n,r)=>n+r.points-r.median,0))/100,evidence:{keepers:pair.evidence,comparisons:a}};
 }).filter(Boolean);
 for(const [direction,suffix] of [['high','max'],['low','min']])metric('keeper-pair-median-edge-'+suffix,'Observed keeper-pair points versus weekly positional starter median',pairEdges,'edge',direction,'pts');
 const nonkeepers=draft.filter(p=>p.provider==='sleeper'&&p.keeper===false&&completed.has(p.year)&&knownPosition(p)&&Number.isInteger(p.round)).map(p=>{
  const rows=starts.filter(s=>s.year===p.year&&s.roster===p.roster&&s.playerId===p.playerId&&regular.has([s.year,s.week,norm(p.manager)].join(':'))).sort((a,b)=>a.week-b.week);
  return {manager:norm(p.manager),year:p.year,playerId:p.playerId,round:p.round,position:knownPosition(p),points:rows.reduce((n,s)=>n+cents(s.points),0),evidence:{receiptKey:p.receiptKey,starterRows:rows}};
 });
 const peerRows=nonkeepers.flatMap(p=>{
  const peers=nonkeepers.filter(q=>q.year===p.year&&q.round===p.round&&q.position===p.position&&q.playerId!==p.playerId);
  if(!peers.length)return [];
  const m=median(peers.map(q=>q.points));
  return [{...p,edge:Math.round(p.points-m)/100,evidence:{pick:p,peerMedianCents:m,peerCount:peers.length,peerReceiptKeys:peers.map(q=>q.evidence.receiptKey)}}];
 });
 for(const [direction,suffix] of [['high','max'],['low','min']])add('draft-peer-return-'+suffix,'Observed round-position peer-adjusted draft return',peerRows.map(r=>({manager:r.manager,year:r.year,playerId:r.playerId,value:r.edge,evidence:r})),direction,'pts','Completed verified nonkeeper draft cohort; same-year same-round same-position peers excluding the selection itself; original-roster observed regular-season starter production; no causal decision grade.');
 assert.equal(categories.length,55);return categories;
}
