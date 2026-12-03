// Completed-season trajectory candidates. All results derive from central projections.
const cents=n=>Math.round(n*100);
const count=(a,k)=>a.filter(r=>r.result===k).length;
const record=a=>({w:count(a,'W'),l:count(a,'L'),t:count(a,'T')});
const net=r=>r.w-r.l;
export function buildSeasonTrajectoryCandidates(ledger,guide,playoffs){
 if(ledger.schema!=='fellas-central-matchups-v1'||playoffs.schema!=='fellas-central-playoffs-v1')throw Error('Unexpected central schemas');
 const seasons=[],ids=new Set(),years=new Set();
 for(const bracket of playoffs.seasons){
  const year=bracket.year;
  if(years.has(year))throw Error('Duplicate completed bracket '+year);years.add(year);
  const season=guide[String(year)],finals=bracket.matches.filter(m=>m.round==='final');
  if(!season||finals.length!==1||season.champion!==finals[0].winner)throw Error('Unverified completed season '+year);
  const games=ledger.games.filter(g=>g.year===year&&g.stage==='regular');
  if(!games.length||games.length!==season.games)throw Error('Incomplete season '+year);
  const roster=new Set(season.standings.map(s=>s.name)),appearances=new Set();
  for(const g of games){
   if(!g.id||ids.has(g.id)||!roster.has(g.home)||!roster.has(g.away)||g.home===g.away||!Number.isFinite(g.homeScore)||!Number.isFinite(g.awayScore))throw Error('Invalid matchup '+g.id);
   ids.add(g.id);
   for(const m of [g.home,g.away]){const key=g.week+':'+m;if(appearances.has(key))throw Error('Duplicate appearance '+year+':'+key);appearances.add(key);}
  }
  const lastWeek=Math.max(...games.map(g=>g.week)),midpoint=Math.floor(lastWeek/2);
  const participants=new Set(bracket.matches.flatMap(m=>[m.home,m.away]));
  if([...participants].some(m=>!roster.has(m)))throw Error('Unknown playoff participant '+year);
  for(const standing of season.standings){
   const manager=standing.name;
   const rows=games.filter(g=>g.home===manager||g.away===manager).sort((a,b)=>a.week-b.week).map(g=>{
    const home=g.home===manager,points=home?g.homeScore:g.awayScore,against=home?g.awayScore:g.homeScore;
    return {matchupId:g.id,week:g.week,opponent:home?g.away:g.home,points,against,result:cents(points)>cents(against)?'W':cents(points)<cents(against)?'L':'T'};
   });
   const final=record(rows);
   if(rows.length!==standing.games||final.w!==standing.w||final.l!==standing.l||final.t!==standing.t)throw Error('Season record mismatch '+year+':'+manager);
   const first=record(rows.filter(r=>r.week<=midpoint)),second=record(rows.filter(r=>r.week>midpoint));
   let lead=0,peak=0,peakWeek=0,hole=0,holeWeek=0,winRun=0,lossRun=0,longestWin=0,longestLoss=0;
   for(const r of rows){
    lead+=r.result==='W'?1:r.result==='L'?-1:0;
    winRun=r.result==='W'?winRun+1:0;lossRun=r.result==='L'?lossRun+1:0;
    longestWin=Math.max(longestWin,winRun);longestLoss=Math.max(longestLoss,lossRun);
    if(lead>peak){peak=lead;peakWeek=r.week}if(-lead>hole){hole=-lead;holeWeek=r.week}
   }
   const playoff=participants.has(manager),finalist=[finals[0].home,finals[0].away].includes(manager),champion=finals[0].winner===manager;
   seasons.push({manager,year,midpoint,lastWeek,first,second,final,playoff,finalist,champion,hole,holeWeek,peak,peakWeek,erosion:peak-net(final),swing:net(second)-net(first),longestWin,longestLoss,lastFour:record(rows.slice(-4)),winsAfterHole:count(rows.filter(r=>r.week>holeWeek),'W'),evidence:rows});
  }
 }
 const defs=[
 ['turnaround-largest-half-swing','Biggest half-season turnaround','positive',s=>s.swing],
 ['turnaround-largest-half-swing-playoff','Biggest turnaround by a playoff qualifier','positive',s=>s.playoff?s.swing:null],
 ['turnaround-deepest-hole-finalist','Deepest deficit overcome to reach the final','positive',s=>s.finalist?s.hole:null],
 ['turnaround-loss-streak-playoff','Longest losing streak survived by a playoff qualifier','neutral',s=>s.playoff?s.longestLoss:null],
 ['turnaround-win-streak-finalist','Longest regular-season winning streak by a finalist','positive',s=>s.finalist?s.longestWin:null],
 ['collapse-half-season-swing','Biggest half-season decline','shame',s=>-s.swing],
 ['collapse-half-season-swing-missed-playoffs','Biggest decline ending outside playoffs','shame',s=>!s.playoff?-s.swing:null],
 ['collapse-lead-erosion','Largest erosion of winning-record cushion','shame',s=>s.peak>=2?s.erosion:null],
 ['collapse-first-half-wins-missed-playoffs','Most first-half wins before missing playoffs','neutral',s=>!s.playoff?s.first.w:null],
 ['collapse-strongest-season-no-final','Most regular-season wins without reaching final','neutral',s=>s.playoff&&!s.finalist?s.final.w:null]
 ];
 const categories=defs.map(([id,label,classification,fn])=>{
  const rankings=seasons.map(s=>({...s,value:fn(s)})).filter(s=>s.value!==null&&s.value>0).sort((a,b)=>b.value-a.value||a.year-b.year||a.manager.localeCompare(b.manager));
  rankings.forEach((r,i)=>{r.rank=i&&r.value===rankings[i-1].value?rankings[i-1].rank:i+1});
  return {id,label,classification,direction:'high',unit:'games',rankings,holders:rankings.filter(r=>r.rank===1).map(r=>({manager:r.manager,year:r.year}))};
 });
 return {schema:'fellas-record-season-trajectory-candidates-v1',status:'research-not-published',coverage:{completedSeasons:years.size,managerSeasons:seasons.length,regularMatchups:ids.size},categories};
}
