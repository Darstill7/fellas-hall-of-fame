// Shared browser-safe season context. Only certified published facts are used.
export function buildActiveSeasonContext({home,race,guide,postseason}){
 const year=home?.year,week=home?.throughWeek,end=race?.assumed_regular_season_end_week;
 if(!Number.isInteger(year)||year<2020||!Number.isInteger(week)||week<0||!Number.isInteger(end)||end<1||week>end)throw Error('Invalid active season coverage');
 if(race.verified_through_week!==week||!String(race.as_of).startsWith(String(year)+'-'))throw Error('Active season playoff race mismatch');
 const season=guide?.[year];
 if(!season||season.year!==year||season.games!==home.games?.length)throw Error('Active season guide mismatch');
 if(home.games.some(g=>g.year!==year||g.stage!=='regular'||g.week<1||g.week>week))throw Error('Active season matchup scope mismatch');
 const managerName=n=>n==='Tom'?'Thommy':n;
 const managers=Object.keys(race.teams??{}).map(managerName).sort();
 if(new Set(managers).size!==managers.length)throw Error('Duplicate active season manager alias');
 if(managers.length<2||managers.length%2!==0||season.games!==managers.length*week/2)throw Error('Active season matchup coverage mismatch');
 if(JSON.stringify(season.standings.map(r=>managerName(r.name)).sort())!==JSON.stringify(managers))throw Error('Active season manager mismatch');
 for(let w=1;w<=week;w++){
  const rows=home.games.filter(g=>g.week===w),names=rows.flatMap(g=>[g.home,g.away]).map(managerName).sort();
  if(JSON.stringify(names)!==JSON.stringify(managers))throw Error('Incomplete active season week '+w);
 }
 const post=(postseason?.seasons??[]).find(s=>s.year===year);
 if(post&&(week!==end||post.throughWeek<=end||Boolean(post.complete)!==Boolean(post.champion)))throw Error('Invalid active postseason coverage');
 if(post?.complete&&season.champion!==post.champion)throw Error('Active season champion mismatch');
 const phase=post?.complete?'complete':week===end?'postseason':'regular';
 return Object.freeze({year,regularThroughWeek:week,regularSeasonWeeks:end,throughWeek:post?.throughWeek??week,phase,managers:Object.freeze(managers),champion:post?.champion??null,playoffTeams:race.playoff_format.teams,playoffByes:race.playoff_format.first_round_byes});
}
