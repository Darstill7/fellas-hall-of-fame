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
 // Preserve provider metadata; classify offensive fantasy starts of dual-position players.
 const normalizeStarter=r=>r.playerId==='12530'&&r.year===2025&&r.position==='DB'?{...r,providerPosition:r.position,position:'WR',positionBasis:'Commissioner-confirmed WR/DB eligibility; offensive fantasy starting lineup'}:r;
 const accepted=[];
 for(const original of group(starts,r=>[r.year,r.week,r.roster].join(':')).values()){
  const a=original.map(normalizeStarter);
  const {year,week,roster}=a[0],manager=owners.get(year+':'+roster);assert(manager,'Missing roster identity');
  const match=scoreMap.get([year,week,manager].join(':'));
  if(!match||a.length<1||a.length>9||new Set(a.map(r=>r.playerId)).size!==a.length||a.some(r=>!pos.includes(r.position)||!Number.isFinite(r.points))||a.reduce((n,r)=>n+cents(r.points),0)!==match.score)continue;
  const counts=Object.fromEntries(pos.map(p=>[p,a.filter(r=>r.position===p).length]));
  // Actual scored starter receipts, not hypothetical lineup legality. Vacancies contribute zero to positional totals, never to individual player marks.
  if(counts.QB>1||counts.DEF>1)continue;
  accepted.push({manager,year,week,matchupId:match.id,players:[...a].sort((x,y)=>x.playerId.localeCompare(y.playerId))});
 }
 const scope='Observed regular-season starter lineups reconciled exactly to canonical team scores; vacant slots permitted when observed starters reconcile to the team total; unknown positions excluded; not all-era coverage.';
 for(const p of pos){
  const individual=accepted.flatMap(t=>t.players.filter(r=>r.position===p).map(r=>({manager:t.manager,year:t.year,week:t.week,playerId:r.playerId,value:cents(r.points)/100,evidence:{matchupId:t.matchupId,starter:r}})));
  const groups=accepted.map(t=>({manager:t.manager,year:t.year,week:t.week,value:t.players.filter(r=>r.position===p).reduce((n,r)=>n+cents(r.points),0)/100,evidence:{matchupId:t.matchupId,starters:t.players.filter(r=>r.position===p)}}));
  for(const [kind,rows] of [['individual-starter',individual],['position-group',groups]])for(const [dir,suffix] of [['high','max'],['low','min']])add(p.toLowerCase()+'-'+kind+'-'+suffix,(dir==='high'?'Highest':'Lowest')+' '+p+' '+kind+' score',rows.map(r=>({...r})),dir,'pts',scope);
 }
 // Season and career positional records reuse the same score-reconciled lineups.
 const seasonKey=t=>t.year+':'+t.manager,weekKey=t=>t.year+':'+t.week;
 const expectedSeasons=new Map(),expectedWeeks=new Map();
 for(const g of games.filter(g=>g.stage==='regular'))for(const name of [g.home,g.away]){
  const s=g.year+':'+norm(name),w=g.year+':'+g.week;
  expectedSeasons.set(s,(expectedSeasons.get(s)??0)+1);expectedWeeks.set(w,(expectedWeeks.get(w)??0)+1);
 }
 const bySeason=group(accepted,seasonKey),byWeek=group(accepted,weekKey),byCareer=group(accepted,t=>t.manager);
 const fullSeasons=[...bySeason].filter(([k,a])=>completed.has(a[0].year)&&a.length>=13&&a.length===expectedSeasons.get(k));
 const fullWeeks=[...byWeek].filter(([k,a])=>a.length===10&&a.length===expectedWeeks.get(k));
 const indexed=new Map(accepted.map(t=>[t.year+':'+t.week+':'+t.manager,t]));
 const pairs=[];
 for(const g of games.filter(g=>g.stage==='regular')){
  const a=indexed.get(g.year+':'+g.week+':'+norm(g.home)),b=indexed.get(g.year+':'+g.week+':'+norm(g.away));
  if(a&&b)pairs.push([a,b],[b,a]);
 }
 const sum=(t,p)=>t.players.filter(r=>!p||r.position===p).reduce((n,r)=>n+cents(r.points),0);
 const receipt=t=>({year:t.year,week:t.week,matchupId:t.matchupId,manager:t.manager});
 for(const p of pos){
  const prefix=p.toLowerCase()+'-',metric=(a)=>a.reduce((n,t)=>n+sum(t,p),0);
  const season=fullSeasons.map(([,a])=>({manager:a[0].manager,year:a[0].year,total:metric(a)/100,average:Math.round(metric(a)/a.length)/100,evidence:a.map(receipt),weeks:a.length}));
  const career=[...byCareer.values()].map(a=>({manager:a[0].manager,total:metric(a)/100,average:Math.round(metric(a)/a.length)/100,evidence:a.map(receipt),weeks:a.length}));
  const titles=new Map(),allEligible=new Map();
  for(const [,a] of fullWeeks){
   const best=Math.max(...a.map(t=>sum(t,p)));
   for(const t of a){const key=seasonKey(t);if(!titles.has(key))titles.set(key,[]);if(!allEligible.has(t.manager))allEligible.set(t.manager,[]);if(sum(t,p)===best){titles.get(key).push(t);allEligible.get(t.manager).push(t)}}
  }
  const titleSeasons=[...titles].map(([key,a])=>{
   const [year,manager]=key.split(':');let longest=0,run=0,prev=-1;
   for(const t of [...a].sort((x,y)=>x.week-y.week)){run=t.week===prev+1?run+1:1;prev=t.week;longest=Math.max(longest,run)}
   return {manager,year:Number(year),titles:a.length,longest,evidence:a.map(receipt)};
  });
  const qualifiedTitleSeasons=titleSeasons.filter(t=>completed.has(t.year)&&[...expectedWeeks].filter(([k])=>k.startsWith(t.year+':')).every(([k,n])=>n===10&&byWeek.get(k)?.length===10));
  const metricAdd=(kind,label,rows,field,dir,unit,qualification)=>add(prefix+kind+'-'+(dir==='high'?'max':'min'),label+' '+p,rows.map(r=>({manager:r.manager,...(r.year?{year:r.year}:{}),...(r.week?{week:r.week}:{}),value:r[field],evidence:r.evidence})),dir,unit,qualification);
  for(const dir of ['high','low']){
   metricAdd('completed-season-total','Completed-season positional total',season,'total',dir,'pts','Every recorded paired lineup reconciled; at least 13 weeks; season length varies.');
   metricAdd('completed-season-average','Completed-season positional average',season,'average',dir,'pts','Every recorded paired lineup reconciled; at least 13 weeks; average rounded to cents.');
   metricAdd('observed-career-average','Observed career positional average',career.filter(r=>r.weeks>=50),'average',dir,'pts','At least 50 reconciled paired weeks; observed coverage only.');
  }
  metricAdd('observed-career-total','Observed career positional total',career,'total','high','pts',scope);
  metricAdd('weekly-scoring-titles','Weekly positional scoring titles',[...allEligible].map(([manager,a])=>({manager,titles:a.length,evidence:a.map(receipt)})),'titles','high','titles','Only fully reconciled ten-team weeks; tied leaders credited.');
  metricAdd('consecutive-weekly-titles','Consecutive positional scoring titles',titleSeasons,'longest','high','weeks','Within-season consecutive fully reconciled weeks; ties credited.');
  metricAdd('season-weekly-titles','Completed-season positional scoring titles',qualifiedTitleSeasons,'titles','high','titles','Every regular-season week must have ten reconciled lineups.');
  const shares=accepted.filter(t=>sum(t)>0).map(t=>({manager:t.manager,year:t.year,week:t.week,share:Math.round(sum(t,p)/sum(t)*10000)/100,evidence:receipt(t)}));
  metricAdd('largest-team-scoring-share','Largest share of positive team score',shares,'share','high','%','Positive team score; other negative positional scores can produce shares over 100%.');
  const comparisons=pairs.map(([t,o])=>({manager:t.manager,year:t.year,week:t.week,points:sum(t,p)/100,edge:(sum(t,p)-sum(o,p))/100,loss:sum(t,p)<sum(o,p),evidence:[receipt(t),receipt(o)]}));
  metricAdd('highest-position-score-in-loss','Highest positional score in a head-to-head positional loss',comparisons.filter(r=>r.loss),'points','high','pts','Both opposing lineups reconcile to actual team scores; loss means lower positional total, not losing the fantasy matchup.');
  metricAdd('largest-head-to-head-position-edge','Largest head-to-head positional edge',comparisons,'edge','high','pts','Both opposing lineups reconcile to actual team scores.');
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
 assert.equal(out.length,101);return out;
}
