const cents=n=>Math.round(n*100);
export function buildMedianStandings(standings,by,week){
 const rows=standings.map(r=>({...r,medianW:0,medianL:0,medianT:0}));
 const thresholds=[];
 if(rows.length<2||rows.length%2||new Set(rows.map(r=>r.name)).size!==rows.length||!Number.isInteger(week)||week<1)throw Error('Invalid median field');
 for(let i=0;i<week;i++){
  const scores=rows.map(r=>{
   const g=by.get(r.name)?.[i];
   if(!Number.isFinite(g?.pf)||g.week!==i+1)throw Error('Incomplete median week');
   return cents(g.pf);
  }).sort((a,b)=>a-b);
  const mid=scores.length/2,twiceMedian=scores[mid-1]+scores[mid];
  thresholds.push(twiceMedian/200);
  for(const r of rows){
   const score=2*cents(by.get(r.name)[i].pf);
   r[score>twiceMedian?'medianW':score<twiceMedian?'medianL':'medianT']++;
  }
 }
 const points=r=>2*r.combinedW+r.combinedT;
 const ranked=rows.map(r=>({...r,combinedW:r.w+r.medianW,combinedL:r.l+r.medianL,combinedT:(r.t??0)+r.medianT}))
  .sort((a,b)=>points(b)-points(a)||b.pf-a.pf||a.name.localeCompare(b.name));
 return {thresholds,rows:ranked};
}

export function compareSeason(season,games){
 const rows=season.standings,week=rows[0].games;
 const by=new Map(rows.map(r=>[r.name,[]]));
 for(const g of games){
  if(g.stage!=='regular'||g.year!==season.year)continue;
  if(g.home===g.away||![g.homeScore,g.awayScore].every(Number.isFinite))throw Error('Invalid matchup');
  by.get(g.home).push({week:g.week,pf:g.homeScore,pa:g.awayScore});
  by.get(g.away).push({week:g.week,pf:g.awayScore,pa:g.homeScore});
 }
 for(const r of rows){
  const list=by.get(r.name).sort((a,b)=>a.week-b.week);
  if(r.games!==week||list.length!==week||list.filter(g=>g.pf>g.pa).length!==r.w||
    list.filter(g=>g.pf<g.pa).length!==r.l||list.filter(g=>g.pf===g.pa).length!==(r.t??0)||
    list.reduce((s,g)=>s+cents(g.pf),0)!==cents(r.pf))throw Error('Unreconciled season '+season.year+' '+r.name);
 }
 return buildMedianStandings(rows,by,week);
}
