// Exhaustive record-only playoff bounds; no scoring forecasts or assumed tiebreak winners.
export function playoffBounds(race,{endWeek,playoffTeams,byes,includeTies=true}={}){
 const names=Object.keys(race.teams), through=race.verified_through_week;
 if(!Number.isInteger(through)||!Number.isInteger(endWeek)||endWeek<through||!Number.isInteger(playoffTeams)||playoffTeams<1||playoffTeams>names.length||!Number.isInteger(byes)||byes<0||byes>playoffTeams)throw Error('Invalid playoff configuration');
 const games=[];
 for(let week=through+1;week<=endWeek;week++){
  const pairs=race.fixtures[week];
  if(!Array.isArray(pairs)||pairs.length*2!==names.length||new Set(pairs.flat()).size!==names.length||pairs.some(g=>g.length!==2||g.some(n=>!names.includes(n))))throw Error('Incomplete fixtures for Week '+week);
  games.push(...pairs.map(g=>({week,teams:g})));
 }
 const radix=includeTies?3:2, combinations=radix**games.length;
 if(combinations>1000000)throw Error('Scenario enumeration exceeds supported horizon');
 const initial=names.map(n=>{const t=race.teams[n],ties=t.t??0;if(![t.w,t.l,ties].every(x=>Number.isInteger(x)&&x>=0)||t.w+t.l+ties!==through)throw Error('Incomplete standings: '+n);return 2*t.w+ties});
 const pairs=games.map(g=>g.teams.map(n=>names.indexOf(n)));
 const rows=names.map(manager=>({manager,guaranteed:0,possible:0,byeGuaranteed:0,byePossible:0,bestRank:names.length,worstRank:1}));
 for(let mask=0;mask<combinations;mask++){
  const scores=initial.slice();let code=mask;
  for(const [a,b] of pairs){const choice=code%radix;code=Math.floor(code/radix);if(choice===2){scores[a]++;scores[b]++}else scores[choice===0?a:b]+=2;}
  for(let i=0;i<names.length;i++){
   const above=scores.filter(v=>v>scores[i]).length,tied=scores.filter(v=>v===scores[i]).length,row=rows[i];
   const best=above+1,worst=above+tied;
   row.bestRank=Math.min(row.bestRank,best);row.worstRank=Math.max(row.worstRank,worst);
   if(worst<=playoffTeams)row.guaranteed++;
   if(best<=playoffTeams)row.possible++;
   if(worst<=byes)row.byeGuaranteed++;
   if(best<=byes)row.byePossible++;
  }
 }
 return {throughWeek:through,endWeek,playoffTeams,byes,includeTies,combinations,rows:rows.map(r=>({...r,status:r.guaranteed===combinations?'clinched':r.possible===0?'eliminated':'alive',byeStatus:r.byeGuaranteed===combinations?'clinched':r.byePossible===0?'eliminated':'alive',tiebreakDependent:r.possible-r.guaranteed}))};
}
