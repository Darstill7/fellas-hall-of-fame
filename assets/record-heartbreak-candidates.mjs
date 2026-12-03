// Recovered heartbreak thresholds and schedule luck: shared central facts only.
const cents=n=>Math.round(n*100);
const rank=rows=>{rows.sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0));rows.forEach((r,i)=>{r.rank=i&&r.value===rows[i-1].value?rows[i-1].rank:i+1});return rows};
export function buildHeartbreakRecordCandidates(ledger,allPlay,playoffs){
 if(ledger.schema!=='fellas-central-matchups-v1'||allPlay.schema!=='fellas-central-all-play-v1'||playoffs.schema!=='fellas-central-playoffs-v1')throw Error('Unexpected central schemas');
 const completed=new Set(playoffs.seasons.map(s=>s.year)),losses=[],ids=new Set();
 for(const g of ledger.games.filter(g=>g.stage==='regular')){
  if(!g.id||ids.has(g.id)||!Number.isFinite(g.homeScore)||!Number.isFinite(g.awayScore)||g.home===g.away)throw Error('Invalid matchup '+g.id);
  ids.add(g.id);const h=cents(g.homeScore),a=cents(g.awayScore);if(h===a)continue;
  losses.push({manager:h<a?g.home:g.away,opponent:h<a?g.away:g.home,year:g.year,week:g.week,matchupId:g.id,points:Math.min(h,a)/100,margin:Math.abs(h-a)/100});
 }
 const count=(predicate)=>{const groups=new Map();for(const r of losses.filter(predicate)){if(!groups.has(r.manager))groups.set(r.manager,[]);groups.get(r.manager).push(r)}return [...groups].map(([manager,evidence])=>({manager,value:evidence.length,evidence}));};
 // Use integer units of 1/126 win for exact all-play ties across eight- and ten-team fields.
 const luck=allPlay.managerSeasons.filter(s=>completed.has(s.year)).map(s=>{
  const denominator=s.leagueSize-1;
  if(![7,9].includes(denominator)||s.weeklyReceipts.length!==s.pairedWeeks)throw Error('Invalid all-play coverage '+s.manager+' '+s.year);
  const units=s.weeklyReceipts.reduce((sum,w)=>sum+Math.round(w.actualWinCredits*126)-(2*w.allPlayWins+w.allPlayTies)*(63/denominator),0);
  if(!Number.isSafeInteger(units)||Math.abs(units/126-(s.actualWinCredits-s.expectedWins))>0.001)throw Error('All-play receipts mismatch '+s.manager+' '+s.year);
  return {manager:s.manager,year:s.year,value:units/126,evidence:s.weeklyReceipts,pairedWeeks:s.pairedWeeks};
 });
 const defs=[
 ['heartbreak-one-point-losses','Most defeats by one point or less','shame','games',count(r=>cents(r.margin)<=100)],
 ['heartbreak-five-point-losses','Most defeats by five points or less','shame','games',count(r=>cents(r.margin)<=500)],
 ['heartbreak-over-150-losses','Most losses scoring over 150','shame','games',count(r=>cents(r.points)>15000)],
 ['heartbreak-over-125-within-five','Most losses scoring over 125 by five points or less','shame','games',count(r=>cents(r.points)>12500&&cents(r.margin)<=500)],
 ['fortune-season-surplus','Largest completed-season schedule advantage','neutral','win credits',luck.filter(r=>r.value>0).map(r=>({...r,value:Number(r.value.toFixed(3))}))],
 ['heartbreak-season-shortfall','Largest completed-season schedule disadvantage','neutral','win credits',luck.filter(r=>r.value<0).map(r=>({...r,value:Number((-r.value).toFixed(3))}))]
 ];
 return {schema:'fellas-record-heartbreak-candidates-v1',status:'research-not-published',coverage:{regularMatchups:ids.size,decidedLosses:losses.length,completedSeasons:completed.size},categories:defs.map(([id,label,classification,unit,rows])=>{const rankings=rank(rows);return {id,label,classification,unit,direction:'high',rankings,holders:rankings.filter(r=>r.rank===1).map(r=>({manager:r.manager,...(r.year?{year:r.year}:{})}))}})};
}
