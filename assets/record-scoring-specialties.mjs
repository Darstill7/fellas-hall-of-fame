// Preserve existing scoring specialty records using the shared eligible weekly field.
import {buildScoringRecordCandidates} from './record-scoring-candidates.mjs';
export function buildScoringSpecialties(ledger,guide,playoffs){
 const {weeklyRows,coverage}=buildScoringRecordCandidates(ledger,guide);
 const completed=new Set(playoffs.seasons.map(s=>s.year));
 const groups=new Map();
 for(const r of weeklyRows.filter(r=>completed.has(r.year))){
  const key=r.year+':'+r.manager;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 const seasons=[...groups.values()].map(rows=>rows.sort((a,b)=>a.week-b.week));
 const longest=(rows,predicate)=>{
  let run=[],best=[];
  for(const r of rows){
   if(!predicate(r)){run=[];continue}
   if(run.length&&run.at(-1).week!==r.week-1)run=[];
   run.push(r);if(run.length>best.length)best=[...run];
  }return best;
 };
 const definitions=[
 ['season-weekly-highs','Most weekly scoring titles in one completed season','positive',r=>r.highRank===1,false],
 ['season-weekly-high-streak','Longest single-season weekly scoring-title streak','positive',r=>r.highRank===1,true],
 ['season-top-three-weeks','Most top-three weeks in one completed season','positive',r=>r.highRank<=3,false],
 ['season-top-three-streak','Longest completed-season top-three scoring streak','positive',r=>r.highRank<=3,true],
 ['season-above-mean-weeks','Most weeks above league average in one season','positive',r=>r.aboveMean,false],
 ['season-close-losses-three','Most losses by three points or fewer in one season','shame',r=>r.outcome==='L'&&r.opponentPoints-r.points<=300,false]
 ];
 const rank=(id,label,classification,rankings)=>{
  rankings.sort((a,b)=>b.value-a.value||(a.year??0)-(b.year??0)||a.manager.localeCompare(b.manager));
  rankings.forEach((r,i)=>r.rank=i&&r.value===rankings[i-1].value?rankings[i-1].rank:i+1);
  return {id,label,classification,family:'Scoring specialties',unit:'weeks',direction:'high',qualifier:'Fully paired regular-season weeks in completed seasons',rankings,holders:[...new Set(rankings.filter(r=>r.rank===1&&r.value>0).map(r=>r.manager))].sort()};
 };
 const categories=definitions.map(([id,label,kind,predicate,streak])=>rank(id,label,kind,seasons.map(rows=>{
  const evidence=streak?longest(rows,predicate):rows.filter(predicate);
  return {manager:rows[0].manager,owners:[rows[0].manager],year:rows[0].year,value:evidence.length,evidence};
 })));
 const career=new Map();
 for(const r of weeklyRows.filter(r=>r.highRank===2&&r.outcome==='L')){
  if(!career.has(r.manager))career.set(r.manager,[]);
  career.get(r.manager).push(r);
 }
 // Career records use all finalized eligible weeks, including the current season.
 const second=rank('career-second-high-losses','Most second-highest weekly scores in losses','shame',[...career].map(([manager,evidence])=>({manager,owners:[manager],value:evidence.length,evidence})));
 second.qualifier='All finalized fully paired regular-season weeks; rank exactly second';
 categories.push(second);
 return {categories,coverage:{completedYears:[...completed].sort((a,b)=>a-b),eligibleWeeks:coverage.included.length}};
}
