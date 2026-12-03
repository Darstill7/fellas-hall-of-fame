// Pure projection: no provider calls, clock, or mutable historical scores.
const norm=n=>n==='Thommy'?'Tom':n;
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const sum=(a,f)=>round(a.reduce((n,x)=>n+f(x),0));
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
const cmp=(a,b)=>a.year-b.year||a.week-b.week;
export function buildExpandedRecords(template,ledger,placements,asOf,{onRankings}={}){
 const games=ledger.games.filter(g=>g.stage==='regular'&&Number.isFinite(g.homeScore)&&Number.isFinite(g.awayScore)&&g.home!==g.away);
 if(!games.length||new Set(games.map(g=>g.id)).size!==games.length)throw Error('Invalid regular-season ledger');
 const latest=[...games].sort(cmp).at(-1), completed=new Set(placements.seasons.map(s=>s.year));
 const rows=games.flatMap(g=>['home','away'].map(side=>{
  const other=side==='home'?'away':'home',points=g[side+'Score'],opponentPoints=g[other+'Score'];
  return {manager:norm(g[side]),year:g.year,week:g.week,opponent:norm(g[other]),points,opponentPoints,outcome:points>opponentPoints?'W':points<opponentPoints?'L':'T',era:g.era,margin:round(points-opponentPoints)};
 }));
 const byManager=group(rows,r=>r.manager), bySeason=group(rows,r=>r.manager+'|'+r.year), byRival=group(rows,r=>r.manager+'|'+r.opponent);
 const pool=new Map(), put=(key,arr)=>{if(pool.has(key))throw Error('Duplicate category '+key);pool.set(key,arr)};
 const mark=(manager,value,evidence,year,week)=>({manager,...(year==null?{}:{year}),...(week==null?{}:{week}),value:round(value),evidence});
 const gameMark=(r,v)=>mark(r.manager,v,{year:r.year,week:r.week,opponent:r.opponent,points:r.points,opponentPoints:r.opponentPoints,outcome:r.outcome,era:r.era},r.year,r.week);
 const single=(key,filter,value)=>put(key,rows.filter(filter).map(r=>gameMark(r,value(r))));
 const all=()=>true, win=r=>r.outcome==='W', loss=r=>r.outcome==='L', count=(a,p)=>a.filter(p).length;
 single('highest-score',all,r=>r.points);single('lowest-score',all,r=>r.points);
 single('highest-score-loss',loss,r=>r.points);single('lowest-score-win',win,r=>r.points);
 for(const key of ['biggest-win','narrowest-win'])single(key,win,r=>r.margin);
 for(const key of ['biggest-defeat','narrowest-defeat'])single(key,loss,r=>-r.margin);
 single('giant-slayer-win',win,r=>r.opponentPoints);
 const career=(key,fn,min=0)=>put(key,[...byManager].filter(([,a])=>a.length>=min).map(([m,a])=>mark(m,fn(a),{games:a.length,...(min?{minimum:min}:{})})));
 career('most-wins',a=>count(a,win));career('most-games',a=>a.length);
 career('win-rate',a=>100*(count(a,win)+count(a,r=>r.outcome==='T')/2)/a.length,60);
 career('career-points',a=>sum(a,r=>r.points));career('career-ppg',a=>sum(a,r=>r.points)/a.length,60);career('points-against',a=>sum(a,r=>r.opponentPoints));
 for(const [key,n] of [['hundred-club',100],['one-twenty-club',120],['one-forty-club',140],['one-sixty-club',160]])career(key,a=>count(a,r=>r.points>=n));
 career('wins-vs-130',a=>count(a,r=>win(r)&&r.opponentPoints>=130));career('wins-below-100',a=>count(a,r=>win(r)&&r.points<100));career('high-score-losses',a=>count(a,r=>loss(r)&&r.points>=120));
 career('nailbiters',a=>count(a,r=>win(r)&&r.margin<=3));career('one-score-drama',a=>count(a,r=>Math.abs(r.margin)<=3));career('thirty-plus-wins',a=>count(a,r=>r.margin>=30));
 for(const [key,predicate] of [['winning-streak',win],['scoring-streak-100',r=>r.points>=100],['scoring-streak-120',r=>r.points>=120]]){
  put(key,[...byManager].map(([m,a])=>{let run=0,best=0,end=null;for(const r of [...a].sort(cmp)){run=predicate(r)?run+1:0;if(run>best){best=run;end=r}}return mark(m,best,{games:a.length,endingYear:end?.year??null,endingWeek:end?.week??null,note:'Consecutive documented regular-season appearances (not necessarily consecutive NFL weeks).'})}));
 }
 const seasons=[...bySeason.values()].filter(a=>completed.has(a[0].year)&&a.length>=12);
 for(const [key,fn] of [['season-points',e=>e.points],['season-average',e=>e.points/e.games],['season-wins',e=>e.wins],['season-win-rate',(e,a)=>100*(e.wins+count(a,r=>r.outcome==='T')/2)/e.games],['season-point-diff',e=>e.points-e.against],['season-140-club',(e,a)=>count(a,r=>r.points>=140)]]){
  put(key,seasons.map(a=>{const e={year:a[0].year,games:a.length,wins:count(a,win),losses:count(a,loss),points:sum(a,r=>r.points),against:sum(a,r=>r.opponentPoints)};return mark(a[0].manager,fn(e,a),e,e.year)}));
 }
 for(const [key,minimum,fn] of [['rival-wins',5,e=>e.wins],['rival-games',5,e=>e.meetings],['rival-percentage',6,e=>100*e.wins/e.meetings],['rival-margin',5,(e,a)=>sum(a,r=>r.margin)],['rival-scoring',5,(e,a)=>sum(a,r=>r.points)/a.length]]){
  put(key,[...byRival.values()].filter(a=>a.length>=minimum).map(a=>{const e={opponent:a[0].opponent,meetings:a.length,wins:count(a,win),losses:count(a,loss)};return mark(a[0].manager,fn(e,a),e)}));
 }
 for(const [key,fn,min] of [['seasons-played',m=>m.seasonsPlayed,0],['top-three-finishes',m=>m.topThree,0],['top-half-finishes',m=>m.topHalf,0],['average-finish',m=>m.meanFinishScore,6]]){
  put(key,placements.managers.filter(m=>m.seasonsPlayed>=min).map(m=>mark(norm(m.manager),fn(m),{years:m.years,...(min?{seasons:m.seasonsPlayed}:{})})));
 }
 put('bounceback',placements.managers.flatMap(m=>{const h=[...m.history].sort(cmp);return h.slice(1).flatMap((to,i)=>{const from=h[i];return to.year===from.year+1?[mark(norm(m.manager),100*((from.rank-1)/(from.teams-1)-(to.rank-1)/(to.teams-1)),{fromYear:from.year,toYear:to.year,fromRank:from.rank,toRank:to.rank,fromTeams:from.teams,toTeams:to.teams},to.year)]:[]})}));
 const ranked=new Map();
 const categories=template.categories.map(c=>{
  const a=pool.get(c.key);if(!a?.length)throw Error('Missing category '+c.key);
  const sorted=[...a].sort((x,y)=>(c.direction==='low'?1:-1)*(x.value-y.value)||x.manager.localeCompare(y.manager)||((x.year??0)-(y.year??0))||((x.week??0)-(y.week??0))||String(x.evidence.opponent??'').localeCompare(String(y.evidence.opponent??'')));
  const ranks=sorted.map((r,i)=>({...r,rank:i&&r.value===sorted[i-1].value?0:i+1}));for(let i=1;i<ranks.length;i++)if(!ranks[i].rank)ranks[i].rank=ranks[i-1].rank;
  ranked.set(c.key,ranks);
  // Keep the legacy serialization order independent of definition storage.
  const {qualifier,entries,leaders,...definition}=c;
  return {...definition,description:c.key==='most-games'?'Count of recorded regular-season matchups in the canonical ledger.':c.description,entries:ranks.length,qualifier:qualifier?.replace(/Completed seasons 2016–2025/,'Verified completed seasons')??null,leaders:ranks.slice(0,20)};
 });
 if(categories.length!==pool.size)throw Error('Category definition coverage mismatch');
 if(onRankings)onRankings(categories.map(c=>({key:c.key,label:c.label,group:c.group,unit:c.unit,direction:c.direction,description:c.description,qualifier:c.qualifier,rankings:ranked.get(c.key)})));
 const signatures=Object.fromEntries(template.currentManagers.map(manager=>{
  const best=categories.flatMap(c=>{const r=ranked.get(c.key).find(r=>r.manager===manager);return r?[{key:c.key,label:c.label,group:c.group,value:r.value,unit:c.unit,leagueRank:r.rank,evidence:r.evidence,season:r.year??null,scope:r.rank<=3?'League top-three':'Personal best'}]:[]});
  const ordered=[...best].sort((a,b)=>a.leagueRank-b.leagueRank||a.key.localeCompare(b.key));
  return [manager,{manager,leagueTopThree:best.filter(r=>r.leagueRank<=3).length,highlights:ordered.slice(0,8),categoriesWithEvidence:best.length}];
 }));
 return {...template,asOf,scope:'Recovered '+Math.min(...games.map(g=>g.year))+'–'+latest.year+' Week '+latest.week+' regular-season matchups, verified completed final placements '+Math.min(...completed)+'–'+Math.max(...completed),sources:['data/fellas-central-matchups-v1.json','data/fellas_final_placements_2016_2025_verified.json'],rules:template.rules.map(r=>r.startsWith('Regular-season games and postseason')?'Regular-season games and postseason are separate. Coverage is derived from the canonical ledger.':r.startsWith('Season scoring leaderboards')?'Season scoring leaderboards require a verified completed season with at least 12 recovered regular-season games; partial seasons are excluded.':r),recoveredRegularGames:games.length,gameContributions:rows.length,categoryCount:categories.length,categories,signatures};
}
