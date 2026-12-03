// Recovered positional and FAAB record definitions. Inputs are canonical facts only.
import assert from 'node:assert/strict';
const group=(a,key)=>{const m=new Map();for(const r of a){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
export function buildRecoveredFrontOffice(games,playoffs,starts,identity,claims,coverage){
 const out=[];
 const add=(id,title,rows,direction,unit,scope)=>{
  const rankings=rows.sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0)||String(a.playerId??'').localeCompare(String(b.playerId??'')));
  let prev,rank;rankings.forEach((r,i)=>{assert(Number.isFinite(r.value),id);if(i===0||r.value!==prev)rank=i+1;prev=r.value;r.rank=rank});
  out.push({id,title,direction,unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 const owners=new Map(identity.map(r=>[r.year+':'+r.roster,norm(r.manager)]));
 const completed=new Set(playoffs.map(g=>g.year));
 const scoreMap=new Map();
 for(const g of games.filter(g=>g.stage==='regular'))for(const [manager,score] of [[g.home,g.homeScore],[g.away,g.awayScore]]){
  const k=[g.year,g.week,norm(manager)].join(':');assert(!scoreMap.has(k),k);scoreMap.set(k,{score:cents(score),id:g.id});
 }
 const pos=['QB','RB','WR','TE','DEF'];
 const accepted=[];
 for(const a of group(starts,r=>[r.year,r.week,r.roster].join(':')).values()){
  const {year,week,roster}=a[0],manager=owners.get(year+':'+roster);assert(manager,'Missing roster identity');
  const match=scoreMap.get([year,week,manager].join(':'));
  if(!match||a.length!==9||new Set(a.map(r=>r.playerId)).size!==9||a.some(r=>!pos.includes(r.position)||!Number.isFinite(r.points))||a.reduce((n,r)=>n+cents(r.points),0)!==match.score)continue;
  const counts=Object.fromEntries(pos.map(p=>[p,a.filter(r=>r.position===p).length]));
  if(counts.QB!==1||counts.DEF!==1||counts.RB<2||counts.WR<2||counts.TE<1)continue;
  accepted.push({manager,year,week,matchupId:match.id,players:[...a].sort((x,y)=>x.playerId.localeCompare(y.playerId))});
 }
 const scope='Observed regular-season starter lineups reconciled exactly to canonical team scores; incomplete lineups excluded; not all-era coverage.';
 for(const p of pos){
  const individual=accepted.flatMap(t=>t.players.filter(r=>r.position===p).map(r=>({manager:t.manager,year:t.year,week:t.week,playerId:r.playerId,value:cents(r.points)/100,evidence:{matchupId:t.matchupId,starter:r}})));
  const groups=accepted.map(t=>({manager:t.manager,year:t.year,week:t.week,value:t.players.filter(r=>r.position===p).reduce((n,r)=>n+cents(r.points),0)/100,evidence:{matchupId:t.matchupId,starters:t.players.filter(r=>r.position===p)}}));
  for(const [kind,rows] of [['individual-starter',individual],['position-group',groups]])for(const [dir,suffix] of [['high','max'],['low','min']])add(p.toLowerCase()+'-'+kind+'-'+suffix,(dir==='high'?'Highest':'Lowest')+' '+p+' '+kind+' score',rows.map(r=>({...r})),dir,'pts',scope);
 }
 const covered=new Set(coverage.filter(r=>completed.has(r.year)&&r.throughWeek>=18).map(r=>r.year));
 const successful=claims.filter(r=>covered.has(r.year)&&r.status==='complete');
 const relevant=claims.filter(r=>covered.has(r.year));
 const seen=new Set();for(const c of relevant){const k=c.year+':'+c.id;assert(!seen.has(k),k);seen.add(k);assert(c.managers.length>0,k);if(c.status==='complete')assert.equal(c.managers.length,1,k);}
 const cohorts=identity.filter(r=>covered.has(r.year)).map(r=>({manager:norm(r.manager),year:r.year}));
 const metrics=[['completedClaims','successful waiver claims','claims',c=>c.status==='complete',()=>1],['paidWins','paid waiver claims','claims',c=>c.status==='complete'&&c.bid>0,()=>1],['zeroDollarWins','zero-dollar waiver claims','claims',c=>c.status==='complete'&&c.bid===0,()=>1],['failedClaims','failed waiver claims','claims',c=>c.status==='failed',()=>1],['completedBidSpend','winning FAAB expenditure','FAAB dollars',c=>c.status==='complete',c=>c.bid]];
 const ws='Completed seasons with archived waiver receipt windows through week 18; winning bids only count as expenditure; observed activity, not skill.';
 for(const [key,label,unit,test,value] of metrics){
  const season=cohorts.map(r=>{const evidence=relevant.filter(c=>c.year===r.year&&c.managers.map(norm).includes(r.manager)&&test(c)).sort((a,b)=>a.week-b.week||a.id.localeCompare(b.id));return {...r,value:evidence.reduce((n,c)=>n+value(c),0),evidence:evidence.map(c=>({year:c.year,id:c.id,week:c.week,bid:c.bid,status:c.status}))}});
  for(const [dir,suffix] of [['high','max'],['low','min']])add('faab-season-'+key+'-'+suffix,(dir==='high'?'Most':'Fewest')+' '+label+' in one season',season.map(r=>({...r})),dir,unit,ws);
  const career=[...group(season,r=>r.manager).values()].map(a=>({manager:a[0].manager,value:a.reduce((n,r)=>n+r.value,0),evidence:[...a].sort((x,y)=>x.year-y.year)}));
  add('faab-career-'+key+'-max','Most observed career '+label,career,'high',unit,ws);
 }
 add('faab-largest-winning-bid','Largest successful FAAB bid',successful.map(c=>({manager:norm(c.managers[0]),year:c.year,week:c.week,value:c.bid,evidence:{id:c.id,playerIds:c.payload.playerIds}})),'high','FAAB dollars',ws);
 assert.equal(out.length,36);return out;
}
