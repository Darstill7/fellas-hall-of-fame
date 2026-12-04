// Deterministic manager milestone and attainable career-record watch.
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
const cents=n=>Math.round(n*100);
export function buildManagerMilestoneWatch(games,{regularSeasonWeeks=14}={}){
 const regular=games.filter(g=>g.stage==='regular'),latest=[...regular].sort((a,b)=>a.year-b.year||a.week-b.week).at(-1);
 assert(latest);assert(latest.week<=regularSeasonWeeks);
 const {year,week}=latest,active=new Set(regular.filter(g=>g.year===year&&g.week===week).flatMap(g=>[norm(g.home),norm(g.away)]));
 assert.equal(active.size,10,'Current manager coverage');
 const histories=new Map(),seen=new Set();
 for(const g of regular)for(const [name,score,against,opponent] of [[g.home,g.homeScore,g.awayScore,g.away],[g.away,g.awayScore,g.homeScore,g.home]]){
  const manager=norm(name),key=[manager,g.year,g.week].join(':');assert(!seen.has(key),key);seen.add(key);
  assert(Number.isFinite(score)&&Number.isFinite(against));
  if(!histories.has(manager))histories.set(manager,[]);
  histories.get(manager).push({year:g.year,week:g.week,matchupId:g.id,opponent:norm(opponent),pf:cents(score),win:score>against,loss:score<against});
 }
 const stats=[...histories].map(([manager,rows])=>{
  rows.sort((a,b)=>a.year-b.year||a.week-b.week);
  let wins=0,points=0,run=0,best=0,lossRun=0,bestLoss=0;
  for(const g of rows){wins+=Number(g.win);points+=g.pf;run=g.win?run+1:0;lossRun=g.loss?lossRun+1:0;best=Math.max(best,run);bestLoss=Math.max(bestLoss,lossRun)}
  return {manager,rows,wins,points,games:rows.length,run,best,lossRun,bestLoss};
 });
 const targets=[['wins','Career wins',10,1],['games','Career games',25,1],['points','Career scoring',100000,100]];
 const remainingWeeks=regularSeasonWeeks-week;
 const managers=stats.filter(s=>active.has(s.manager)).map(s=>{
  const last=s.rows.at(-1);assert.equal(last.year,year);assert.equal(last.week,week);
  assert.equal(s.rows.filter(g=>g.year===year).length,week);
  const upcoming=[],achieved=[],chase=[];
  for(const [id,label,step,scale] of targets){
   const value=s[id],target=(Math.floor(value/step)+1)*step;
   upcoming.push({id,label,value:value/scale,target:target/scale,remaining:(target-value)/scale,unit:id==='points'?'pts':id,withinSeasonPossible:id==='points'?null:target-value<=remainingWeeks});
   const increment=id==='wins'?Number(last.win):id==='games'?1:last.pf;
   for(let t=(Math.floor((value-increment)/step)+1)*step;t<=value;t+=step)achieved.push({id,label,target:t/scale,unit:id==='points'?'pts':id,matchupId:last.matchupId,year,week});
  }
  for(const [id,label,field,bestField] of [['winning-streak','Career winning streak','run','best'],['losing-streak','Career losing streak','lossRun','bestLoss']]){
   const value=s[field],record=Math.max(...stats.map(x=>x[bestField])),gap=record-value;
   if(value>=3&&gap>=0&&gap<=2&&gap<=remainingWeeks)chase.push({id,label,value,record,toTie:gap,toBreak:gap+1,unit:'games',holders:stats.filter(x=>x[bestField]===record).map(x=>x.manager),scope:'Consecutive archived regular-season appearances across seasons',canBreakThisSeason:gap+1<=remainingWeeks});
  }
  for(const [id,label,field] of [['most-wins','Career wins','wins'],['most-games','Career games','games'],['career-points','Career points','points']]){
   const scale=field==='points'?100:1,value=s[field],record=Math.max(...stats.map(x=>x[field])),gap=record-value;
   if(gap>0&&(field==='points'?gap<=30000:gap<=Math.min(3,remainingWeeks)))chase.push({id,label,value:value/scale,record:record/scale,toTie:gap/scale,toBreak:(gap+1)/scale,unit:field==='points'?'pts':field,holders:stats.filter(x=>x[field]===record).map(x=>x.manager),scope:'Current historical benchmark; other managers may extend it',canBreakThisSeason:field==='points'?null:gap+1<=remainingWeeks});
  }
  return {manager:s.manager,upcoming,achieved,chase};
 });
 return {schema:'fellas-manager-milestone-watch-v1',status:'research-only-not-published',year,week,remainingWeeks,scope:'Canonical archived regular-season matchups; points are not era-adjusted; not a forecast',managers};
}
