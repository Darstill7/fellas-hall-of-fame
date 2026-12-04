// Candidate calculations from canonical facts only; never publish without registry review.
import assert from 'node:assert/strict';
const count=(a,p)=>a.filter(p).length;
const cents=n=>Math.round(n*100);
const norm=n=>n==='Tom'?'Thommy':n;
export function buildRecoveredRecordCandidates(games,playoffs){
 const categories=[],seasons=[];
 const add=(id,title,rows,direction='high',unit='games')=>{
  assert(!categories.some(c=>c.id===id),id);
  const scope=id.startsWith('playoff-')?'Verified championship-bracket games in completed seasons; margin records restricted to single-week games, excluding aggregate rounds.':'Completed regular seasons with verified championship brackets; first half ends at floor(season length / 2); compare net wins minus losses, ties neutral.';
  const sorted=rows.filter(r=>Number.isFinite(r.value)).sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0));
  let rank=0,prev;
  sorted.forEach((r,i)=>{if(i===0||r.value!==prev)rank=i+1;prev=r.value;r.rank=rank});
  categories.push({id,title,direction,unit,scope,status:'candidate-not-published',entries:sorted.length,holders:sorted.filter(r=>r.rank===1),rankings:sorted});
 };
 const byYear=new Map();
 for(const g of playoffs){assert(g.matchupId&&g.winner&&g.loser);assert(g.homeSeed>0&&g.awaySeed>0);assert.notEqual(g.winner,g.loser);assert.equal(Math.round(g.margin*100),Math.abs(Math.round(g.homeScore*100)-Math.round(g.awayScore*100)));if(!byYear.has(g.year))byYear.set(g.year,[]);byYear.get(g.year).push(g);}
 for(const [year,p] of [...byYear].sort((a,b)=>a[0]-b[0])){
  const final=p.filter(g=>g.round==='final');assert.equal(final.length,1);
  const regular=games.filter(g=>g.year===year&&g.stage==='regular');
  const midpoint=Math.floor(Math.max(...regular.map(g=>g.week))/2);
  const managers=new Set(regular.flatMap(g=>[norm(g.home),norm(g.away)]));
  const qualifiers=new Set(p.flatMap(g=>[norm(g.home),norm(g.away)]));
  for(const manager of managers){
   const rs=regular.filter(g=>[norm(g.home),norm(g.away)].includes(manager)).sort((a,b)=>a.week-b.week);
   assert(rs.length>=12);assert.equal(new Set(rs.map(g=>g.week)).size,rs.length);
   let net=0,low=0,lowIndex=-1,peak=0,winRun=0,lossRun=0,longestWin=0,longestLoss=0;
   const rows=rs.map((g,i)=>{const home=norm(g.home)===manager,points=home?g.homeScore:g.awayScore,against=home?g.awayScore:g.homeScore;assert(Number.isFinite(points)&&Number.isFinite(against));const outcome=cents(points)>cents(against)?'W':cents(points)<cents(against)?'L':'T';net+=outcome==='W'?1:outcome==='L'?-1:0;if(net<low){low=net;lowIndex=i}peak=Math.max(peak,net);winRun=outcome==='W'?winRun+1:0;lossRun=outcome==='L'?lossRun+1:0;longestWin=Math.max(longestWin,winRun);longestLoss=Math.max(longestLoss,lossRun);return {matchupId:g.id,week:g.week,outcome,points,against,net};});
   const record=a=>({w:count(a,r=>r.outcome==='W'),l:count(a,r=>r.outcome==='L'),t:count(a,r=>r.outcome==='T')});
   const first=record(rows.filter(r=>r.week<=midpoint)),second=record(rows.filter(r=>r.week>midpoint)),total=record(rows),last4=record(rows.slice(-4));
   const playoff=qualifiers.has(manager),finalist=[norm(final[0].home),norm(final[0].away)].includes(manager),champion=norm(final[0].winner)===manager;
   seasons.push({manager,year,first,second,total,last4,midpoint,playoff,finalist,champion,deficit:Math.max(0,-low),peak,erosion:peak-net,swing:second.w-second.l-first.w+first.l,longestWin,longestLoss,remainingWins:count(rows.slice(lowIndex+1),r=>r.outcome==='W'),rows});
  }
 }
 const season=(id,title,eligible,metric)=>add(id,title,seasons.filter(eligible).map(s=>({manager:s.manager,year:s.year,value:metric(s),evidence:s})).filter(r=>r.value>0));
 const all=()=>true,p=s=>s.playoff,f=s=>s.finalist,c=s=>s.champion;
 season('turnaround-largest-half-swing','Largest half-season improvement',all,s=>s.swing);
 season('turnaround-largest-half-swing-playoff','Largest half-season improvement by playoff qualifier',p,s=>s.swing);
 season('turnaround-largest-half-swing-finalist','Largest half-season improvement by finalist',f,s=>s.swing);
 for(const [suffix,eligible] of [['playoff',p],['finalist',f],['champion',c]])season('turnaround-deepest-hole-'+suffix,'Deepest deficit overcome: '+suffix,eligible,s=>s.deficit);
 season('turnaround-loss-streak-playoff','Longest losing streak survived by playoff qualifier',p,s=>s.longestLoss);
 season('turnaround-win-streak-finalist','Longest winning streak by finalist',f,s=>s.longestWin);
 season('turnaround-most-late-half-wins-finalist','Most second-half wins by finalist',f,s=>s.second.w);
 season('turnaround-most-late-half-wins-playoff','Most second-half wins by playoff qualifier',p,s=>s.second.w);
 season('turnaround-perfect-second-half-playoff','Most undefeated second-half wins by playoff qualifier',s=>p(s)&&s.second.l===0,s=>s.second.w);
 season('turnaround-last-four-wins-champion','Most final-four wins by champion',c,s=>s.last4.w);
 season('turnaround-last-four-losses-finalist','Most final-four losses by finalist',f,s=>s.last4.l);
 season('turnaround-wins-after-low-point-champion','Most wins following four-game deficit by champion',s=>c(s)&&s.deficit>=4,s=>s.remainingWins);
 season('collapse-half-season-swing','Largest half-season decline',all,s=>-s.swing);
 season('collapse-half-season-swing-missed-playoffs','Largest decline missing playoffs',s=>!p(s),s=>-s.swing);
 season('collapse-half-season-swing-playoff-team','Largest decline by playoff qualifier',p,s=>-s.swing);
 season('collapse-lead-erosion','Largest erosion of winning-record cushion',s=>s.peak>=2,s=>s.erosion);
 season('collapse-second-half-losses','Most second-half losses',all,s=>s.second.l);
 season('collapse-second-half-winless','Most losses in winless second half',s=>s.second.w===0,s=>s.second.l);
 season('collapse-first-half-wins-missed-playoffs','Most first-half wins missing playoffs',s=>!p(s),s=>s.first.w);
 season('collapse-early-undefeated-no-title','Most undefeated first-half wins without title',s=>s.first.l===0&&!c(s),s=>s.first.w);
 season('collapse-last-four-losses-playoff','Most final-four losses by playoff qualifier',p,s=>s.last4.l);
 season('collapse-longest-loss-run-missed-playoffs','Longest losing streak missing playoffs',s=>!p(s),s=>s.longestLoss);
 season('collapse-strongest-season-no-final','Most wins by playoff qualifier missing final',s=>p(s)&&!f(s),s=>s.total.w);
 const pg=[...playoffs].sort((a,b)=>a.year-b.year||a.week-b.week||a.matchupId.localeCompare(b.matchupId)).map(g=>{const winnerHome=norm(g.winner)===norm(g.home);assert(winnerHome||norm(g.winner)===norm(g.away));return {...g,winnerSeed:winnerHome?g.homeSeed:g.awaySeed,loserSeed:winnerHome?g.awaySeed:g.homeSeed};});
 const upset=pg.filter(g=>g.winnerSeed>g.loserSeed);
 const event=(id,title,rows,side,metric,direction='high',unit='games')=>add(id,title,rows.map(g=>({manager:norm(g[side]),year:g.year,week:g.week,value:metric(g),evidence:g})),direction,unit);
 const career=(id,title,rows,side)=>{const m=new Map();for(const g of rows){const k=norm(g[side]);if(!m.has(k))m.set(k,[]);m.get(k).push(g)}add(id,title,[...m].map(([manager,evidence])=>({manager,value:evidence.length,evidence})));};
 const gap=g=>g.winnerSeed-g.loserSeed;
 event('playoff-upset-largest-seed-gap','Largest playoff seed upset',upset,'winner',gap,'high','seed places');
 event('playoff-upset-largest-semifinal','Largest semifinal seed upset',upset.filter(g=>g.round==='semifinal'),'winner',gap,'high','seed places');
 event('playoff-upset-largest-opening','Largest opening-round seed upset',upset.filter(g=>g.round==='opening'),'winner',gap,'high','seed places');
 career('playoff-upset-most-career','Most career seed upsets',upset,'winner');
 career('playoff-upset-most-top-two','Most upsets of top-two seeds',upset.filter(g=>g.loserSeed<=2),'winner');
 career('playoff-elimination-most-one-seeds','Most No. 1 seeds eliminated',pg.filter(g=>g.loserSeed===1),'winner');
 career('playoff-elimination-most-one-seed-exits','Most eliminations as No. 1 seed',pg.filter(g=>g.loserSeed===1),'loser');
 const single=pg.filter(g=>g.aggregate===false&&g.weeksCovered?.length===1);
 event('playoff-elimination-narrowest','Closest single-week playoff elimination',single,'loser',g=>g.margin,'low','pts');
 event('playoff-elimination-biggest-margin','Largest single-week playoff elimination',single,'loser',g=>g.margin,'high','pts');
 event('playoff-elimination-top-seed-closest','Closest single-week No. 1 seed elimination',single.filter(g=>g.loserSeed===1),'loser',g=>g.margin,'low','pts');
 return {schema:'fellas-recovered-record-candidates-v1',status:'candidate-not-published',coverage:{completedSeasons:byYear.size,managerSeasons:seasons.length,championshipGames:pg.length,singleWeekGames:single.length},categoryCount:categories.length,categories};
}
