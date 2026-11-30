import {scorePairedWeek} from './paired-week-statistics.mjs';
import {latestSeasonYear} from './season-context.mjs';
// Counterfactuals change regular-season opponents only; actual championship receipts stay unchanged.
export function buildScheduleIntelligence(ledger,guide){
 const currentYear=latestSeasonYear(guide),years={},series=new Map(),retrospectiveUpsets=[];
 const record=()=>({w:0,l:0,t:0,games:0});
 const update=(r,result)=>{r[result.toLowerCase()]++;r.games++};
 const result=(a,b)=>Math.round(a*100)>Math.round(b*100)?'W':Math.round(a*100)<Math.round(b*100)?'L':'T';
 for(const [key,season] of Object.entries(guide).filter(([k])=>/^\d{4}$/.test(k))){
  const year=Number(key),teams=season.standings.map(r=>r.name),games=ledger.games.filter(g=>g.year===year&&g.stage==='regular');
  if(teams.length<2||teams.length%2||new Set(teams).size!==teams.length||!games.length)throw Error('Invalid schedule season '+year);
  const weeks=[...new Set(games.map(g=>g.week))].sort((a,b)=>a-b);
  if(weeks.some((w,i)=>w!==i+1))throw Error('Missing schedule week '+year);
  const stats=teams.map(manager=>({manager,...record(),pf:0,pa:0,expectedWins:0}));
  const matrix=teams.flatMap(team=>teams.map(schedule=>({team,schedule,...record(),details:[]})));
  const lookup=new Map(matrix.map(r=>[JSON.stringify([r.team,r.schedule]),r]));
  for(const week of weeks){
   const paired=games.filter(g=>g.week===week),scored=scorePairedWeek(paired,teams);
   const scores=new Map(scored.map(r=>[r.name,r])),opponents=new Map(paired.flatMap(g=>[[g.home,g.away],[g.away,g.home]]));
   for(const s of stats){const r=scores.get(s.manager);for(const k of ['w','l','t','games','expectedWins'])s[k]+=r[k];s.pf+=Math.round(r.pf*100);s.pa+=Math.round(r.pa*100)}
   for(const team of teams)for(const schedule of teams){
    let opponent=opponents.get(schedule);if(opponent===team)opponent=schedule;
    const points=scores.get(team).pf,opponentPoints=scores.get(opponent).pf,r=result(points,opponentPoints),cell=lookup.get(JSON.stringify([team,schedule]));
    update(cell,r);cell.details.push({week,opponent,points,opponentPoints,result:r});
   }
   for(const g of paired){
    const [a,b]=[g.home,g.away].sort(),id=JSON.stringify([a,b]),s=series.get(id)||{a,b,...record()};
    update(s,result(scores.get(a).pf,scores.get(b).pf));series.set(id,s);
   }
  }
  for(const s of stats){
   s.pf/=100;s.pa/=100;s.sos=s.pa/s.games;s.luck=s.w+s.t/2-s.expectedWins;
   const official=season.standings.find(r=>r.name===s.manager),own=lookup.get(JSON.stringify([s.manager,s.manager]));
   for(const k of ['w','l','t','games'])if(s[k]!==(official[k]??0)||s[k]!==own[k])throw Error('Schedule record mismatch '+year+' '+s.manager);
   for(const k of ['pf','pa'])if(Math.round(s[k]*100)!==Math.round(official[k]*100))throw Error('Schedule score mismatch '+year+' '+s.manager);
  }
  if(season.champion)for(const g of games){
   const r=result(g.homeScore,g.awayScore);if(r==='T')continue;
   const winner=r==='W'?g.home:g.away,loser=r==='W'?g.away:g.home;
   const a=stats.find(s=>s.manager===winner),b=stats.find(s=>s.manager===loser),pct=s=>(s.w+s.t/2)/s.games;
   const gap=pct(b)-pct(a);if(gap<.15)continue;
   retrospectiveUpsets.push({year,week:g.week,winner,loser,winnerScore:Math.max(g.homeScore,g.awayScore),loserScore:Math.min(g.homeScore,g.awayScore),winnerSeasonWinPct:pct(a),loserSeasonWinPct:pct(b),seasonRecordGap:gap});
  }
  years[year]={teams,stats,matrix,throughWeek:weeks.at(-1),completed:!!season.champion};
 }
 const active=new Set(years[currentYear].teams);
 const dominantRivalries=[...series.values()].filter(s=>s.games>=5&&active.has(s.a)&&active.has(s.b)&&s.w!==s.l).map(s=>({leader:s.w>s.l?s.a:s.b,trailer:s.w>s.l?s.b:s.a,wins:Math.max(s.w,s.l),losses:Math.min(s.w,s.l),ties:s.t,meetings:s.games,winPct:(Math.max(s.w,s.l)+s.t/2)/s.games})).sort((a,b)=>b.winPct-a.winPct||b.meetings-a.meetings||a.leader.localeCompare(b.leader));
 retrospectiveUpsets.sort((a,b)=>b.seasonRecordGap-a.seasonRecordGap||a.year-b.year||a.week-b.week||a.winner.localeCompare(b.winner));
 const titles={};for(const [year,s] of Object.entries(guide))if(/^\d{4}$/.test(year)&&s.champion)(titles[s.champion]??=[]).push(Number(year));
 return {schema:'fellas-central-schedule-intelligence-v1',currentYear,years,titles,dominantRivalries,retrospectiveUpsets};
}
