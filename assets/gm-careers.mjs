import {metrics} from './gm-insights.mjs';

const round=x=>Math.round((x+1e-9)*100)/100;
export const careerSorts={overall:'Overall average',total:'Cumulative score',draft:'Draft average',pickup:'Pickup average',
 trade:'Trade average',keeper:'Keeper average',best:'Best season',spread:'Consistency',change:'Latest change'};

// Each report contributes once. Weekly snapshots are cumulative and must never be summed.
export function careerBoard(seasons,sort='overall'){
 if(!Object.hasOwn(careerSorts,sort))throw Error('Unknown career ranking');
 const groups=new Map();
 const latest=Math.max(...seasons.map(s=>s.year));
 for(const {year,reports} of seasons)for(const report of reports){
  if(!groups.has(report.manager))groups.set(report.manager,[]);
  const history=groups.get(report.manager);
  if(history.some(r=>r.year===year)||!Number.isFinite(report.overall?.score))throw Error('Invalid annual report');
  history.push({...report,year});
 }
 const rows=Array.from(groups,([manager,history])=>{
  history.sort((a,b)=>a.year-b.year);
  const n=history.length,counts={},values={};
  for(const key of Object.keys(metrics)){
   const eligible=history.filter(r=>r[key]!=null);
   counts[key]=eligible.length;
   values[key]=eligible.length?round(eligible.reduce((sum,r)=>sum+r[key].score,0)/eligible.length):null;
  }
  values.total=round(history.reduce((sum,r)=>sum+r.overall.score,0));
  const mean=values.total/n;
  values.spread=n>1?round(Math.sqrt(history.reduce((sum,r)=>sum+(r.overall.score-mean)**2,0)/n)):null;
  values.best=Math.max(...history.map(r=>r.overall.score));
  const peaks=history.filter(r=>r.overall.score===values.best).map(r=>r.year);
  values.change=history.at(-1).year===latest&&history.at(-2)?.year===latest-1?
   round(history.at(-1).overall.score-history.at(-2).overall.score):null;
  return {manager,history,counts,values,peaks,score:values[sort]};
 });
 const direction=sort==='spread'?1:-1;
 rows.sort((a,b)=>Number(a.score===null)-Number(b.score===null)||
  direction*(a.score-b.score)||a.manager.localeCompare(b.manager));
 let rank=null;
 rows.forEach((r,i)=>{
  if(!i||rows[i-1].score!==r.score)rank=i+1;
  r.rank=r.score===null?null:rank;
 });
 return rows;
}
